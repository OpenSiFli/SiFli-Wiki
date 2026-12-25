"use strict";
(() => {
  const ui = id => document.getElementById("demo-" + id);
  const submit = ui("submit");
  const tabs = ui("manager").querySelectorAll("[data-pane]");
  const panes = [...tabs].map(tab => tab.dataset.pane);
  const isEditor = pane => pane === "settings" || pane === "release";
  let state, active, plan, categories, busy = false;
  let selection, initial, targets;

  function message(text = "", status = "") {
    ui("message").textContent = text;
    ui("message").dataset.status = status;
  }

  function controls() {
    ui("input").inert = busy;
    ui("back").disabled = busy;
    ui("back").textContent = plan ? "返回修改" : "重置修改";
    ui("back").hidden = !plan && active === "undo";
    const available = state && (isEditor(active) ? initial : active === "import" ? ui("archive").files.length :
      active === "urls" ? ui("item").value : active === "categories" ? categories : ui("history").value);
    submit.disabled = busy || !available || !!(plan && !plan.fingerprint);
    submit.textContent = plan ? (active === "undo" ? "确认恢复" : "备份并保存") :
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

  function showRelease(id, variants, preferred) {
    const item = state.items.find(d => d.id === id);
    const keys = Object.keys(variants);
    const variant = keys.includes(preferred.variant) ? preferred.variant : keys[0];
    ui("variant").replaceChildren(...keys.map(key => {
      const file = item?.files.find(f => f.kind === "firmware" && f.id === key);
      return option(file?.title.zh || title(key), key);
    }));
    ui("variant").value = variant;
    const records = variants[variant];
    const current = preferred.original === "" ? null :
      records.find(r => r.version === preferred.original) || records[0];
    const original = current?.version || "";
    selection = {id, variant, original};
    ui("original").replaceChildren(...records.map(r => option(r.version, r.version)), option("＋ 新增版本", ""));
    ui("original").value = original;
    const bound = item?.version === original;
    ui("bound").hidden = !bound;
    ui("version").value = original;
    ui("version").readOnly = bound;
    ui("first").checked = ui("first").disabled = current === records[0];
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
    return {kind: active, id, variant, original, version: value("version"), first: ui("first").checked,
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
    if (active === "import") ui("archive").value = "";
    if (active === "urls") showResources();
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
      } else if (f.url) box.append(node("p", f.url));
      list.append(box);
    }
    refresh();
    return list;
  }

  function showResources() {
    const item = state.items.find(d => d.id === ui("item").value);
    ui("files").replaceChildren();
    if (item) ui("files").append(listFiles(item.files, true));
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
    ui("item").replaceChildren(...entries.map(item => option(
      [item.title, item.board, item.version].join(" · "), item.id)));
    const target = entries.find(d => d.id === saved.id) || entries.find(d => !previous.has(d.id));
    if (target) ui("item").value = target.id;
    if (target && saved.kind === "import") selection = {id: target.id};
    ui("resources").hidden = !entries.length;
    ui("empty").hidden = !!entries.length;
    ui("history").replaceChildren(...state.history.map(item =>
      option(item.key + " · " + item.title, item.key)));
    ui("history").parentElement.hidden = !state.history.length;
    ui("no-backup").hidden = !!state.history.length;
    ui("archive").value = "";
    showResources();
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
      const id = ui("item").value;
      const before = state.items.find(item => item.id === id);
      const current = (await api("demos")).items.find(item => item.id === id);
      if (!current || !before || JSON.stringify(current.files) !== JSON.stringify(before.files)) {
        throw Error("该 Demo 的资源已在其他窗口更新。请先复制本次输入，刷新页面后核对。");
      }
      return {kind: "urls", id, urls};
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
    return {kind: "import", archive: btoa(raw)};
  }

  function review(op, result) {
    const panel = ui("preview");
    panel.replaceChildren(node("h3", result.title + " · " + result.changes.length + " 个文件有变化"));
    for (const warning of result.warnings || []) panel.append(node("p", warning, "warning"));
    if (result.files?.length) panel.append(listFiles(result.files, false));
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
  ui("archive").onchange = () => { message(); controls(); };
  ui("item").onchange = showResources;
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
      const result = await api("demo-save", plan);
      plan = null;
      const msg = (op.kind === "undo" ? "已恢复" : "已保存") + "。备份编号 " + result.backup;
      await load(msg);
      try {
        await refresh(op.kind === "undo" ? "settings" : op.kind === "import" ? "urls" : op.kind, op);
        message(msg, "done");
      } catch (err) {
        state = null;
        edit("import");
        message(msg + "。刷新列表失败，请重新加载页面。" + err.message, "error");
      }
    });
  };
})();
