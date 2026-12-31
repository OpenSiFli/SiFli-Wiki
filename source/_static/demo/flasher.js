import {claimPort, releasePort, portOwner} from "./demo-serial.js";
import {boards, t} from "./firmware.js";
import {unpack} from "./archive.js";
import {enterBoot} from "./boot.js";
import {configNames, readManifests} from "./manifests.js";

// Load the existing SiFli Web Flasher engine only after the user opens the panel.
const engine = () => import("../sftool/assets/index-jB6sYb6c.js");
const maxPackage = 128 * 1024 * 1024;
const hex = n => "0x" + n.toString(16).padStart(8, "0");

export async function getPackage(file, signal, progress) {
    const url = new URL(file.url);
    // Key the download CDN cache by the actual package contents, including CORS headers.
    if (url.hostname === "downloads.sifli.com" && !url.search && file.sha256) {
        url.searchParams.set("v", file.sha256.slice(0, 16));
    }
    const options = {credentials: "omit", signal, cache: "no-cache"};
    let response;
    try {
        response = await fetch(url, options);
    } catch (error) {
        // A CDN entry primed by a direct download can lack CORS headers.
        // Retry the original URL only for a versioned, checksum-pinned package.
        if (signal.aborted || !(error instanceof TypeError) || url.href === file.url) throw error;
        response = await fetch(file.url, options);
    }
    if (response.status === 401 || response.status === 403) {
        throw new Error(t(
            `HTTP ${response.status} · 下载服务器拒绝访问。请刷新页面并核对版本，或用“自编译固件烧录”导入同版本的本地包。若仍失败，请联系维护者检查公开链接。`,
            `HTTP ${response.status} · Download denied. Refresh the page and check the version, or use Flash local firmware with a matching package. If this persists, ask the maintainer to check the public link.`
        ));
    }
    if (!response.ok) throw new Error("HTTP " + response.status);
    const total = Number(response.headers.get("content-length"));
    const reader = response.body.getReader();
    const parts = [];
    let size = 0;
    while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        size += value.length;
        if (size > maxPackage) {
            await reader.cancel();
            throw new Error(t("固件包超过 128 MiB。", "Package exceeds 128 MiB."));
        }
        parts.push(value);
        if (total) progress(Math.min(95, Math.round(95 * size / total)));
    }
    const data = new Uint8Array(await new Blob(parts).arrayBuffer());
    if (file.sha256) {
        const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
        const digest = Array.from(hash, n => n.toString(16).padStart(2, "0")).join("");
        if (digest !== file.sha256.toLowerCase()) {
            throw new Error(t("固件校验值与清单不符，已停止加载。", "Firmware checksum mismatch."));
        }
    }
    return data;
}

// NOR address ranges are half-open. N1 shares the first MiB of the R16N16 range.
const boardNor = {
    "sf32lb52-core_n4": [0x10000000, 0x10400000],
    "sf32lb52-core_n16r16": [0x12000000, 0x13000000],
    "sf32lb57-core_n1": [0x12000000, 0x12100000],
    "sf32lb57-devkit-acc": [0x14000000, 0x15000000],
};

// ACC ptab.json reserves 4 MiB for FAT. Check byte intervals, not archive names
// or selected firmware labels, since a local import can be a different build.
function writesAudioFiles(board, images) {
    return board === "sf32lb57-devkit-acc" &&
        images?.some(({address, file}) => address < 0x14ce0000 && address + file.size > 0x148e0000);
}

async function readImages(items, tool, board, manifest, local) {
    const {entries, options} = manifest;
    const {family} = boards[board];
    const range = boardNor[board];
    if (!family || (options?.chip && options.chip !== family) || (options?.memory && options.memory !== "nor")) {
        throw new Error(t("包内芯片或存储类型与开发板不匹配。", "The chip or storage type does not match the selected board."));
    }
    const targets = items.map(i => i.name.match(/build_(sf32lb\d+[-\w]+?)_hcpu\//i)?.[1]).filter(Boolean);
    if (targets.some(target => target.toLowerCase() !== board)) {
        throw new Error(t("编译目录与所选板型不符，请重新选择。", "Build folder does not match the selected board."));
    }
    const images = [];
    let end = 0;
    for (const {path, address} of entries.sort((a,b) => a.address - b.address)) {
        const file = tool.findImage(items, manifest.directory + manifest.sources[0], path)?.file;
        if (!file?.size) throw new Error(t("缺少固件文件 ", "Missing firmware file ") + path);
        const limit = address + file.size;
        if (address < end || limit > 0x100000000) {
            throw new Error(t("地址重叠或越界 ", "Invalid or overlapping image ") + path);
        }
        if (range && (address < range[0] || limit > range[1])) {
            throw new Error(t("固件地址超出所选开发板的 NOR 范围。", "Flash address is outside the selected board's NOR range."));
        }
        end = limit;
        images.push({file, address, data: new Uint8Array(await file.arrayBuffer())});
    }
    const [n1Start, n1End] = boardNor["sf32lb57-core_n1"];
    if (local && !options?.chip && images[0].address >= n1Start && end <= n1End &&
        !manifest.directory.toLowerCase().split("/").includes("build_" + board + "_hcpu")) {
        throw new Error(t("仅凭地址无法区分 52 和 57。请导入原始编译目录或含芯片型号的 sftool_param.json 固件包。",
            "Addresses alone cannot distinguish SF32LB52 from SF32LB57. Import the original build folder or a package with the chip specified in sftool_param.json."));
    }
    return images;
}

export function createPanel(root, panel, official, local) {
    panel.innerHTML = `
        <div class="demo-header">
            <strong class="flash-title"></strong>
            <span class="demo-port">${t("串口未连接", "Disconnected")}</span>
        </div>
        <div class="flash-body">
            <strong class="flash-label"></strong>
            <div class="flash-meter"><span role="status"></span><span class="flash-percent"></span></div>
            <progress max="100" value="0" aria-label="${t("进度","Progress")}"></progress>
            <div class="flash-warning" hidden>${t("连接串口需要桌面版 Chrome 或 Edge，请通过 HTTPS 或本机地址打开。","To connect a serial port, open this page in desktop Chrome or Edge over HTTPS or localhost.")}</div>
            <label class="demo-caution" hidden>
                <input id="flash-confirm-data" type="checkbox" autocomplete="off">
                ${t("此包会写入 0x148E0000 起的文件系统分区。我已备份所需的录音和素材，同意覆盖板上文件。",
                    "This package writes to the filesystem starting at 0x148E0000. I have backed up any recordings and tracks I need and agree to overwrite the files.")}
            </label>
            <div class="demo-actions">
                <button type="button" class="demo-btn" id="port-open"></button>
                <button type="button" class="demo-btn" id="boot-enter" hidden>${t("进入 BOOT","Enter BOOT")}</button>
                <button type="button" class="demo-btn action" id="flash-start" disabled>${t("开始烧录","Start flashing")}</button>
                <button type="button" class="demo-btn" id="flash-stop" hidden>${t("取消","Cancel")}</button>
                <button type="button" class="demo-btn" id="flash-retry" hidden>${t("重新加载","Retry")}</button>
                <a class="flash-next" hidden>${t("进入测试说明 →","Open test guide →")}</a>
            </div>
            <div class="flash-boot" hidden>
                <div>${t("选择外接串口，点击“进入 BOOT”，再长按 KEY1 约 10 秒复位。成功后保持供电，直接开始烧录。", "Select the UART adapter, click Enter BOOT and hold KEY1 for about 10 seconds to reset. Keep power on and start flashing after confirmation.")}</div>
                <label><input id="boot-manual" type="checkbox"> ${t("已在串口助手中确认 BOOT 成功并释放 COM 口", "I confirmed BOOT in the serial tool and released the port")}</label>
            </div>
            <details class="flash-data" hidden>
                <summary></summary>
                <div class="flash-configs"></div>
                <div class="flash-files"></div>
            </details>
            <details class="flash-log" hidden><summary>${t("本次烧录日志", "Current flash log")}</summary>
                <button type="button" class="demo-btn flash-log-save" id="flash-log-save">${t("保存日志", "Save log")}</button>
                <pre></pre>
            </details>
            <details class="flash-history" hidden>
                <summary>${t("历史日志 · ImgBurn.log（仅供参考）", "Previous session · ImgBurn.log (reference only)")}</summary>
                <div>${t("来自导入文件，与本次烧录结果无关。可能包含原电脑路径和串口信息。", "Imported from a previous session. It may contain local paths and serial port details.")}</div>
                <button type="button" class="demo-btn flash-log-save" id="flash-history-save">${t("另存历史日志", "Save previous log")}</button>
                <pre></pre>
            </details>
            <div class="flash-local">
                <span>${t("本地导入", "Local import")}</span>
                <button type="button" id="local-archive">ZIP / 7z</button>
                <input type="file" accept=".zip,.7z" hidden>
                <button type="button" id="local-folder">${t("编译目录","Build folder")}</button>
                <input type="file" webkitdirectory multiple hidden>
                <button type="button" id="local-config">${t("查看配置地址","Inspect addresses")}</button>
                <input type="file" multiple accept=".ini,.json,.bat,.sh,.jlink,.log" hidden>
            </div>
        </div>`;
    const find = selector => panel.querySelector(selector);
    const portButton = find("#port-open");
    const bootButton = find("#boot-enter");
    const manualBoot = find("#boot-manual");
    const confirmData = find("#flash-confirm-data");
    const bootHelp = find(".flash-boot");
    const start = find("#flash-start");
    const stop = find("#flash-stop");
    const retry = find("#flash-retry");
    const next = find(".flash-next");
    const details = find(".flash-data");
    const ui = {progress: find("progress"), percent: find(".flash-percent"), status: find("[role=status]"), log: find("pre")};
    const live = find(".flash-log");
    const historyLog = find(".flash-history");
    const previous = historyLog.querySelector("pre");
    function log(line) {
        live.hidden = false;
        ui.log.append("[" + new Date().toISOString().slice(11, 23) + " UTC] " + line + "\n");
        ui.log.scrollTop = ui.log.scrollHeight;
    }
    const supported = window.isSecureContext && !!navigator.serial;
    find(".flash-warning").hidden = supported;
    let selection, connection, task, images, tool;
    let writing = false;
    let connecting = false;
    let booting = false;
    let bootReady = false;

    function progress(value) {
        ui.progress.value = value;
        ui.percent.textContent = value + "%";
    }
    function message(text, error = false) {
        ui.status.textContent = text;
        ui.status.classList.toggle("failed", error);
        if (text) log((error ? "ERROR · " : "") + text);
        if (error) live.open = true;
    }
    window.addEventListener("demo-port-change", update);
    function update() {
        const connected = connection?.isOpen();
        const locked = writing || connecting || booting;
        const needsBoot = !!selection?.externalUart;
        const writesFiles = !!writesAudioFiles(selection?.board, images);
        confirmData.parentElement.hidden = !writesFiles;
        confirmData.disabled = locked;
        bootHelp.hidden = bootButton.hidden = !needsBoot;
        bootButton.disabled = !connected || locked || !!task || manualBoot.checked;
        bootButton.textContent = bootReady ? t("重新进入 BOOT", "Re-enter BOOT") : t("进入 BOOT", "Enter BOOT");
        manualBoot.disabled = !connected || locked || bootReady;
        for (const input of root.querySelectorAll(".demo-filters button, #demo-search, select, .demo-config input, #demo-flash, #demo-local, .flash-local button, #flash-retry")) {
            input.disabled = locked;
        }
        start.disabled = !connected || !images?.length || !!task || locked || (writesFiles && !confirmData.checked) ||
            (needsBoot && !bootReady && !manualBoot.checked);
        portButton.disabled = !supported || locked || (!connected && (!images?.length || !!portOwner));
        portButton.textContent = connected ? t("断开串口", "Disconnect") : t("选择串口", "Select port");
        find(".demo-port").textContent = portOwner === "terminal"
            ? t("请先断开串口终端", "Disconnect terminal first")
            : connected ? t("串口已连接", "Connected") : t("串口未连接", "Disconnected");
        find(".demo-port").classList.toggle("connected", !!connected);
        stop.hidden = !task;
    }
    async function disconnect() {
        const previous = connection;
        connection = null;
        confirmData.checked = false;
        bootReady = manualBoot.checked = false;
        update();
        if (previous) {
            try { await previous.close(); }
            finally { releasePort("flasher"); }
        }
    }
    function clear() {
        task?.abort();
        task = images = null;
        confirmData.checked = false;
        details.hidden = next.hidden = retry.hidden = live.hidden = historyLog.hidden = true;
        historyLog.open = live.open = false;
        ui.log.textContent = previous.textContent = "";
        progress(0);
        message("");
        update();
    }
    async function load(local, mode) {
        clear();
        if (connection) disconnect();
        const {file, board} = selection;
        const current = task = new AbortController();
        const {signal} = current;
        update();
        try {
            log(new Date().toISOString() + " · " + board + " · " +
                (local ? t("本地导入", "Local import") : selection.versionText || selection.version));
            message(local ? t("读取本地固件…", "Reading local firmware…") : t("正在获取固件…", "Fetching firmware…"));
            tool = await engine();
            signal.throwIfAborted();
            let files = local;
            if (!mode || mode === "local-archive") {
                if (local?.[0].size > maxPackage) throw new Error(t("固件包超过 128 MiB。", "Package exceeds 128 MiB."));
                const bytes = local ? new Uint8Array(await local[0].arrayBuffer()) : await getPackage(file, signal, progress);
                signal.throwIfAborted();
                const filename = local ? local[0].name : new URL(file.url).pathname.split("/").pop();
                log(filename + " · " + bytes.length + " B");
                if (!local && file.sha256) log("SHA-256 OK · " + file.sha256);
                message(t("正在解压并检查烧录配置…", "Unpacking and checking the flash manifest…"));
                files = await unpack(bytes, signal);
            }
            signal.throwIfAborted();
            const items = files.map(file => ({file, name: tool.normalizePath(file.webkitRelativePath || file.name)}));
            const manifest = await readManifests(items, tool);
            signal.throwIfAborted();
            find(".flash-configs").textContent = manifest.sources.join(" · ");
            find("summary").textContent = t("烧录地址", "Flash addresses") + " · " +
                (manifest.options.chip || t("未指定芯片", "Chip unspecified"));
            find(".flash-files").replaceChildren(...manifest.entries.map(({path, address}) => {
                const row = document.createElement("div");
                row.textContent = hex(address) + "    " + path;
                return row;
            }));
            details.hidden = false;
            details.open = mode === "local-config";
            log(t("烧录清单 · ", "Flash manifests · ") + manifest.sources.join(" · "));
            previous.textContent = manifest.previousLog;
            historyLog.hidden = !manifest.previousLog;
            for (const {path, address} of manifest.entries) log(path + " → " + hex(address));
            if (mode === "local-config") {
                message(t("仅读取地址，未加载固件。烧录请导入完整的固件包或编译目录。", "Address preview only. Import a complete package or build folder to flash."));
                progress(100);
                return;
            }
            const list = await readImages(items, tool, board, manifest, !!local);
            await tool.initFlasher();
            signal.throwIfAborted();
            images = list;
            images.forEach(({file, address}, i) => {
                const size = file.size + " B";
                find(".flash-files").children[i].textContent += "    " + size;
                log("BIN " + (i + 1) + "/" + images.length + " · " + manifest.entries[i].path +
                    " @ " + hex(address) + " · " + size);
            });
            const origin = local ? t("本地文件", "Local files") : new URL(file.url).pathname.split("/").pop();
            find("summary").textContent = origin + " · " + images.length + " BIN · " + boards[board].family + " / NOR" +
                (!local && file.sha256 ? t(" · SHA-256 已校验"," · SHA-256 verified") : "");
            progress(100);
            message(selection.externalUart
                ? t("固件已就绪，请选择外接串口板的 COM 口。", "Firmware ready. Select the external UART adapter's port.")
                : t("固件已就绪，请确认板型后选择串口。","Firmware ready. Verify the board and select its serial port."));
        } catch (error) {
            if (signal.aborted) return;
            message(error instanceof TypeError && !local
                ? t("浏览器无法读取在线包。请检查网络和跨域访问设置，或用“自编译固件烧录”导入同版本的本地包。","The browser could not read this package. Check the network and CORS settings, or use Flash local firmware with a matching package.")
                : error.message, true);
            retry.hidden = !!local;
        } finally {
            if (task === current) {
                task = null;
                update();
            }
        }
    }
    portButton.onclick = async () => {
        if (connection) {
            await disconnect();
            message(t("串口已断开。", "Serial port disconnected."));
            return;
        }
        if (!claimPort("flasher")) return;
        connecting = true;
        update();
        const port = new tool.SerialConnection();
        try {
            await port.requestAndOpen(1000000);
            connection = port;
            log("Web Serial · 1000000 baud · 8N1");
            message(selection.externalUart
                ? t("串口已连接。点击“进入 BOOT”后再长按 KEY1。", "Connected. Click Enter BOOT before holding KEY1.")
                : t("已连接。烧录后将自动校验。", "Connected. Firmware will be verified after writing."));
        } catch (error) {
            await port.close();
            message(error.name === "NotFoundError" ? t("未选择串口。","No port selected.") : error.message, true);
        } finally {
            connecting = false;
            if (!connection) releasePort("flasher");
            update();
        }
    };
    manualBoot.onchange = () => {
        message(manualBoot.checked
            ? t("使用串口助手已确认的 BOOT 状态。保持供电并开始烧录。", "Using BOOT confirmed in the serial tool. Keep power on and start flashing.")
            : t("请点击“进入 BOOT”，再长按 KEY1。", "Click Enter BOOT, then hold KEY1."));
        update();
    };
    bootButton.onclick = async () => {
        if (bootButton.disabled || !selection.externalUart) return;
        const current = task = new AbortController();
        booting = true;
        bootReady = false;
        update();
        message(t("等待复位，请长按 KEY1 约 10 秒后松开。", "Waiting for reset. Hold KEY1 for about 10 seconds, then release."));
        try {
            await enterBoot(connection, current.signal, () =>
                message(t("已收到 SFBL，正在确认 BOOT…", "SFBL received. Checking BOOT…")));
            current.signal.throwIfAborted();
            bootReady = true;
            message(t("已进入 BOOT。保持连接，点击“开始烧录”。", "BOOT confirmed. Stay connected and click Start flashing."));
        } catch (error) {
            if (task === current && connection) {
                message(current.signal.aborted ? t("已取消进入 BOOT。", "BOOT cancelled.") : error.message, !current.signal.aborted);
            }
        } finally {
            if (task === current) task = null;
            booting = false;
            update();
        }
    };
    confirmData.onchange = update;
    start.onclick = async () => {
        const writesFiles = writesAudioFiles(selection.board, images);
        if (start.disabled || (writesFiles && !confirmData.checked)) return;
        const warning = writesFiles
            ? t("将覆盖板上文件系统，原有录音和播放素材可能全部丢失。确认已备份并开始烧录？",
                "The filesystem will be overwritten. All recordings and tracks may be lost. Confirm you have a backup and start flashing?")
            : t("将覆盖开发板对应区域的原有固件。确认板型和串口正确，开始烧录？", "This overwrites existing firmware in the listed areas. Confirm the board and serial port and start flashing?");
        if (!confirm(find(".flash-label").textContent + "\n" + find("summary").textContent + "\n\n" + warning)) return;
        writing = true;
        task = new AbortController();
        next.hidden = true;
        live.open = true;
        log("===== " + t("开始烧录", "Flash started") + " · " + boards[selection.board].family +
            " / NOR · compare + verify =====");
        update();
        try {
            await tool.flashImages(connection, images, task.signal, ui, boards[selection.board].family);
            task.signal.throwIfAborted();
            log("PASS · " + images.length + "/" + images.length + " BIN · CRC verified");
            message(selection.externalUart
                ? t("校验完成。关闭 PPK2 输出，断开外接串口板，再重新上电测量。", "Flash verified. Turn off the PPK2 output, remove the UART adapter, then power up for measurement.")
                : t("烧录和校验完成。请复位开发板，按说明测试。","Flash verified. Reset the board and follow the test guide."));
            next.href = selection.guide;
            next.hidden = false;
        } catch (error) {
            log(task.signal.aborted ? "ABORT" : "FAIL");
            message(task.signal.aborted ? t("写入中断，请重新完整烧录。","Interrupted. Flash all images again.") : error.message, true);
        } finally {
            task = null;
            writing = false;
            await disconnect();
        }
    };
    stop.onclick = () => {
        task?.abort();
        if (!writing && !booting) {
            task = images = null;
            retry.hidden = !find(".flash-local").hidden;
            update();
            message(t("已取消加载。", "Loading cancelled."));
        }
    };
    retry.onclick = () => load();
    function saveLog(content, name) {
        const data = new Blob([content], {type: "text/plain;charset=utf-8"});
        const link = document.createElement("a");
        link.href = URL.createObjectURL(data);
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    }
    find("#flash-log-save").onclick = () => {
        const tag = find(".flash-local").hidden ? selection.version : selection.board + "-local";
        saveLog(ui.log.textContent, (tag || "firmware") + "-flash.log");
    };
    find("#flash-history-save").onclick = () => saveLog(previous.textContent, "previous-ImgBurn.log");
    find("#local-config").title = [...configNames, "ImgBurn.log"].join(" · ");
    for (const id of ["local-archive", "local-folder", "local-config"]) {
        const button = find("#" + id);
        const input = button.nextElementSibling;
        button.onclick = () => input.click();
        input.onchange = () => {
            const files = [...input.files];
            input.value = "";
            if (files.length && !writing && !connecting) load(files, id);
        };
    }
    navigator.serial?.addEventListener("disconnect", event => {
        if (!connection || (connection.port !== event.target && connection.port !== event.port)) return;
        if (writing || booting) task.abort();
        if (!writing) disconnect();
        message(t("设备已断开，请重新连接。", "Device disconnected. Reconnect to continue."), true);
    });
    window.addEventListener("beforeunload", event => {
        if (writing) {event.preventDefault(); event.returnValue = true;}
    });
    window.addEventListener("pagehide", () => {task?.abort(); disconnect();});
    function close() {
        clear();
        disconnect();
        panel.hidden = true;
        official.setAttribute("aria-expanded", "false");
        local.setAttribute("aria-expanded", "false");
    }
    function open(toggle) {
        const expanded = toggle.getAttribute("aria-expanded") === "true";
        close();
        if (expanded) return;
        panel.hidden = false;
        toggle.setAttribute("aria-expanded", "true");
        const isLocal = toggle === local;
        find(".flash-title").textContent = isLocal ? t("自编译固件烧录", "Flash local firmware") : t("下载官方固件到开发板", "Download official firmware to board");
        find(".flash-label").textContent = isLocal
            ? selection.board + " · " + t("本地文件", "Local files")
            : selection.label + " · " + (selection.versionText || selection.version);
        find(".flash-local").hidden = !isLocal;
        if (isLocal) message(t("请选择编译目录或带烧录配置的固件包。", "Select a build folder or an archive containing a flash manifest."));
        else load();
        panel.scrollIntoView({block: "nearest", behavior: "smooth"});
    }
    official.onclick = () => open(official);
    local.onclick = () => open(local);
    return {
        reset(value) {
            close();
            selection = value;
            update();
        },
    };
}
