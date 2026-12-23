export const t = (zh, en) => globalThis.document?.documentElement.lang.startsWith("zh") ? zh : en;

export const boards = {
    "sf32lb52-core_n16r16": { family: "SF32LB52", model: "Core-3p3", variant: "R16N16", chip: "SF32LB52JUD6", image: "core" },
    "sf32lb52-core_n4": { family: "SF32LB52", model: "Core-3p3", variant: "N4", chip: "SF32LB52BU56", image: "core" },
    "sf32lb52-lcd_n16r8": { family: "SF32LB52", model: "LCD", variant: "N16R8", chip: "SF32LB525UC6", image: "lcd" },
    "sf32lb52-nano_52j": { family: "SF32LB52", model: "Nano", variant: "R16N16 / 52J", chip: "SF32LB52JUD6", image: "nano" },
    "sf32lb57-core_n1": { family: "SF32LB57", model: "Core-3p3", variant: "N1", chip: "SF32LB57ZUN3N6", image: "core57" },
};

export const demos = [
    {
        id: "power", icon: "pulse",
        title: t("52 平台功耗测试", "SF32LB52 Power"),
        summary: t("调整 BLE 广播间隔，观察电流峰的间距如何变化。比较蓝牙连接、处理器空闲和运行 CoreMark 时的电流。",
            "Vary the BLE advertising interval and watch the spacing between current peaks. Compare current during a Bluetooth connection, at idle and under a CoreMark workload."),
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
        summary: t("开发板每秒唤醒一次读取 IO。分别在仅读 IO、BLE 广播和手机连接时，比较 Standby 与 DeepSleep 的平均电流。",
            "The board wakes once a second to read GPIO. Compare average current in Standby and DeepSleep with GPIO reads alone, BLE advertising and a phone connection."),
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
        summary: t("拉开两块 N4 开发板的距离，记录 LED 从常亮变为闪烁时的断连距离。再将两块板靠近，检查能否自动重连。",
            "Move two N4 boards apart and record the distance when the LEDs start blinking. Bring the boards back together to check automatic reconnection."),
        firmware: [{
            id: "range", title: t("收发一体固件", "TX / RX firmware"),
            summary: t("两块 N4 烧录同一固件，启动前用 PA27 设置发射端和接收端。", "Flash both N4 boards with the same image. Set PA27 for TX or RX before startup."),
        }],
    },
    {
        id: "xiaozhi", icon: "mic",
        title: t("AI 小智语音助手", "Xiaozhi Voice Assistant"),
        summary: t("小智通过手机蓝牙共享网络连接语音服务。连续提问并追问，检查小智能否听清问题、理解上文并用语音回答。",
            "Connect Xiaozhi to the voice service through your phone’s Bluetooth tethering. Ask a follow-up question to check whether the spoken reply uses the earlier context."),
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
        fw.releases = manifest[demo.id][fw.id];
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

// WikiAdmin supplies data only. Keep the existing board images and guide paths local.
function addEntry(id, entry, manifest) {
    const valid = value => typeof value === "string" && /^[a-z0-9][a-z0-9_-]*$/.test(value);
    const label = value => {
        const text = t(value?.zh, value?.en) || value?.zh;
        if (typeof text !== "string" || !text.trim()) throw new Error("Missing label");
        return text;
    };
    const board = entry.board;
    if (!valid(id) || !valid(board.id) || !entry.firmware?.length) throw new Error("Invalid demo or board");
    if (demos.some(d => d.id === id)) return;
    const demo = {
        id, icon: entry.icon, title: label(entry.title), summary: label(entry.summary),
        firmware: entry.firmware.map(fw => {
            if (!valid(fw.id)) throw new Error("Invalid firmware ID");
            return {
                id: fw.id, title: label(fw.title), summary: label(fw.summary),
                warning: fw.warning ? label(fw.warning) : "",
            };
        }),
    };
    bindReleases(demo, manifest, board.id);
    if (!Object.hasOwn(boards, board.id)) {
        const {family, model, chip, variant} = board;
        if (!/^SF32LB\d+$/.test(family) || !model) throw new Error("Missing board details");
        boards[board.id] = {family, model, chip, variant};
    }
    demos.push(demo);
}

export async function loadReleases() {
    const [manifest, entries] = await Promise.all([
        catalogue("firmware.json"),
        catalogue("entries.json").catch(error => {
            console.warn("Additional demo catalogue unavailable", error);
            return {};
        }),
    ]);
    for (const demo of demos) bindReleases(demo, manifest);
    for (const [id, entry] of Object.entries(entries || {})) {
        // An incomplete import must not take the other demos offline.
        try { addEntry(id, entry, manifest); }
        catch (error) { console.warn("Skipping demo", id, error); }
    }
}
