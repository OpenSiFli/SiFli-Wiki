"use strict";
(() => {
  const ui = id => document.getElementById("demo-" + id);
  const submit = ui("submit");
  const tabs = ui("manager").querySelectorAll("[data-pane]");
  const panes = [...tabs].map(tab => tab.dataset.pane);
  const isEditor = pane => pane === "settings" || pane === "release";
  let state, active, plan, categories, busy = false;
  let selection, initial, targets, resourceSelection;
  const editions = item => item ? [item, ...(item.history || [])] : [];
  const edition = (item, version) => editions(item).find(row => row.version === version);
  const imported = id => state?.items.find(item => item.id === id);

  function editionName(row) {
    const time = row.uploadedAt || row.generatedAt;
    const stamp = time?.slice(0, 16).replace("T", " ");
    return [stamp, row.versionLabel || row.versionLabelEn, row.version].filter(Boolean).join(" · ");
  }

  function message(text = "", status = "") {
    ui("message").textContent = text;
    ui("message").dataset.status = status;
  }

  function controls() {
    ui("input").inert = busy;
    ui("policy").disabled = active !== "import" || !ui("archive").files.length;
    ui("back").disabled = busy;
    ui("back").textContent = plan ? "返回修改" : "重置修改";
    ui("back").hidden = !plan && (active === "undo" || active === "versions");
    const available = state && (isEditor(active) ? initial : active === "import" ? ui("archive").files.length :
      active === "versions" ? ui("version-target").value :
      active === "urls" ? ui("item").value : active === "categories" ? categories : ui("history").value);
    const confirmation = ui("confirm");
    if (confirmation) confirmation.disabled = busy;
    submit.disabled = busy || !available || !!(plan && !plan.fingerprint) ||
      !!(confirmation && confirmation.value !== confirmation.dataset.version);
    submit.classList.toggle("demo-danger", !!confirmation);
    submit.textContent = confirmation ? (active === "import" ? "备份并完全替换" : "备份并删除旧版") :
      plan ? (active === "undo" ? "确认恢复" : "备份并保存") :
      active === "versions" ? (ui("version-action").value === "activate" ? "预览切换" : "预览删除") :
      (active === "undo" ? "预览恢复" : "预览修改");
  }

  function edit(pane, keepInputs = false) {
    active = pane;
    plan = null;
    tabs.forEach(tab => tab.setAttribute("aria-pressed", tab.dataset.pane === pane));
    panes.forEach(id => {
      ui(id).hidden = id !== pane;
      if (isEditor(id)) {
        ui(id).disabled = id !== pane;
        return;
      }
      ui(id).querySelectorAll("input, select").forEach(el => {
        el.disabled = id !== pane || (id === "categories" && !categories);
      });
    });
    if (!keepInputs) showEditor(selection);
    ui("input").hidden = false;
    ui("preview").hidden = true;
    ui("preview").replaceChildren();
    window.scrollTo(0, 0);
    message();
    controls();
  }

  const boardIds = records => distinct(records.flatMap(record => Object.keys(record.files)));
  const value = id => ui(id).value.trim();
  function field(container, label, text, type = "text") {
    const row = node("label", label);
    const input = node("input");
    input.type = type;
    input.value = text || "";
    row.append(input);
    container.append(row);
    return input;
  }

  function showSettings(id, variants) {
    const settings = state.settings[id];
    ui("visible").checked = settings.visible;
    for (const lang of ["zh", "en"]) {
      ui("heading-" + lang).value = settings.heading[lang];
      ui("summary-" + lang).value = settings.summary[lang];
    }
    ui("source").value = settings.source;
    const links = ui("board-links");
    links.replaceChildren();
    for (const board of boardIds(Object.values(variants).flat())) {
      const input = field(links, board, settings.boardLinks[board]);
      input.dataset.board = board;
      input.inputMode = "url";
      input.placeholder = "默认说明";
    }
  }

  // Only this bucket has a known public alias. Never forward a signed query to another host.
  function suggestPublicLink(input) {
    const hint = node("div", "", "row warning");
    const use = node("button", "改用 downloads.sifli.com");
    use.type = "button";
    const message = node("span");
    hint.append(message, use);
    (input.closest("label") || input).after(hint);
    function update() {
      hint.hidden = true;
      let link;
      try { link = new URL(input.value.trim()); } catch { return; }
      if (link.origin !== "https://downloads-1303969403.cos.ap-shanghai.myqcloud.com" ||
          link.username || link.password || link.pathname === "/") return;
      hint.hidden = input.disabled;
      use.hidden = !!(link.search || link.hash);
      message.textContent = use.hidden
        ? "这个 COS 地址带有参数或片段。请核对文件，填写不含临时签名的公开下载地址。"
        : "这个 COS 桶的直链可能返回 HTTP 403。使用公开域名后，请核对文件和 SHA-256。";
      use.onclick = () => {
        if (use.hidden) return;
        link.hostname = "downloads.sifli.com";
        input.value = link.href;
        input.dispatchEvent(new Event("input", {bubbles: true}));
        input.focus();
      };
    }
    input.addEventListener("input", update);
    update();
    return update;
  }

  function showRelease(id, variants, preferred) {
    const item = state.items.find(d => d.id === id);
    const keys = Object.keys(variants);
    const variant = keys.includes(preferred.variant) ? preferred.variant : keys[0];
    ui("variant").replaceChildren(...keys.map(key => {
      const file = item?.files.find(f => f.kind === "firmware" && f.id === key);
      return option(file?.title.zh || title(key), key);
    }));
    ui("variant").value = variant;
    const records = [...variants[variant]].sort((a, b) =>
      Number(!!b.preferred) - Number(!!a.preferred) ||
      (Date.parse(b.uploadedAt || b.generatedAt) || 0) - (Date.parse(a.uploadedAt || a.generatedAt) || 0));
    const current = preferred.original === "" ? null :
      records.find(r => r.version === preferred.original) || records[0];
    const original = current?.version || "";
    selection = {id, variant, original};
    ui("original").replaceChildren(...records.map(r => option(editionName(r), r.version)), option("＋ 新增版本", ""));
    ui("original").value = original;
    const bound = !!edition(item, original)?.files.some(f => f.kind === "firmware" && f.id === variant);
    ui("bound").hidden = !bound;
    ui("version").value = original;
    ui("version").readOnly = bound;
    ui("version-label").value = current?.versionLabel || "";
    ui("version-label-en").value = current?.versionLabelEn || "";
    ui("generated-at").value = current?.generatedAt || "";
    ui("uploaded-at").value = current?.uploadedAt || "";
    const archived = item?.history?.some(row => row.version === original);
    ui("first").checked = !archived && !!current?.preferred;
    ui("first").disabled = !!archived;
    ui("release-source").value = current?.source || "";
    ui("manual").value = current?.manual || "";
    ui("targets").replaceChildren();
    const boards = boardIds(records);
    targets = boards.map(board => {
      const file = current?.files[board];
      const block = node("div", "", "board");
      const enabled = field(block, board, board, "checkbox");
      enabled.parentElement.className = "check";
      enabled.parentElement.prepend(enabled);
      enabled.checked = enabled.disabled = !!file || boards.length === 1;
      const url = field(block, "固件下载链接", file?.url, "url");
      url.placeholder = "https://…";
      const updateSuggestion = suggestPublicLink(url);
      const locked = bound && board === item.board;
      const sha = field(block, locked ? "SHA-256（随导入包锁定）" : "SHA-256（可选）", file?.sha256);
      sha.readOnly = locked;
      sha.pattern = "[0-9a-fA-F]{64}";
      sha.placeholder = "64 位十六进制校验值";
      url.oninput = () => {
        if (!sha.readOnly) sha.value = url.value.trim() === file?.url ? file.sha256 || "" : "";
      };
      enabled.onchange = () => {
        for (const el of [url, sha]) el.disabled = el.parentElement.hidden = !enabled.checked;
        updateSuggestion();
      };
      enabled.onchange();
      ui("targets").append(block);
      return {board, enabled, url, sha};
    });
  }

  function readEditor() {
    const {id, variant, original} = selection;
    if (active === "settings") {
      const both = key => ({zh: value(key + "-zh"), en: value(key + "-en")});
      const boardLinks = {};
      for (const input of ui("board-links").querySelectorAll("input")) {
        if (input.value.trim()) boardLinks[input.dataset.board] = input.value.trim();
      }
      return {kind: active, id, previous: state.settings[id], settings: {
        visible: ui("visible").checked, heading: both("heading"), summary: both("summary"),
        source: value("source"), boardLinks
      }};
    }
    const files = {};
    for (const {board, enabled, url, sha} of targets) {
      if (enabled.checked) files[board] = {url: url.value.trim(), sha256: sha.value.trim()};
    }
    return {kind: active, id, variant, original, version: value("version"),
      versionLabel: value("version-label"), versionLabelEn: value("version-label-en"),
      generatedAt: value("generated-at"), uploadedAt: value("uploaded-at"),
      first: ui("first").checked,
      source: value("release-source"), manual: value("manual"), files, previous: data.firmware[id][variant]};
  }

  function showEditor(preferred = {}) {
    initial = null;
    ui("picker").hidden = ui("settings-error").hidden = true;
    if (!isEditor(active)) return;
    const id = preferred.id || ui("choice").value;
    const variants = data?.firmware[id];
    const available = variants && Object.keys(variants).length && state?.settings !== undefined &&
      (active === "release" || state.settings?.[id]);
    ui(active).hidden = ui(active).disabled = !available;
    if (!available) {
      ui("settings-error").hidden = !state;
      ui("settings-error").textContent = state?.settingsError || "请通过「启动Wiki管理.bat」打开新版管理工作台，重新读取 Demo。";
      return;
    }
    ui("picker").hidden = false;
    ui("choice").value = id;
    ui("view").disabled = state.settings?.[id]?.visible === false;
    selection = {...preferred, id};
    if (active === "settings") showSettings(id, variants);
    else showRelease(id, variants, preferred);
    initial = JSON.stringify(readEditor());
  }

  function dirty() {
    if (!state) return false;
    if (initial) return initial !== JSON.stringify(readEditor());
    if (active === "import") return !!ui("archive").files.length;
    if (active === "categories") return JSON.stringify(categories) !== JSON.stringify(state.categories);
    if (active === "urls") return [...ui("files").querySelectorAll("input")].some(input =>
      input.value.trim() !== input.defaultValue);
    return false;
  }
  function canLeave() {
    return !dirty() || confirm("当前修改还没有保存，确认放弃这些修改？");
  }
  function resetPane() {
    if (active === "import") {
      ui("archive").value = "";
      resetPolicy();
    }
    if (active === "versions") showVersions();
    if (active === "urls") showResources(resourceSelection?.version);
    if (active === "categories" && state?.categories) {
      categories = structuredClone(state.categories);
      showCategories();
    }
  }

  function choose(next) {
    if (canLeave()) {
      showEditor(next);
      message();
      controls();
    } else {
      ui("choice").value = selection.id;
      if (active === "release") {
        ui("variant").value = selection.variant;
        ui("original").value = selection.original;
      }
    }
  }

  function listFiles(files, editable) {
    const list = node("div", "", "boards");
    const label = node("h3");
    list.append(label);
    const refresh = () => {
      const count = list.querySelectorAll('[data-ready="false"]').length;
      label.textContent = files.length + " 个文件 · " + count + " 个待补链接";
    };
    for (const f of files) {
      const box = node("div", "", "board");
      const row = node("div", "", "row");
      const badge = node("span", "", "badge");
      const update = url => {
        badge.dataset.ready = String(Boolean(url));
        badge.textContent = url ? "已填链接" : "待补链接";
      };
      update(f.url);
      row.append(badge, node("strong", f.name),
        node("span", (f.kind === "firmware" ? "固件" : "附件") + " · " +
          Number(f.size).toLocaleString("zh-CN") + " 字节", "meta"));
      box.append(row, node("code", "SHA-256  " + f.sha256));
      if (editable) {
        const input = node("input");
        input.type = "url";
        input.inputMode = "url";
        input.dataset.fileId = f.id;
        input.setAttribute("aria-label", f.name + " 下载链接");
        input.placeholder = "https://…/" + f.name;
        input.defaultValue = f.url || "";
        input.autocomplete = "off";
        input.oninput = () => {
          input.setCustomValidity("");
          update(input.value.trim());
          refresh();
          message();
        };
        box.append(input);
        suggestPublicLink(input);
      } else if (f.url) box.append(node("p", f.url));
      list.append(box);
    }
    refresh();
    return list;
  }

  function showResources(version) {
    const item = imported(ui("item").value);
    const releases = editions(item);
    const selected = edition(item, version) || item;
    ui("resource-version").replaceChildren(...releases.map(row =>
      option(editionName(row) + (row === item ? " · 当前版" : " · 历史版"), row.version)));
    resourceSelection = selected && {id: item.id, version: selected.version};
    ui("files").replaceChildren();
    if (selected) {
      ui("resource-version").value = selected.version;
      ui("files").append(listFiles(selected.files, true));
    }
    message();
    controls();
  }

  function changeResource(version) {
    if (canLeave()) return showResources(version);
    ui("item").value = resourceSelection.id;
    ui("resource-version").value = resourceSelection.version;
  }

  function resetPolicy() {
    ui("policy").value = "keep";
    showPolicy();
  }

  function showPolicy() {
    const replace = ui("policy").value === "replace";
    const hint = ui("policy-hint");
    hint.classList.toggle("warning", replace);
    hint.textContent = replace
      ? "请先预览删除范围。完全替换将移除这个 Demo 之前导入的双语指南和下载记录。手动添加的独立版本及 COS 文件保留。"
      : "推荐保留旧版。可在「版本管理」切换当前版本，或单独删除历史版本。首次导入无需处理旧版。";
  }

  function compareFiles(before, after, left, right, beforeSummary, afterSummary) {
    const panel = node("div", "", "boards demo-comparison");
    if (beforeSummary?.zh || afterSummary?.zh) {
      const box = node("div", "", "board");
      const heading = node("div", "", "row");
      const changed = ["zh", "en"].filter(lang => beforeSummary?.[lang] !== afterSummary?.[lang]);
      heading.append(node("strong", "功能说明"),
        node("span", !changed.length ? "说明相同" : changed.length === 2 ? "中英文说明不同" :
          changed[0] === "zh" ? "中文说明不同" : "英文说明不同", "badge"));
      box.append(heading);
      const descriptions = lang => {
        const pair = node("div", "", "demo-pair");
        for (const [name, text] of [[left, beforeSummary?.[lang]], [right, afterSummary?.[lang]]]) {
          const column = node("div", "", "demo-file");
          column.append(node("span", name, "meta"), node("p", text || "无"));
          pair.append(column);
        }
        return pair;
      };
      const english = node("details");
      english.append(node("summary", "对照英文说明"), descriptions("en"));
      box.append(descriptions("zh"), english);
      panel.append(box);
    }
    const keys = distinct([...before, ...after].map(f => f.id));
    const column = (file, heading) => {
      const box = node("div", "", "demo-file");
      box.append(node("span", heading, "meta"));
      if (!file) {
        box.append(node("p", "此版本未包含该文件"));
        return box;
      }
      const line = node("div", "", "row");
      const badge = node("span", file.url ? "已填链接" : "待补链接", "badge");
      badge.dataset.ready = String(!!file.url);
      line.append(badge, node("strong", file.name));
      box.append(line, node("span", (file.kind === "firmware" ? "固件" : "附件") + " · " +
        Number(file.size).toLocaleString("zh-CN") + " 字节"), node("code", "SHA-256  " + file.sha256));
      if (file.url) box.append(node("span", file.url, "meta"));
      return box;
    };
    for (const key of keys) {
      const a = before.find(f => f.id === key), b = after.find(f => f.id === key);
      const changes = [];
      if (!a || !b) changes.push("仅" + (!a ? right : left) + " 包含");
      else {
        if (a.sha256 !== b.sha256 || a.size !== b.size) changes.push("内容不同");
        if (a.name !== b.name) changes.push("文件名不同");
        if (a.kind !== b.kind) changes.push("类型不同");
        if (a.url !== b.url) changes.push("链接不同");
      }
      const box = node("div", "", "board");
      const heading = node("div", "", "row");
      heading.append(node("strong", (b || a).title.zh),
        node("span", changes.join(" · ") || "文件及链接相同", "badge"));
      const pair = node("div", "", "demo-pair");
      pair.append(column(a, left), column(b, right));
      box.append(heading, pair);
      panel.append(box);
    }
    return panel;
  }

  function showVersions() {
    const item = imported(ui("version-item").value);
    const history = item?.history || [];
    ui("version-controls").hidden = !item;
    ui("version-empty").hidden = !!item;
    ui("version-none").hidden = !!history.length;
    ui("version-actions").hidden = ui("version-hint").hidden = !history.length;
    ui("version-target").replaceChildren(...history.map(row => option(editionName(row), row.version)));
    ui("version-current").replaceChildren();
    if (item) ui("version-current").append(node("strong", "当前版本 " + editionName(item)),
      node("span", history.length + " 个历史版本", "badge"), node("span", item.board, "meta"));
    showVersionDiff();
  }

  function showVersionDiff() {
    ui("version-action").value = "activate";
    const item = imported(ui("version-item").value);
    const row = edition(item, ui("version-target").value);
    const diff = ui("version-diff");
    diff.replaceChildren();
    if (row) diff.append(compareFiles(item.files, row.files, "当前版 " + editionName(item), "历史版 " + editionName(row),
      item.summary, row.summary));
    showVersionHint();
  }

  function showVersionHint() {
    const removing = ui("version-action").value === "deleteVersion";
    const hint = ui("version-hint");
    hint.classList.toggle("warning", removing);
    hint.textContent = removing
      ? "将删除所选历史版本在本机 Wiki 中的双语指南和下载记录。当前版本、其他历史版本及 COS 文件保留。"
      : "切换会一起更新双语指南、固件和附件。原当前版转入历史，仍可再次切换。";
    message();
    controls();
  }

  function filterAssignments() {
    const query = ui("assignment-search").value.trim().toLowerCase();
    const list = ui("assignments");
    let count = 0;
    for (const row of list.children) {
      row.hidden = !row.dataset.search.includes(query);
      if (!row.hidden) count++;
    }
    ui("assignment-count").textContent = query && !count ? "没有匹配的 Demo" :
      (query ? count + " / " : "") + list.children.length + " 个 Demo";
    list.scrollTop = 0;
  }

  function showAssignments() {
    const {functions, assignments} = categories;
    const choices = [["未分类", ""]];
    for (const group of functions) {
      const name = group.title.zh || "新分类";
      choices.push([name, group.id]);
      for (const child of group.children) choices.push([name + " / " + (child.title.zh || "新分类"), child.id]);
    }
    ui("assignments").replaceChildren(...state.categoryDemos.map(demo => {
      const row = node("label");
      const title = node("span", demo.title);
      title.append(node("span", [demo.id, ...demo.families].join(" · "), "meta"));
      row.dataset.search = [demo.title, demo.id, ...demo.families].join(" ").toLowerCase();
      const select = node("select");
      select.dataset.demo = demo.id;
      select.append(...choices.map(([text, id]) => option(text, id)));
      select.value = assignments[demo.id] || "";
      select.onchange = () => {
        if (select.value) assignments[demo.id] = select.value;
        else delete assignments[demo.id];
        message();
      };
      row.append(title, select);
      return row;
    }));
    filterAssignments();
  }

  function showCategories(focus) {
    const {functions, assignments, series} = categories;
    let focusInput;
    function add(list) {
      const item = {id: "category-" + crypto.randomUUID(), title: {zh: "", en: ""}};
      if (list === functions) item.children = [];
      if (list === series) item.families = [];
      list.push(item);
      showCategories(item);
    }
    function row(item, list) {
      const group = node("div", "", "demo-category");
      const kind = item.children ? "一级分类" : item.families ? "开发板系列" : "二级分类";
      function field(name, value, update) {
        const input = node("input");
        input.value = value;
        input.required = true;
        input.placeholder = name;
        input.setAttribute("aria-label", kind + " · " + name);
        input.oninput = () => { update(input.value.trim()); message(); };
        group.append(input);
        return input;
      }
      const chinese = field("中文名称", item.title.zh, value => { item.title.zh = value; });
      if (item === focus) focusInput = chinese;
      chinese.onchange = showAssignments;
      field("英文名称", item.title.en, value => { item.title.en = value; });
      if (item.families) {
        field("系列代码", item.families.join(", "), value => {
          item.families = value.toUpperCase().split(/[,，\s]+/).filter(Boolean);
        });
      }
      const actions = node("div", "", "row");
      if (item.children) actions.append(button("添加二级分类", () => add(item.children), "small"));
      actions.append(button("删除", () => {
        if (item.children?.length || Object.values(assignments).includes(item.id)) {
          return message("请先移走该分类中的 Demo，并移除下级分类。", "error");
        }
        if (item.families?.length && !confirm("删除这个分组后，" + item.families.join("、") + " 将归入「其他系列」。继续删除？")) return;
        list.splice(list.indexOf(item), 1);
        showCategories();
      }, "small"));
      group.append(actions);
      return group;
    }
    message();
    showAssignments();
    ui("functions").replaceChildren(...functions.map(item => {
      const block = node("div", "", "board");
      block.append(row(item, functions), ...item.children.map(child => row(child, item.children)));
      return block;
    }));
    ui("series").replaceChildren(...series.map(item => row(item, series)));
    ui("add-function").onclick = () => add(functions);
    ui("add-series").onclick = () => add(series);
    focusInput?.focus();
  }

  async function refresh(preferred = "settings", saved = {}) {
    const previous = new Set(state?.items.map(d => d.id));
    state = await api("demos");
    ui("choice").replaceChildren(...state.categoryDemos.map(demo =>
      option((state.settings?.[demo.id]?.visible === false ? "已隐藏 · " : "") + demo.title + " · " + demo.id, demo.id)));
    if (saved.kind === "release") selection = {id: saved.id, variant: saved.variant, original: saved.version};
    else if (saved.id && saved.id !== selection?.id) selection = {id: saved.id};
    if (!state.categoryDemos.some(d => d.id === selection?.id)) selection = {id: ui("choice").value};
    categories = structuredClone(state.categories);
    const error = ui("category-error");
    error.textContent = state.categoryError || "无法读取分类配置，请重启 Wiki 管理服务后重试。";
    for (const child of ui("categories").children) child.hidden = child === error ? !!categories : !categories;
    if (categories) showCategories();
    const entries = state.items;
    const target = entries.find(d => d.id === saved.id) || entries.find(d => !previous.has(d.id));
    for (const key of ["item", "version-item"]) {
      ui(key).replaceChildren(...entries.map(item => option([item.title, item.board].join(" · "), item.id)));
      if (target) ui(key).value = target.id;
    }
    if (target && ["import", "activate", "deleteVersion"].includes(saved.kind)) selection = {id: target.id};
    ui("resources").hidden = !entries.length;
    ui("empty").hidden = !!entries.length;
    ui("history").replaceChildren(...state.history.map(item =>
      option(item.key + " · " + item.title, item.key)));
    ui("history").parentElement.hidden = !state.history.length;
    ui("no-backup").hidden = !!state.history.length;
    ui("archive").value = "";
    resetPolicy();
    showResources(saved.kind === "urls" ? saved.version : undefined);
    showVersions();
    edit(preferred);
  }

  async function operation() {
    if (isEditor(active)) return readEditor();
    if (active === "undo") return {kind: "undo", key: ui("history").value};
    if (active === "categories") {
      const current = await api("demos");
      if (JSON.stringify(current.categories) !== JSON.stringify(state.categories) ||
          JSON.stringify(current.categoryDemos) !== JSON.stringify(state.categoryDemos)) {
        throw Error("分类或 Demo 列表已在其他窗口更新，请刷新页面后核对。");
      }
      return {kind: "categories", categories};
    }
    if (active === "versions") {
      const id = ui("version-item").value, version = ui("version-target").value;
      const before = imported(id);
      const current = (await api("demos")).items.find(item => item.id === id);
      if (!before?.history?.some(entry => entry.version === version) ||
          JSON.stringify(current) !== JSON.stringify(before)) {
        throw Error("版本列表已有变化，请刷新后再选择历史版本。");
      }
      return {kind: ui("version-action").value, id, version};
    }
    if (active === "urls") {
      const urls = Object.create(null);
      for (const input of ui("files").querySelectorAll("input")) {
        const url = input.value.trim();
        if (url) {
          let valid = false;
          try { valid = /^https:\/\//i.test(url) && Boolean(new URL(url).hostname); } catch {}
          if (!valid) {
            input.setCustomValidity("请填写完整的 HTTPS 下载链接，或留空。");
            throw Error(input.getAttribute("aria-label") + " 需使用 HTTPS。");
          }
        }
        urls[input.dataset.fileId] = url;
      }
      const {id, version} = resourceSelection;
      const before = imported(id);
      const current = (await api("demos")).items.find(item => item.id === id);
      if (!current || current.version !== before?.version ||
          JSON.stringify(edition(current, version)) !== JSON.stringify(edition(before, version))) {
        throw Error("该 Demo 的资源已在其他窗口更新。请先复制本次输入，刷新页面后核对。");
      }
      return {kind: "urls", id, version, urls};
    }
    const file = ui("archive").files[0];
    if (!file || !/\.demo\.zip$/i.test(file.name) || !file.size || file.size > 1048576) {
      throw Error("请选择 1 MiB 以内的 .demo.zip 管理包。固件包需单独上传到 COS。");
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    let raw = "";
    for (let i = 0; i < bytes.length; i += 8192) {
      raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    return {kind: "import", policy: ui("policy").value, archive: btoa(raw),
      packageModifiedAt: file.lastModified ? new Date(file.lastModified).toISOString() : ""};
  }

  function versionSummary(panel, op, result) {
    const {id, current, incoming, removed, retained, beforeFiles, confirm} = result.upgrade;
    const deleting = op.kind === "deleteVersion";
    const box = node("div", "", "board demo-version-summary");
    const action = !current ? "首次导入" : deleting ? "删除历史版本" : current === incoming ? "同版本核对" :
      op.kind === "activate" ? "切换当前版本" : removed.length ? "完全替换" : "保留旧版并升级";
    const header = node("div", "", "row");
    header.append(node("span", action, "badge"), node("strong", id));
    const from = current ? editionName({version: current, ...result.upgrade.currentMeta}) : "无";
    const to = editionName({version: incoming, ...result.upgrade.incomingMeta});
    box.append(header, node("p", "当前版本　" + from + "　→　保存后　" + to));
    if (retained.length) box.append(node("p", "保留的历史版本　" + retained.join("、")));
    if (removed.length) box.append(node("p", "将删除 " + removed.length + " 个版本　" + removed.join("、"), "demo-removal"));
    panel.append(box);
    if (result.files.some(file => !file.url) && !deleting) {
      box.append(node("p", "请到「资源链接」按版本补齐地址，核对校验值后再发布。"));
    }
    if (current === incoming && !deleting && op.policy === "replace" && retained.length) {
      box.append(node("p", "同版本重复导入会保留历史。如需移除某一版，请到「版本管理」。"));
    }
    if (current) panel.append(compareFiles(beforeFiles, result.files,
      deleting ? "待删除 " + op.version : "当前版 " + current,
      deleting ? "保留当前版 " + incoming : "保存后 " + incoming,
      result.upgrade.beforeSummary, result.upgrade.afterSummary));
    else panel.append(listFiles(result.files, false));
    if (removed.length) {
      const label = node("label", "确认从本机 Wiki 移除上列版本，请输入版本号 " + confirm, "demo-confirm");
      const entry = node("input");
      entry.id = "demo-confirm";
      entry.type = "text";
      entry.autocomplete = "off";
      entry.spellcheck = false;
      entry.required = true;
      entry.dataset.version = confirm;
      entry.placeholder = "完全匹配后才可保存";
      entry.oninput = controls;
      label.append(entry);
      panel.append(label);
    }
  }

  function review(op, result) {
    if (["import", "activate", "deleteVersion"].includes(op.kind) && !result.upgrade) {
      throw Error("当前服务不支持版本管理。请重启 Wiki 管理工作台并刷新页面。");
    }
    const panel = ui("preview");
    panel.replaceChildren(node("h3", result.title + " · " + result.changes.length + " 个文件有变化"));
    for (const warning of result.warnings || []) panel.append(node("p", warning, "warning"));
    if (result.upgrade) versionSummary(panel, op, result);
    else if (result.files?.length) panel.append(listFiles(result.files, false));
    if (!result.changes.length) {
      panel.append(node("p", op.kind === "import" ? "当前内容已一致。可返回「资源链接」核对待上传文件。" :
        "当前内容已一致，无需保存。"));
    }
    for (const change of result.changes) {
      const details = node("details", "", "change");
      const diff = node("pre");
      const lines = Array.isArray(change.diff) ? change.diff : change.diff.split("\n");
      for (const line of lines) diff.append(node("span", line,
        ({"+": "added", "-": "removed", "@": "line"})[line[0]]));
      details.append(node("summary", change.path), diff);
      details.open = result.changes.length === 1;
      panel.append(details);
    }
    plan = {operation: op, fingerprint: result.changes.length ? result.fingerprint : null};
    if (result.upgrade) plan.operation.id = result.upgrade.id;
    ui("input").hidden = true;
    panel.hidden = false;
    window.scrollTo(0, 0);
    message(plan.fingerprint ? "请核对修改。保存仅写入本机 Wiki。" : "没有待保存的修改。");
  }

  async function run(status, action) {
    if (busy) return;
    busy = true;
    controls();
    message(status);
    try { await action(); }
    catch (err) { message(err.message, "error"); }
    finally { busy = false; controls(); }
  }

  function openManager() {
    state = selection = undefined;
    ui("choice").replaceChildren();
    ui("assignment-search").value = "";
    ui("files").replaceChildren();
    ui("item").replaceChildren();
    ui("history").replaceChildren();
    edit("settings");
    run("正在读取 Demo 资源…", async () => {
      if (!data?.token) await initialIndex;
      if (!data?.token) throw Error("管理页尚未就绪，请重新扫描后再试。");
      await refresh();
    });
  }
  ui("choice").onchange = () => choose({id: ui("choice").value});
  ui("variant").onchange = () => choose({id: selection.id, variant: ui("variant").value});
  ui("original").onchange = () => choose({...selection, original: ui("original").value});
  ui("view").onclick = () => {
    const query = new URLSearchParams({demo: selection.id});
    if (active === "release" && selection.original) {
      query.set("firmware", selection.variant);
      query.set("version", selection.original);
      const current = data.firmware[selection.id][selection.variant].find(r => r.version === selection.original);
      query.set("board", Object.keys(current.files)[0]);
    }
    preview("/demo/index.html?" + query);
  };
  ui("archive").onchange = () => { resetPolicy(); message(); controls(); };
  ui("policy").onchange = showPolicy;
  ui("item").onchange = () => changeResource();
  ui("resource-version").onchange = () => changeResource(ui("resource-version").value);
  ui("version-item").onchange = showVersions;
  ui("version-target").onchange = showVersionDiff;
  ui("version-action").onchange = showVersionHint;
  ui("history").onchange = () => message();
  ui("assignment-search").oninput = filterAssignments;
  ui("assignment-search").onkeydown = event => {
    if (event.key === "Enter" && !event.isComposing) event.preventDefault();
  };
  ui("categories").addEventListener("invalid", event => {
    event.target.closest("details").open = true;
  }, true);
  tabs.forEach(tab => { tab.onclick = () => {
    if (tab.dataset.pane !== active && canLeave()) {
      resetPane();
      edit(tab.dataset.pane);
    }
  }; });
  ui("back").onclick = () => {
    if (plan) return edit(active, true);
    if (canLeave()) { resetPane(); edit(active); }
  };
  deskSync.register("demos", {open:openManager, dirty, canLeave, busy:()=>busy, close() {
    plan = null;
    ui("archive").value = "";
    ui("preview").replaceChildren();
  }});
  ui("form").onsubmit = event => {
    event.preventDefault();
    if (submit.disabled) return;
    run(plan ? "正在备份并写入…" : "正在校验并生成预览…", async () => {
      if (!plan) {
        const op = await operation();
        review(op, await api("demo-preview", {operation: op}));
        return;
      }
      const op = plan.operation;
      if (ui("confirm")) op.confirm = ui("confirm").value;
      const result = await api("demo-save", plan);
      plan = null;
      const msg = (op.kind === "undo" ? "已恢复" : "已保存") + "。备份编号 " + result.backup;
      await load(msg);
      try {
        const next = op.kind === "undo" ? "settings" : op.kind === "import" ? "urls" :
          ["activate", "deleteVersion"].includes(op.kind) ? "versions" : op.kind;
        await refresh(next, op);
        message(msg, "done");
      } catch (err) {
        state = null;
        edit("import");
        message(msg + "。刷新列表失败，请重新加载页面。" + err.message, "error");
      }
    });
  };
})();
