import { boards, demos, loadReleases, t } from "./firmware.js";
import { createPanel, getPackage } from "./flasher.js";
import { boardName, createFilters, loadCategories, targets } from "./categories.js";

const root = document.getElementById("demo-catalog");
const [categories] = await Promise.all([loadCategories(), loadReleases()]);
const paths = {
    pulse: "M2 12h5l3-9 4 18 3-9h5",
    battery: "M3 7h16v10H3z M22 10v4 M7 10v4 M10 10v4",
    bluetooth: "M6 6l12 12-6 4V2l6 4L6 18",
    mic: "M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0z M5 11v1a7 7 0 0 0 14 0v-1M12 19v3",
    wave: "M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-10v6",
    down: "m6 9 6 6 6-6",
    search: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0zm-2 6 6 6",
    guide: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
    flash: "M7 2v6m10-6v6M4 8h16v3a8 8 0 0 1-16 0V8zm8 11v3",
    download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
    code: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
    external: "M7 17 17 7M7 7h10v10",
    info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0z M12 11v5m0-9v.5",
};
const icon = name => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.9"><path d="${Object.hasOwn(paths, name) ? paths[name] : paths.pulse}"/></svg>`;

// Insert editable titles and descriptions as text, never as template markup.
root.innerHTML = `
    <div class="demo-filters" ${categories ? "" : "hidden"}></div>
    <div class="demo-list">
        <label class="demo-choice">
            <strong>${t("选择 Demo", "Select a demo")}</strong>
            <span class="demo-dropdown">
                <span class="demo-symbol"></span>
                <select id="demo-picker" aria-label="${t("选择 Demo", "Select a demo")}"></select>
                ${icon("down")}
            </span>
        </label>
        <label class="demo-search">
            ${icon("search")}
            <input id="demo-search" type="search" aria-label="${t("搜索 Demo 名称或功能", "Search demos by name or function")}"
                placeholder="${t("搜索 Demo 名称或功能", "Search demos by name or function")}" autocomplete="off">
        </label>
    </div>
    <div id="demo-empty" role="status" hidden>${t("没有符合条件的 Demo，请更换关键词或调整筛选条件。", "No matching demos. Try a different keyword or change your filters.")}</div>
    <div class="demo-setup">
        <div class="demo-intro">
            <div class="demo-header">
                <strong id="demo-heading"></strong>
                <div class="demo-actions">
                    <a id="demo-project" target="_blank" rel="noopener noreferrer" hidden>${icon("code")}${t("Demo 源码", "Demo source")}</a>
                    <a id="demo-guide52" href="core-power-52.html" hidden>${icon("guide")}${t("52 Core 测试文档", "52 Core guide")}</a>
                    <a id="demo-guide">${icon("guide")}<span></span></a>
                </div>
            </div>
            <div id="demo-summary" aria-live="polite"></div>
        </div>
        <div class="demo-config">
            <div class="demo-fields">
                <strong class="demo-heading">${t("官方固件下载", "Official firmware")}</strong>
                <div class="demo-selects">
                    <label>${t("开发板", "Board")}<select id="demo-board"></select></label>
                    <label id="demo-version-field">${t("固件版本", "Firmware version")}<select id="demo-version"></select><small id="demo-version-info" hidden></small></label>
                </div>
                <fieldset>
                    <legend>${t("固件类型", "Firmware type")}</legend>
                    <div id="demo-variants"></div>
                </fieldset>
                <div id="demo-single" hidden></div>
            </div>
            <a id="demo-photo">
                <span id="demo-image"></span>
                <span id="demo-chip"></span>
                <span><span id="demo-caption"></span>${icon("external")}</span>
            </a>
        </div>
        <div class="demo-footer">
            <div id="demo-warning" class="demo-caution" role="alert" hidden></div>
            <div id="demo-package"></div>
            <div class="demo-actions">
                <button id="demo-flash" aria-controls="demo-panel" aria-expanded="false" type="button" class="demo-btn action">${icon("flash")}${t("下载到开发板","Download to board")}</button>
                <a id="demo-save" class="demo-btn" download>${icon("download")}<span>${t("保存固件包","Save firmware")}</span></a>
                <a id="demo-manual" target="_blank" rel="noopener noreferrer">${icon("guide")}${t("手动烧录指南","Manual flashing guide")}</a>
                <button id="demo-local" type="button" aria-controls="demo-panel" aria-expanded="false">${icon("code")}${t("自编译固件烧录","Flash local firmware")}</button>
            </div>
            <div class="demo-hint" role="status">${icon("info")}<span id="demo-note"></span></div>
        </div>
        <div id="demo-panel" hidden></div>
        <div class="demo-sdk" hidden>
            <label>${t("SDK 源码版本", "SDK source version")}<select id="demo-sdk"></select></label>
            <a id="demo-source" target="_blank" rel="noopener noreferrer">${t("查看源码","View source")}${icon("external")}</a>
            <a id="demo-build">${t("查看编译步骤","Build instructions")}</a>
        </div>
    </div>`;

const el = name => document.getElementById("demo-" + name);
const board = el("board");
const version = el("version");
const sdk = el("sdk");
const save = el("save");
const variants = el("variants");
const picker = el("picker");
const choice = root.querySelector(".demo-choice");
const symbol = choice.querySelector(".demo-symbol");
const params = new URLSearchParams(location.search);
const filters = createFilters(root.querySelector(".demo-filters"), el("search"), categories, params, applyFilters);
let demo;
let firmware, releases, sources, saveTask;
const panel = createPanel(root, el("panel"), el("flash"), el("local"));

function updatePicker() {
    const matches = demos.filter(filters.matches);
    filters.render(matches.length);
    picker.replaceChildren(...matches.map(item => new Option(item.title, item.id, false, item === demo)));
    choice.hidden = root.querySelector(".demo-setup").hidden = !matches.length;
    el("empty").hidden = !!matches.length;
    return matches;
}

function applyFilters() {
    const matches = updatePicker();
    const current = matches.includes(demo) ? demo : matches[0];
    if (!current) {
        // Release an open serial panel before hiding it behind an empty result.
        if (!el("panel").hidden) renderRelease();
        else updateLinks();
    } else if (current === demo && filters.matchesBoard(board.value)) {
        updateLinks();
    } else {
        selectDemo(current, targets(current).find(filters.matchesBoard), current === demo ? firmware.id : undefined);
    }
}

function selectDemo(item, target, firmware, tag) {
    demo = item;
    picker.value = item.id;
    choice.dataset.demo = item.id;
    symbol.innerHTML = icon(item.icon);
    el("heading").textContent = item.heading;
    el("summary").textContent = item.summary;
    el("project").hidden = !item.source;
    if (item.source) el("project").href = item.source;
    else el("project").removeAttribute("href");
    const ids = targets(demo);
    board.replaceChildren(...ids.map(id => new Option(boardName(id), id)));
    if (ids.includes(target)) board.value = target;
    selectBoard(firmware, tag);
}

function selectBoard(firmware, tag) {
    const {family, image, model, chip} = boards[board.value];
    const picture = el("image");
    picture.classList.toggle("demo-illustration", !image);
    picture.replaceChildren();
    picture.style.backgroundImage = image ? `url("${new URL(image + ".webp", import.meta.url)}")` : "";
    if (!image) picture.innerHTML = icon(demo.icon);
    el("chip").textContent = image ? chip : family + "-DevKit-" + model;

    const choices = demo.firmware.filter(fw => fw.releases.some(r => r.files[board.value]));
    const current = choices.find(fw => fw.id === firmware) || choices[0];
    const summary = fw => fw.summaryByBoard?.[board.value] ?? fw.summary;
    const single = choices.length === 1;
    variants.closest("fieldset").hidden = single;
    el("single").hidden = !single;
    el("single").textContent = single ? summary(current) : "";
    variants.replaceChildren(...(single ? [] : choices).map(fw => {
        const label = document.createElement("label");
        label.innerHTML = '<input type="radio" name="firmware"><span><strong></strong><span></span></span>';
        const radio = label.querySelector("input");
        radio.value = fw.id;
        radio.checked = current === fw;
        label.querySelector("strong").textContent = fw.title;
        label.querySelector("span span").textContent = summary(fw);
        return label;
    }));
    selectFirmware(current.id, tag);
}

function selectFirmware(id, tag) {
    firmware = demo.firmware.find(fw => fw.id === id);
    const available = firmware.releases.filter(r => r.files[board.value]);
    // A named package without a URL is still a release. Keep unnamed SDK-only records in the SDK picker.
    releases = available.filter(r => r.files[board.value].url || r.files[board.value].name);
    sources = available.filter(r => r.source);
    version.classList.toggle("demo-editions", Boolean(demo.version));
    version.replaceChildren(...releases.map(r => {
        const label = t(r.versionLabel, r.versionLabelEn) || r.versionLabel || r.version;
        const timestamp = r.uploadedAt || r.generatedAt;
        const date = timestamp?.slice(0, 16).replace("T", " ");
        const state = r.version === demo.version ? t("当前版", "Current") :
            demo.history?.some(h => h.version === r.version) ? t("历史版", "Archived") : "";
        const pending = r.files[board.value].url ? "" : t("待上传", "Upload pending");
        return new Option([date, label, state, pending, label === r.version ? "" : r.version]
            .filter(Boolean).join(" · "), r.version);
    }));
    sdk.replaceChildren(...sources.map(r => new Option(r.version, r.version)));
    el("version-field").hidden = !releases.length;
    sdk.parentElement.parentElement.hidden = !sources.length;
    if (releases.some(r => r.version === tag)) version.value = tag;
    // Old bookmarks used version for an SDK-only release.
    matchSource(tag || version.value);
    renderRelease();
}

function matchSource(tag) {
    // Keep the independent SDK selection if a package has no matching source.
    if (sources.some(r => r.version === tag)) sdk.value = tag;
}

function updateLocation(state) {
    history.replaceState(null, "", state.size ? "?" + state : location.pathname);
    for (const link of document.querySelectorAll(".nav-languages-choices a")) link.search = state;
}

function updateLinks() {
    const state = new URLSearchParams({demo: demo.id, board: board.value, firmware: firmware.id});
    if (version.value) state.set("version", version.value);
    if (sdk.value) state.set("sdk", sdk.value);
    // The guide carries the current list back to the catalogue on return.
    filters.write(state);
    const archivedGuide = demo.history?.find(item => item.version === version.value)?.guide;
    const page = `${archivedGuide || demo.id}.html?${state}`;
    el("guide").href = page + (firmware.section ? "#" + firmware.section : "");
    el("guide52").hidden = demo.id !== "core-power";
    if (demo.id === "core-power") {
        const is52 = boards[board.value].family === "SF32LB52";
        el("guide52").href = "core-power-52.html" + (is52 ? "?" + state : "");
        el("guide").href = is52 ? "core-power.html" : page;
    }
    el("guide").querySelector("span").textContent = demo.id === "core-power"
        ? t("57 Core 测试文档", "57 Core guide") : t("查看测试说明", "Test guide");
    const {family, model, image} = boards[board.value];
    const boardLink = demo.boardLinks[board.value] ||
        (image && `../board/${family.toLowerCase()}x/${family}-DevKit-${model}.html`);
    const photo = el("photo");
    photo.href = boardLink || el("guide").href;
    if (photo.origin !== location.origin) {
        photo.target = "_blank";
        photo.rel = "noopener noreferrer";
    } else {
        photo.removeAttribute("target");
        photo.removeAttribute("rel");
    }
    el("caption").textContent = boardLink ? t("开发板说明", "Board guide") : t("测试说明", "Test guide");
    if (sdk.value) el("source").href = sources[sdk.selectedIndex].source;
    else el("source").removeAttribute("href");
    el("build").href = page + "#build-firmware";
    el("build").hidden = demo.id !== "power";
    // An empty result has no active demo. Do not retain a stale board or category pairing.
    if (choice.hidden) {
        for (const key of ["demo", "board", "firmware", "version", "sdk"]) state.delete(key);
    }
    updateLocation(state);
}

function renderRelease() {
    saveTask?.abort();
    saveTask = null;
    save.querySelector("span").textContent = t("保存固件包","Save firmware");
    const release = releases[version.selectedIndex];
    const record = release?.files[board.value];
    const file = record?.url ? record : undefined;
    const pending = !file && record?.name;
    const archived = demo.history?.find(item => item.version === version.value);
    const describe = fw => archived?.firmware.find(item => item.id === fw.id) || fw;
    const selected = describe(firmware);
    el("summary").textContent = archived?.summary || demo.summary;
    el("warning").textContent = selected.warning || "";
    el("warning").hidden = !selected.warning;
    if (demo.history?.length) {
        if (!el("single").hidden) el("single").textContent = selected.summary;
        for (const label of variants.querySelectorAll("label")) {
            const variant = describe(demo.firmware.find(fw => fw.id === label.querySelector("input").value));
            label.querySelector("strong").textContent = variant.title;
            label.querySelector("span span").textContent = variant.summary;
        }
    }
    updateLinks();
    const name = file ? new URL(file.url).pathname.split("/").pop() : "";
    const releaseName = t(release?.versionLabel, release?.versionLabelEn) || release?.versionLabel || release?.version;
    const info = el("version-info");
    const stamp = release?.uploadedAt || release?.generatedAt;
    info.hidden = !stamp && releaseName === release?.version;
    const origin = release?.uploadedAt ? t("上传", "Uploaded") : t("生成", "Generated");
    info.textContent = [stamp && origin + " " + stamp.replace("T", " "), release?.version]
        .filter(Boolean).join(" · ");
    version.title = version.selectedOptions[0]?.text || "";
    el("package").textContent = name || t("当前板型和固件类型暂无官方固件包。", "No prebuilt firmware for this board and firmware type.");
    if (pending) {
        el("package").textContent = t("固件包待上传", "Upload pending") + " · " + releaseName + " · " + record.name;
    }
    save.hidden = !file;
    if (file) save.href = file.url;
    else save.removeAttribute("href");
    save.download = name;
    save.classList.toggle("action", !!release?.manual);
    el("manual").hidden = !release?.manual;
    if (release?.manual) el("manual").href = release.manual;
    else el("manual").removeAttribute("href");
    el("flash").hidden = !file || !!release.manual;
    el("local").classList.toggle("demo-btn", !file);
    el("local").classList.toggle("action", !file);
    panel.reset({
        file, board: board.value, version: version.value, versionText: version.selectedOptions[0]?.text, externalUart: demo.externalUart,
        guide: demo.externalUart && boards[board.value].family === "SF32LB52" ? el("guide52").href : el("guide").href,
        label: [board.selectedOptions[0].text, selected.title].join(" · "),
    });

    if (release?.manual) {
        el("note").textContent = t("此版本需要手动烧录，请按对应版本指南操作。", "This release requires manual flashing. Follow its version-specific guide.");
    } else if (demo.externalUart) {
        const power = boards[board.value].family === "SF32LB52"
            ? t("PPK2 的 3.3 V 输出接 PVDD、VDDIO、AVDD33、VDDSIP 四路。", "Connect the 3.3 V PPK2 output to all four rails (PVDD, VDDIO, AVDD33 and VDDSIP). ")
            : t("PPK2 的 3.3 V 输出接 PVDD、VDDIO、AVDD33 三路。", "Connect the 3.3 V PPK2 output to all three rails (PVDD, VDDIO and AVDD33). ");
        el("note").textContent = power + t("板载 Type-C 留空，选择外接串口板的 COM 口烧录。校验后断电，拔下串口线再测量。", "Leave the board’s Type-C port unplugged and flash via the external UART adapter. After verification, power off and remove the adapter before measuring.");
    } else if (file) {
        el("note").textContent = t("用 USB 数据线连接开发板，在桌面版 Chrome 或 Edge 中直接下载，无需先保存固件包。", "Connect the board by USB and download directly in desktop Chrome or Edge. No need to save the file first.");
    } else if (pending) {
        el("note").textContent = t("可先查看测试说明。已有本地固件包时，点击“自编译固件烧录”，选择“ZIP / 7z”导入。",
            "Read the test guide now. If you have the package, choose Flash local firmware, then ZIP / 7z.");
    } else {
        el("note").textContent = t("可选择下方 SDK 源码自行编译，或导入已有的编译目录、ZIP 或 7z。", "Build from the SDK source below or import a build folder, ZIP or 7z.");
    }
}

save.addEventListener("click", async event => {
    const file = releases[version.selectedIndex]?.files[board.value];
    if (!file?.url) return event.preventDefault();
    // External release hosts may only support a direct attachment download.
    if (!file.sha256) return;
    event.preventDefault();
    if (saveTask) return;
    const request = saveTask = new AbortController();
    const label = save.querySelector("span");
    label.textContent = t("正在获取…", "Fetching…");
    try {
        const data = await getPackage(file, request.signal, percent => {
            label.textContent = t("正在获取 ", "Fetching ") + percent + "%";
        });
        request.signal.throwIfAborted();
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([data], {type: "application/octet-stream"}));
        link.download = save.download;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        el("note").textContent = t("固件校验通过，已交给浏览器保存。", "Checksum verified. Your browser will save the package.");
    } catch (error) {
        if (!request.signal.aborted) el("note").textContent = t("保存失败，请重试。", "Could not save the package. ") + error.message;
    } finally {
        if (saveTask === request) {
            label.textContent = t("保存固件包", "Save firmware");
            saveTask = null;
        }
    }
});

picker.addEventListener("change", () => {
    const item = demos.find(item => item.id === picker.value);
    if (demo !== item) selectDemo(item, targets(item).find(filters.matchesBoard));
});
board.addEventListener("change", () => {
    if (!filters.matchesBoard(board.value)) {
        filters.followBoard(board.value);
        updatePicker();
    }
    selectBoard(firmware.id);
});
variants.addEventListener("change", event => selectFirmware(event.target.value, demo.history?.length ? version.value : undefined));
version.addEventListener("change", () => {
    matchSource(version.value);
    renderRelease();
});
sdk.addEventListener("change", updateLinks);
if (demos.length) {
    const requested = demos.find(d => d.id === params.get("demo"));
    if (requested || !params.has("demo")) {
        selectDemo(requested || demos[0], params.get("board"), params.get("firmware"), params.get("version"));
        matchSource(params.get("sdk"));
    } else {
        selectDemo(demos[0]);
    }
    applyFilters();
} else {
    const empty = el("empty");
    empty.textContent = t("暂无可用的 Demo。", "No demos are currently available.");
    empty.hidden = false;
    root.replaceChildren(empty);
    updateLocation(new URLSearchParams());
}
root.classList.add("ready");
