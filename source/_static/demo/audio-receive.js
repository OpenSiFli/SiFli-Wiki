// One WAV from audio_demo/src/wav_export.c. The caller owns the port and
// has already sent "pdm export <name>\r". Never decode a binary block as text.
const SOH = 1, STX = 2, EOT = 4, ACK = 6, NAK = 21, CAN = 24, C = 67;
const t = (zh, en) => globalThis.document?.documentElement.lang.startsWith("zh") ? zh : en;
const check = (ok, zh, en) => { if (!ok) throw new Error(t(zh, en)); };
const text = bytes => new TextDecoder().decode(bytes);

function crc16(block) {
    let value = 0;
    for (const byte of block) {
        value ^= byte << 8;
        for (let bit = 0; bit < 8; bit++) {
            value = ((value << 1) ^ (value & 0x8000 ? 0x1021 : 0)) & 0xffff;
        }
    }
    return value;
}

// Mirror the demo's PCM16 checks, including noncanonical headers with LIST/JUNK.
function validateWav(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const u32 = i => view.getUint32(i, true);
    const u16 = i => view.getUint16(i, true);
    const end = 8 + u32(4);
    check(u32(0) === 0x46464952 && u32(8) === 0x45564157 && end <= bytes.length,
        "WAV 文件头损坏或不完整。", "Invalid or truncated WAV header.");
    let align = 0;
    for (let pos = 12; pos + 8 <= end;) {
        const id = u32(pos), length = u32(pos + 4);
        pos += 8;
        if (pos + length > end) break;
        if (id === 0x20746d66 && length >= 16) {
            const rate = u32(pos + 4), channels = u16(pos + 2);
            align = channels * 2;
            check(u16(pos) === 1 && u16(pos + 14) === 16 && channels >= 1 && channels <= 4 &&
                rate >= 8000 && rate <= 48000 && u16(pos + 12) === align && u32(pos + 8) === rate * align,
                "请使用 8–48 kHz、1–4 声道的 PCM16 WAV。", "Use a 1–4 channel, 8–48 kHz PCM16 WAV.");
        }
        if (id === 0x61746164 && align && length && length % align === 0) return;
        pos += length + (length & 1);
    }
    throw new Error(t("WAV 音频数据为空或不完整。", "The WAV audio is empty or incomplete."));
}

export async function receiveWav({name, read, write, progress = () => {}, signal}) {
    const wanted = name.replace(/^\//, "").toLowerCase();
    let pending = new Uint8Array(0);
    let active = false;
    const send = (...codes) => write(Uint8Array.from(codes));
    const timeout = () => new Error(t("导出超时，请检查串口和文件后重试。", "Export timed out. Check the port and filename, then retry."));
    function cancelled() {
        return new DOMException(t("已取消导出。", "Export cancelled."), "AbortError");
    }

    async function refill(until) {
        while (!pending.length) {
            if (signal?.aborted) throw cancelled();
            const left = Math.ceil(until - performance.now());
            if (left <= 0) throw timeout();
            let abort;
            try {
                const request = read(left);
                pending = signal ? await Promise.race([request, new Promise((_, reject) => {
                    abort = () => reject(cancelled());
                    signal.addEventListener("abort", abort, {once: true});
                })]) : await request;
            } catch (error) {
                if (signal?.aborted) throw cancelled();
                if (/timeout|timed out|超时/i.test(String(error))) throw timeout();
                throw new Error(t("读取串口失败。", "Serial read failed. ") + error.message);
            } finally {
                if (abort) signal.removeEventListener("abort", abort);
            }
            check(pending instanceof Uint8Array, "串口连接已断开。", "Serial connection closed.");
        }
    }

    async function exact(count, until) {
        const result = new Uint8Array(count);
        for (let pos = 0; pos < count;) {
            if (signal?.aborted) throw cancelled();
            if (!pending.length) await refill(until);
            const size = Math.min(count - pos, pending.length);
            result.set(pending.subarray(0, size), pos);
            pending = pending.subarray(size);
            pos += size;
        }
        return result;
    }

    async function status(marker, final) {
        const deadline = performance.now() + 5000;
        let result = "";
        const decoder = new TextDecoder();
        while (result.length < 16384) {
            if (signal?.aborted) throw cancelled();
            await refill(deadline);
            // The banner may end in the same chunk as the first SOH. Stop
            // at the ASCII marker itself and keep all unused bytes for exact().
            const end = final ? pending.length : pending.findIndex(b => b === SOH || b === STX || b === CAN);
            const size = end < 0 ? pending.length : end;
            result += decoder.decode(pending.subarray(0, size), {stream:true});
            pending = pending.subarray(size);
            check(!/command not found/i.test(result), "板端未识别 pdm。请复位并用 pdm help 确认已进入录音卡程序。", "The board did not recognize pdm. Reset and check pdm help before exporting.");
            check(!result.includes("pdm: busy"), "开发板忙，请等当前操作完成。", "The board is busy. Wait for the current operation.");
            check(!/export FAILED|file or shell device unavailable|pdm: FAILED|hard fault|assertion failed/i.test(result),
                "开发板导出失败，请用 ls / 核对文件名和大小。", "Board export failed. Check the file name and size with ls /.");
            if (result.includes(marker)) return result;
            check(size > 0, "未收到导出提示。", "Missing export prompt.");
        }
        throw new Error(t("串口输出过多，请确认板端固件。", "Unexpected console output. Check the board firmware."));
    }

    try {
        const banner = await status("start YMODEM receive within 30 seconds", false);
        active = true;
        const advertised = banner.match(/\((\d+) bytes\);\s*start YMODEM/);
        await send(C);
        let bytes, offset = 0, expected = 0, retries = 0, eot = 0, previous;
        for (;;) {
            const until = performance.now() + 5000;
            let lead;
            do {
                [lead] = await exact(1, until);
            } while (!bytes && (lead === 13 || lead === 10));
            if (lead === CAN) {
                active = false;
                throw new Error(t("开发板中止了传输。", "Transfer cancelled by the board."));
            }
            if (lead === EOT) {
                check(bytes && offset === bytes.length, "提前收到结束标志，文件不完整。", "Premature end of file.");
                check(++eot <= 10, "结束握手失败。", "End handshake failed.");
                if (eot === 1) await send(NAK);
                else await send(ACK, C);
                continue;
            }
            check(lead === SOH || lead === STX, "数据包起始字节错误。", "Unexpected YMODEM packet marker.");
            const size = lead === SOH ? 128 : 1024;
            const packet = await exact(size + 4, until);
            const seq = packet[0], payload = packet.subarray(2, size + 2);
            const crc = (packet[size + 2] << 8) | packet[size + 3];
            if ((seq ^ packet[1]) !== 255 || crc16(payload) !== crc) {
                check(++retries < 10, "数据包校验多次失败，请重新导出。", "Repeated packet CRC errors. Retry the export.");
                await send(NAK);
                continue;
            }
            if (eot) {
                check(eot >= 2 && seq === 0 && size === 128 && payload[0] === 0,
                    "文件结束包异常。", "Invalid final YMODEM block.");
                await send(ACK);
                active = false;
                break;
            }
            if (previous && seq === ((expected + 255) & 255)) {
                check(++retries < 10 && previous.length === size && payload.every((b, i) => previous[i] === b),
                    "重复数据包不一致或重传次数过多。", "Duplicate block mismatch or too many retries.");
                if (!offset) await send(ACK, C);
                else await send(ACK);
                continue;
            }
            check(seq === expected, "数据包序号错误，请重新导出。", "Unexpected packet sequence. Retry the export.");
            retries = 0;
            previous = payload;
            expected = (seq + 1) & 255;
            if (!bytes) {
                const [filename, metadata] = text(payload).split("\0");
                check(size === 128 && filename.toLowerCase() === wanted,
                    "板端返回的文件名不匹配。", "Exported filename does not match.");
                const count = metadata?.split(" ")[0];
                const total = Number(count);
                check(/^\d+$/.test(count) && total >= 44 && total <= 4 * 1024 * 1024 &&
                    (!advertised || Number(advertised[1]) === total),
                    "板端文件长度异常，请先检查录音。", "Invalid file length. Check the recording.");
                bytes = new Uint8Array(total);
                await send(ACK, C);
            } else {
                check(offset < bytes.length, "传输长度超过文件大小。", "Received more data than expected.");
                const block = payload.subarray(0, bytes.length - offset);
                bytes.set(block, offset);
                offset += block.length;
                await send(ACK);
            }
            progress(offset, bytes.length);
        }
        const tail = await status("pdm: export done", true);
        validateWav(bytes);
        return {bytes, tail};
    } catch (error) {
        if (active) {
            try { await write(new Uint8Array(8).fill(CAN)); } catch { /* Preserve the transfer error. */ }
        }
        throw error;
    }
}
