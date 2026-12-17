import {t} from "./firmware.js";

// The 52X_BOOT exchange used by SiFli Trace on SF32LB52 and SF32LB57.
// The success log is printed by the host after all three binary replies.
const steps = [
    [[0x7e,0x79,8,0,0x10,0,0x41,0x54,0x53,0x46,0x33,0x32,0x05,0x21], 0xd1],
    [[0x7e,0x79,12,0,0x10,0,0x40,0x77,0,0x72,0xa5,0xff,1,0,1,0,0,0], 0xd3],
    [[0x7e,0x79,8,0,0x10,0,0x41,0x54,0x53,0x46,0x33,0x32,0x18,0x21], 0xd0],
];
const banner = new TextEncoder().encode("SFBL");

function contains(bytes, pattern) {
    return bytes.some((b, i) => b === pattern[0] && pattern.every((v, j) => bytes[i+j] === v));
}

export async function enterBoot(port, signal, onReset) {
    port.discardInput();
    const deadline = performance.now() + 30000;
    let tail = new Uint8Array();
    let step = -1;
    let until = deadline;
    while (true) {
        signal.throwIfAborted();
        const remaining = until - performance.now();
        const failure = () => new Error(step < 0
            ? t("未收到 SFBL，请检查供电、COM 口和接线后重试。", "No SFBL. Check power, port and wiring, then retry.")
            : t("BOOT 握手未完成，请检查 TXD、RXD 和共地后重试。", "BOOT handshake incomplete. Check TXD, RXD and ground, then retry."));
        if (remaining <= 0) throw failure();
        let chunk;
        try {
            chunk = await port.readSome(remaining, signal);
        } catch (error) {
            if (signal.aborted || !port.isOpen()) throw error;
            throw failure();
        }
        signal.throwIfAborted();
        const data = new Uint8Array(tail.length + chunk.length);
        data.set(tail);
        data.set(chunk, tail.length);
        if (contains(data, banner)) {
            step = 0;
            onReset();
        } else if (step >= 0 && contains(data, [0x7e,0x79,2,0,0x10,0,steps[step][1],6])) {
            if (++step === steps.length) return;
        } else {
            // Web Serial may split either SFBL or an eight-byte reply across reads.
            tail = data.slice(-7);
            continue;
        }
        tail = new Uint8Array();
        await port.write(new Uint8Array(steps[step][0]));
        until = Math.min(deadline, performance.now() + 2000);
    }
}
