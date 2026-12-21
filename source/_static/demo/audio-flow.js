/* Browser-side preview. The serial panel owns the port and submits commands. */
(() => {
    "use strict";
    const mic = "pdm_dump.wav", tx = "speaker_output.wav", aec = "aec_output.wav";
    const symbols = {
        music: "M9 17V5l11-2v12M9 17a3 3 0 1 1-3-3h3m11 1a3 3 0 1 1-3-3h3",
        speaker: "M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14",
        mic: "M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3",
        signal: "M2 12h4l3-8 5 16 3-8h5",
        voice: "M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4",
        process: "M3 5h5m4 0h9M8 3h4v4H8zM3 12h12m4 0h2m-6-2h4v4h-4zM3 19h2m4 0h12M5 17h4v4H5z",
        file: "M5 3h9l5 5v13H5zM14 3v6h5M8 15h2l1-3 2 6 1-3h2",
        transfer: "M3 8h17l-4-4m5 12H4l4 4",
        computer: "M4 4h16v12H4zM12 16v4m-5 0h10"
    };
    function icon(key) {
        return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+symbols[key]+'"/></svg>';
    }
    function mount(root) {
        if (root.dataset.flowReady) return;
        const english = /^en/i.test(root.lang || document.documentElement.lang);
        const t = (zh, en) => english ? en : zh;
        const modes = {
            live: t("边播边录", "Play + record"),
            record: t("只录音", "Record"),
            play: t("只播放", "Play"),
            offline: t("离线 AEC", "Offline AEC"),
            export: t("导出 WAV", "Export WAV")
        };
        let music = "live_music.wav", mode = "live";
        root.dataset.flowReady = "true";
        root.innerHTML =
            '<div class="af-head"><strong>' + t("声音从哪里来？", "Where does each file come from?") + '</strong>' +
            '<span>' + t("选择操作，查看信号路径与文件", "Select a mode to trace signals and files") + '</span></div>' +
            '<div class="af-modes" role="group" aria-label="' + t("操作模式", "Operation") + '"></div>' +
            '<div class="af-options">' +
            '<label>' + t("麦克风数量", "Microphones") + '<select class="af-channels"><option>1</option><option>2</option><option selected>4</option></select></label>' +
            '<label>' + t("板上文件", "File on board") + '<select class="af-file"></select></label></div>' +
            '<div class="af-command"><code></code><div class="af-actions"><button class="af-copy" type="button"></button>' +
            '<button class="af-send" type="button" title="' + t("填入指令，确认后再发送", "Fill in the command for review") + '">' +
            t("发到串口面板", "Open in serial panel") + '</button></div></div>' +
            '<div class="af-result" aria-live="polite" aria-atomic="true">' +
            '<div class="af-map"></div><div class="af-legend"></div><div class="af-note"></div></div>';
        const get = selector => root.querySelector(selector);
        const channels = get(".af-channels"), file = get(".af-file");
        const cmd = get(".af-command code"), copy = get(".af-copy"), map = get(".af-map");
        const legend = get(".af-legend"), copyText = t("复制指令", "Copy");
        const modeButtons = Object.keys(modes).map(key => {
            const button = document.createElement("button");
            button.type = "button";
            button.dataset.mode = key;
            button.textContent = modes[key];
            button.addEventListener("click", () => {
                if (mode === key) return;
                mode = key;
                if (key === "export") file.value = mic;
                if (key === "play") file.value = music;
                render();
            });
            get(".af-modes").append(button);
            return button;
        });
        [music, mic, tx, aec].forEach(name => file.add(new Option(name, name)));
        window.addEventListener("audio-track", event => {
            const name = event.detail?.name;
            if (typeof name !== "string") return;
            const track = name.replace(/^\//, "");
            // A recording target cannot also be the live playback source.
            if (!/^[\p{L}\p{N}_+-][\p{L}\p{N}._+-]*\.wav$/iu.test(track) ||
                new TextEncoder().encode(track).length > 126 ||
                [mic, tx, aec].includes(track.toLowerCase())) return;
            music = track;
            file.options[0] = new Option(music, music);
            if (mode === "play") file.value = music;
            render();
        });
        channels.addEventListener("change", render);
        file.addEventListener("change", render);
        get(".af-send").addEventListener("click", () => {
            window.dispatchEvent(new CustomEvent("audio-command", {detail: {command: cmd.textContent}}));
        });
        copy.addEventListener("click", async () => {
            const value = cmd.textContent;
            try {
                await navigator.clipboard.writeText(value);
                if (value === cmd.textContent) copy.textContent = t("已复制", "Copied");
            } catch {
                if (value !== cmd.textContent) return;
                const selection = window.getSelection();
                const range = document.createRange();
                range.selectNodeContents(cmd);
                selection.removeAllRanges();
                selection.addRange(range);
                copy.textContent = t("已选中，请复制", "Selected. Copy manually");
            }
        });

        function card(slot, symbol, title, detail, output) {
            const node = document.createElement("div");
            node.className = "af-card af-" + slot;
            node.innerHTML = '<div class="af-heading">' + icon(symbol) +
                '<strong></strong></div><div class="af-detail"></div>';
            node.querySelector("strong").textContent = title;
            node.querySelector(".af-detail").textContent = detail;
            if (output) {
                const tag = document.createElement("div");
                tag.className = "af-output";
                tag.innerHTML = icon("file") + "<span></span>";
                tag.querySelector("span").textContent = output;
                node.append(tag);
            }
            map.append(node);
        }
        function arrow(name) {
            const el = document.createElement("span");
            el.className = "af-edge af-" + name;
            el.setAttribute("aria-hidden","true");
            map.append(el);
        }

        function render() {
            modeButtons.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
            const capture = mode === "live" || mode === "record";
            const chooseFile = mode === "play" || mode === "export";
            channels.parentElement.hidden = !capture;
            file.parentElement.hidden = !chooseFile;
            get(".af-options").hidden = !capture && !chooseFile;
            map.className = "af-map af-" + mode;
            map.replaceChildren();
            legend.replaceChildren();
            legend.hidden = mode !== "live";
            copy.textContent = copyText;
            const count = Number(channels.value), boardFile = file.value;
            const inputs = count === 4 ? "PDM1 + PDM2" : "PDM1";
            const nCh = t(count + " 声道", count + (count === 1 ? " channel" : " channels"));
            const mono = t("单声道", "Mono");
            const samples = "16 kHz · PCM16";
            let note;
            if (mode === "live") {
                cmd.textContent = "pdm play " + music + " " + count;
                card("source", "music", t("板上播放", "Playback"), music);
                card("speaker", "speaker", t("板载喇叭", "Speaker"), t("播放到空气中", "Sound in the room"));
                const room = t("人声、环境声与回声", "Voice, noise and echo");
                card("input", "mic", t("麦克风", "Microphones"), room);
                card("ref", "signal", t("播放参考", "TX reference"), t("发声前取样 · 单声道", "Mono, before speaker"), tx);
                card("raw", "voice", t("原始录音", "Raw MIC"), inputs + " · " + nCh, mic);
                const mix = document.createElement("div");
                mix.className = "af-room";
                mix.textContent = room;
                get(".af-raw .af-heading").after(mix);
                card("result", "process", t("实时 AEC", "Real-time AEC"), mono + " · ACPU", aec);
                ["to-speaker","echo","to-ref","to-raw","from-ref","from-raw"].forEach(arrow);
                legend.innerHTML = '<span>' + t("数字音频", "Digital audio") + '</span><span>' +
                    t("空气中的回声", "Acoustic echo") + '</span><span>' + icon("file") +
                    t("本轮写入的 WAV", "WAV written this run") + '</span>';
                note = t("原始录音和播放参考同时送入实时 AEC。播放结束后，三份 WAV 覆盖同名文件。离线处理前请先导出本轮结果。",
                         "Raw MIC audio and the digital reference feed AEC in real time. Playback replaces all three WAV files. Export them before running offline AEC.");
            } else if (mode === "offline") {
                cmd.textContent = "pdm aec " + mic + " " + tx;
                card("ref", "file", t("输入 1 · 麦克风", "Input 1 · MIC"), mic);
                card("raw", "file", t("输入 2 · 播放参考", "Input 2 · TX"), tx);
                card("result", "process", t("离线 AEC", "Offline AEC"), mono + " · HCPU", aec);
                ["from-ref","from-raw"].forEach(arrow);
                note = t("请使用同一轮录放的两份文件。板子默认读取第一路麦克风数据，重新对齐参考，只覆盖 aec_output.wav。请先导出实时结果。",
                         "Use both files from one run. The board reads MIC channel 1 by default, aligns the reference and replaces only aec_output.wav. Export the real-time result first.");
            } else {
                if (mode === "record") {
                    cmd.textContent = count === 4 ? "pdm rec4 3" : "pdm rec 3 " + count;
                    const size = (3 * count * 32000 + 44).toLocaleString("en-US");
                    card("source","mic",t("麦克风", "Microphones"),inputs);
                    card("middle","voice",t("录音 3 秒", "Record 3 s"), nCh + " · " + samples);
                    card("result","file",t("原始录音","Raw MIC"),size + t(" 字节"," bytes"),mic);
                    note = t("只覆盖麦克风录音。板上已有的播放参考和 AEC 输出仍属于之前的录放。",
                             "Only the microphone recording is replaced. Any existing reference and AEC output still belong to a previous run.");
                } else if (mode === "play") {
                    cmd.textContent = "pdm play " + boardFile;
                    card("source","file",t("板上文件","Board file"),boardFile);
                    card("middle","signal",t("播放接口","Playback"),mono + " · 16 kHz");
                    card("result","speaker",t("板载喇叭","Speaker"),t("仅回放","Playback only"));
                    note = t("双声道取左右平均，三或四声道取第一路。命令末尾加 0 也能仅播放。板上文件保持原样。",
                             "Stereo is averaged. Three or four channels use channel 1. Adding 0 also selects playback only. Files on the board stay intact.");
                } else {
                    cmd.textContent = "pdm export " + boardFile;
                    card("source","file",t("板上文件","Board file"),"/"+boardFile);
                    card("middle","transfer",t("串口传输","Serial transfer"),"YMODEM");
                    card("result","computer",t("电脑接收","PC copy"),boardFile);
                    note = t("等到 pdm: export done 后保存文件。板上保留原件，电脑上请按轮次分目录保存。",
                             "Save the file after pdm: export done. The original stays on the board. Use a separate PC folder for each run.");
                    if (boardFile === aec) note += t(" 这份文件来自最近一次实时或离线处理。",
                                                     " This file comes from the latest real-time or offline run.");
                }
                ["forward","finish"].forEach(arrow);
            }
            get(".af-note").textContent = note;
        }
        render();
    }
    const init = () => document.querySelectorAll("[data-audio-flow]").forEach(mount);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once: true});
    else init();
})();
