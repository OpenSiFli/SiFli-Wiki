import { boards, demos, t } from "./firmware.js";

// Use the same board list for browsing and for the firmware selector, including SDK-only builds.
export function targets(item) {
    return [...new Set(item.firmware.flatMap(fw => fw.releases.flatMap(r => Object.keys(r.files))))];
}

export function boardName(id) {
    const {family, model, variant} = boards[id];
    return `${family}-DevKit-${model}` + (variant ? " · " + variant : "");
}

export async function loadCategories() {
    try {
        const response = await fetch(new URL("categories.json", import.meta.url), {cache: "no-cache"});
        if (!response.ok) throw new Error("HTTP " + response.status);
        const {functions, assignments, series} = await response.json();
        const label = item => t(item.title.zh, item.title.en);
        return {
            functions: functions.map(group => ({
                id: group.id, name: label(group),
                children: group.children.map(item => ({id: item.id, name: label(item)})),
            })),
            assignments: new Map(Object.entries(assignments)),
            series: series.map(group => ({id: group.id, name: label(group), families: new Set(group.families)})),
        };
    } catch (error) {
        console.warn("Demo categories unavailable", error);
        return null;
    }
}

export function createFilters(container, search, config, params, onChange) {
    // Keep keyword search available even if the optional category file is missing.
    const {functions = [], assignments = new Map(), series = []} = config || {};
    const allBoards = [...new Set(demos.flatMap(targets))];
    const other = "_other";
    const unassigned = "_unassigned";
    const groupFor = id => functions.find(group => group.id === id || group.children.some(item => item.id === id));
    const seriesFor = id => series.find(group => group.families.has(boards[id].family))?.id || other;
    if (demos.some(item => !groupFor(assignments.get(item.id)))) {
        functions.push({id: unassigned, name: t("未分类", "Uncategorized"), children: []});
    }
    // Old links to Xiaozhi may still include its previous audio category.
    const category = params.get("demo") === "xiaozhi" && params.get("category") === "audio"
        ? assignments.get("xiaozhi") : params.get("category");
    const group = groupFor(category);
    let primary = group?.id || "";
    let secondary = group?.children.find(item => item.id === category)?.id || "";
    let family = series.find(item => item.id === params.get("series"))?.id ||
        (config && params.get("series") === other ? other : "");
    const keywords = new Map(demos.map(item => [item, [
        item.id, item.title, categoryName(item), item.summary, ...item.firmware.flatMap(fw => [fw.title, fw.summary]),
    ].join(" ").toLowerCase()]));
    search.value = params.get("q") || "";
    search.oninput = onChange;

    container.innerHTML = `
        <div class="demo-filter-row">
            <div id="demo-function"></div>
            <div class="demo-results">
                <span role="status"></span>
                <button type="button" id="demo-clear">${t("重置筛选", "Reset filters")}</button>
            </div>
        </div>
        <div id="demo-subcategory"></div>
        <div class="demo-filter-row">
            <div id="demo-series"></div>
            <select id="demo-model" aria-label="${t("开发板型号", "Board model")}"></select>
        </div>`;
    const el = name => container.querySelector("#demo-" + name);
    const model = el("model");
    const count = container.querySelector('[role="status"]');

    function choices(row, label, options, onSelect) {
        row.setAttribute("role", "group");
        row.setAttribute("aria-label", label);
        const title = document.createElement("strong");
        title.textContent = label;
        row.replaceChildren(title);
        for (const {id, name} of [{id: "", name: t("全部", "All")}, ...options]) {
            const button = document.createElement("button");
            button.type = "button";
            button.value = id;
            button.textContent = name;
            button.onclick = () => { onSelect(id); onChange(); };
            row.append(button);
        }
    }

    function showChildren() {
        const children = groupFor(primary)?.children || [];
        el("subcategory").hidden = !children.length;
        choices(el("subcategory"), t("测试项目", "Test type"), children, id => { secondary = id; });
    }

    function showModels(selected) {
        const ids = allBoards.filter(id => !family || seriesFor(id) === family);
        model.replaceChildren(new Option(t("全部板型", "All board models"), ""),
            ...ids.map(id => new Option(boardName(id), id)));
        if (ids.includes(selected)) model.value = selected;
        model.hidden = !ids.length;
    }

    choices(el("function"), t("Demo 功能", "Function"), functions, id => {
        primary = id;
        secondary = "";
        showChildren();
    });
    choices(el("series"), t("开发板系列", "Board series"),
        [...series, {id: other, name: t("其他系列", "Other series")}], id => {
            family = id;
            showModels();
        });
    showChildren();
    showModels(config && params.get("model"));
    model.onchange = onChange;
    el("clear").onclick = () => {
        primary = secondary = family = "";
        search.value = "";
        showChildren();
        showModels();
        onChange();
        el("function").querySelector("button").focus();
    };

    function matchesBoard(id) {
        return (!family || seriesFor(id) === family) && (!model.value || id === model.value);
    }

    function categoryName(item) {
        const key = assignments.get(item.id);
        const parent = groupFor(key);
        return parent?.children.find(child => child.id === key)?.name || parent?.name || (config ? t("未分类", "Uncategorized") : "");
    }

    return {
        matchesBoard, categoryName,
        matches(item) {
            const key = assignments.get(item.id);
            const parent = groupFor(key)?.id || unassigned;
            return (!primary || primary === parent) && (!secondary || secondary === key) &&
                targets(item).some(matchesBoard) && keywords.get(item).includes(search.value.trim().toLowerCase());
        },
        // The firmware panel still lets users switch to any compatible board.
        followBoard(id) {
            if (matchesBoard(id)) return;
            if (family) family = seriesFor(id);
            showModels(model.value ? id : "");
        },
        render(total) {
            for (const [name, id] of [["function", primary], ["subcategory", secondary], ["series", family]]) {
                for (const button of el(name).querySelectorAll("button")) {
                    button.setAttribute("aria-pressed", button.value === id);
                }
            }
            count.textContent = t(`${total} 个 Demo`, `${total} demo${total === 1 ? "" : "s"}`);
            el("clear").hidden = !primary && !family && !model.value && !search.value;
        },
        write(state) {
            if (primary) state.set("category", secondary || primary);
            if (family) state.set("series", family);
            if (model.value) state.set("model", model.value);
            if (search.value.trim()) state.set("q", search.value.trim());
        },
    };
}
