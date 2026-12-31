export const t = (zh, en) => globalThis.document?.documentElement.lang.startsWith("zh") ? zh : en;

export const boards = {
    "sf32lb52-core_n16r16": { family: "SF32LB52", model: "Core-3p3", variant: "R16N16", chip: "SF32LB52JUD6", image: "core" },
    "sf32lb52-core_n4": { family: "SF32LB52", model: "Core-3p3", variant: "N4", chip: "SF32LB52BU56", image: "core" },
    "sf32lb52-lcd_n16r8": { family: "SF32LB52", model: "LCD", variant: "N16R8", chip: "SF32LB525UC6", image: "lcd" },
    "sf32lb52-nano_52j": { family: "SF32LB52", model: "Nano", variant: "R16N16 / 52J", chip: "SF32LB52JUD6", image: "nano" },
    "sf32lb57-core_n1": { family: "SF32LB57", model: "Core-3p3", variant: "N1", chip: "SF32LB57ZUN3N6", image: "core57" },
};

export const demos = [];
const builtins = [
    {
        id: "power", icon: "pulse",
        title: t("52 平台功耗测试", "SF32LB52 Power"),
        firmware: [{
            id: "bt", title: t("蓝牙功耗", "Bluetooth power"),
            summary: t("测量 BLE 广播、连接和经典蓝牙扫描、Sniff 模式下的电流。",
                "Measure current during BLE advertising and connections, Classic Bluetooth scanning and Sniff mode."),
        }, {
            id: "coremark", title: t("处理器功耗 · CoreMark", "CPU power · CoreMark"),
            summary: t("运行 CoreMark 或循环负载，测量关机电流并验证定时唤醒。",
                "Run CoreMark or a loop workload, measure shutdown current and check timed wake-up."),
        }],
    },
    {
        id: "core-power", icon: "battery",
        title: t("52 / 57 Core 低功耗", "52 / 57 Core Power"),
        externalUart: true,
        firmware: [{
            id: "standby", title: t("Standby · 定时读 IO 与 BLE", "Standby · GPIO and BLE"),
            summary: t("每秒唤醒读 IO，随后进入 Standby。短按 KEY2 切换广播。", "Read GPIO once a second and return to Standby. Tap KEY2 to toggle advertising."),
            summaryByBoard: {
                "sf32lb52-core_n4": t("每秒唤醒读 IO，随后进入 Standby。短按 KEY1 开启广播。", "Read GPIO once a second and return to Standby. Tap KEY1 to start advertising."),
            },
        }, {
            id: "deepsleep", title: t("DeepSleep · 定时读 IO 与 BLE", "DeepSleep · GPIO and BLE"),
            summary: t("每秒唤醒读 IO，随后进入 DeepSleep。短按 KEY2 切换广播。", "Read GPIO once a second and return to DeepSleep. Tap KEY2 to toggle advertising."),
            summaryByBoard: {
                "sf32lb52-core_n4": t("每秒唤醒读 IO，随后进入 DeepSleep。短按 KEY1 开启广播。", "Read GPIO once a second and return to DeepSleep. Tap KEY1 to start advertising."),
            },
        }],
    },
    {
        id: "ble-range", icon: "bluetooth",
        title: t("BLE 拉距测试", "BLE Range"),
        firmware: [{
            id: "range", title: t("收发一体固件", "TX / RX firmware"),
            summary: t("两块 N4 烧录同一固件，启动前用 PA27 设置发射端和接收端。", "Flash both N4 boards with the same image. Set PA27 for TX or RX before startup."),
        }],
    },
    {
        id: "xiaozhi", icon: "mic",
        title: t("AI 小智语音助手", "Xiaozhi Voice Assistant"),
        firmware: [{
            id: "voice", title: t("语音对话固件", "Voice firmware"),
            summary: t("通过蓝牙 PAN 联网，使用麦克风和喇叭进行语音对话。", "Connect over Bluetooth PAN and talk through the microphone and speaker."),
        }],
    },
];

async function catalogue(name) {
    const response = await fetch(new URL(name, import.meta.url), {cache: "no-cache"});
    if (!response.ok) throw new Error(name + ": HTTP " + response.status);
    return response.json();
}

// Each release lists only the board targets that can use it. The first is preferred.
function bindReleases(demo, manifest, singleBoard) {
    for (const fw of demo.firmware) {
        const records = manifest[demo.id][fw.id];
        // Stable sort keeps manifest order on ties and for undated releases.
        const timestamp = r => Date.parse(r.uploadedAt || r.generatedAt) || 0;
        fw.releases = [...records].sort((a, b) =>
            Number(!!b.preferred) - Number(!!a.preferred) || timestamp(b) - timestamp(a));
        if (!fw.releases?.length) throw new Error("Missing release: " + fw.id);
        for (const release of fw.releases) {
            if (singleBoard && !Object.hasOwn(release.files, singleBoard)) throw new Error("Missing board: " + singleBoard);
            for (const [target, file] of Object.entries(release.files)) {
                if (singleBoard ? target !== singleBoard : !Object.hasOwn(boards, target)) {
                    throw new Error("Unknown board: " + target);
                }
                for (const url of [release.source, release.manual, file.url]) {
                    if (url && new URL(url).protocol !== "https:") throw new Error("HTTPS required");
                }
            }
        }
    }
}

// WikiAdmin supplies data only. Keep board images and test guide paths local.
function importedDemo(id, entry, manifest) {
    const valid = value => typeof value === "string" && /^[a-z0-9][a-z0-9_-]*$/.test(value);
    const label = value => {
        const text = t(value?.zh, value?.en) || value?.zh;
        if (typeof text !== "string" || !text.trim()) throw new Error("Missing label");
        return text;
    };
    const board = entry.board;
    if (!valid(id) || !valid(board.id) || !entry.firmware?.length) throw new Error("Invalid demo or board");
    const describe = fw => {
        if (!valid(fw.id)) throw new Error("Invalid firmware ID");
        return {
            id: fw.id, title: label(fw.title), summary: label(fw.summary),
            warning: fw.warning ? label(fw.warning) : "",
        };
    };
    const demo = {
        id, icon: entry.icon, title: label(entry.title), summary: label(entry.summary),
        version: entry.version, versionLabel: entry.versionLabel,
        generatedAt: entry.generatedAt, uploadedAt: entry.uploadedAt,
        history: (entry.history || []).map(release => ({
            version: release.version, versionLabel: release.versionLabel,
            generatedAt: release.generatedAt, uploadedAt: release.uploadedAt,
            guide: release.guide, summary: label(release.summary),
            firmware: release.firmware.map(describe),
        })),
        firmware: entry.firmware.map(describe),
    };
    bindReleases(demo, manifest, board.id);
    if (!Object.hasOwn(boards, board.id)) {
        const {family, model, chip, variant} = board;
        if (!/^SF32LB\d+$/.test(family) || !model) throw new Error("Missing board details");
        boards[board.id] = {family, model, chip, variant};
    }
    return demo;
}

function configuredLink(value, allowRelative = false) {
    if (typeof value !== "string" || !value || /[\\\s]/.test(value) || value.startsWith("//")) return "";
    try {
        const absolute = /^https:\/\//i.test(value);
        const url = new URL(value, location.href);
        if (absolute && url.protocol === "https:" && !url.username && !url.password) return value;
        if (allowRelative && /^(?:\.\.?)?\//.test(value) && url.origin === location.origin) return value;
    } catch { /* An invalid override falls back to the built-in guide. */ }
    return "";
}

function configure(demo, settings = {}) {
    const text = label => t(label?.zh, label?.en) || label?.zh;
    demo.heading = text(settings.heading) || t("测试目标", "Test objective");
    demo.summary = text(settings.summary) || demo.summary;
    demo.source = configuredLink(settings.source);
    demo.boardLinks = Object.fromEntries(Object.entries(settings.boardLinks || {})
        .map(([id, value]) => [id, configuredLink(value, true)]));
    demos.push(demo);
}

export async function loadReleases() {
    const [manifest, settings, entries] = await Promise.all([
        catalogue("firmware.json"),
        catalogue("settings.json"),
        catalogue("entries.json").catch(error => {
            console.warn("Additional demo catalogue unavailable", error);
            return {};
        }),
    ]);
    // Apply visibility before deriving board lists, search terms and filter counts.
    demos.length = 0;
    for (const demo of builtins) {
        if (settings[demo.id]?.visible === false) continue;
        bindReleases(demo, manifest);
        configure({...demo}, settings[demo.id]);
    }
    for (const [id, entry] of Object.entries(entries || {})) {
        if (settings[id]?.visible === false || builtins.some(d => d.id === id)) continue;
        // An incomplete import must not take the other demos offline.
        try { configure(importedDemo(id, entry, manifest), settings[id]); }
        catch (error) { console.warn("Skipping demo", id, error); }
    }
}
