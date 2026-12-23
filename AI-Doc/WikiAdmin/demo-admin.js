"use strict";
(() => {
  const ui = id => document.getElementById("demo-" + id);
  const dialog = ui("manager");
  const submit = ui("submit");
  const tabs = dialog.querySelectorAll("[data-pane]");
  const panes = ["import", "urls", "categories", "undo"];
  let state, active, plan, categories, busy = false;

  function message(text = "", status = "") {
    ui("message").textContent = text;
    ui("message").dataset.status = status;
  }

  function controls() {
    ui("input").inert = busy;
    ui("close").disabled = ui("back").disabled = busy;
    ui("back").textContent = plan ? "返回修改" : "取消";
    const available = state && (active === "import" ? ui("archive").files.length :
      active === "urls" ? ui("item").value : active === "categories" ? categories : ui("history").value);
    submit.disabled = busy || !available || (plan && !plan.fingerprint);
    submit.textContent = plan ? (active === "undo" ? "确认恢复" : "备份并保存") :
      (active === "undo" ? "预览恢复" : "预览修改");
  }

  function edit(pane) {
    active = pane;
    plan = null;
    tabs.forEach(tab => tab.setAttribute("aria-pressed", tab.dataset.pane === pane));
    panes.forEach(id => {
      ui(id).hidden = id !== pane;
      ui(id).querySelectorAll("input, select").forEach(el => {
        el.disabled = id !== pane || (id === "categories" && !categories);
      });
    });
    ui("input").hidden = false;
    ui("preview").hidden = true;
    ui("preview").replaceChildren();
    dialog.scrollTop = 0;
    message();
    controls();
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
        input.value = f.url || "";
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

  async function refresh(preferred, selected) {
    const previous = new Set(state?.items.map(d => d.id));
    state = await api("demos");
    categories = structuredClone(state.categories);
    const error = ui("category-error");
    error.textContent = state.categoryError || "无法读取分类配置，请重启 Wiki 管理服务后重试。";
    for (const child of ui("categories").children) child.hidden = child === error ? !!categories : !categories;
    if (categories) showCategories();
    const entries = state.items;
    ui("item").replaceChildren(...entries.map(item => option(
      [item.title, item.board, item.version].join(" · "), item.id)));
    const target = entries.find(d => d.id === selected) || entries.find(d => !previous.has(d.id));
    if (target) ui("item").value = target.id;
    ui("resources").hidden = !entries.length;
    ui("empty").hidden = !!entries.length;
    ui("history").replaceChildren(...state.history.map(item =>
      option(item.key + " · " + item.title, item.key)));
    ui("history").parentElement.hidden = !state.history.length;
    ui("no-backup").hidden = !!state.history.length;
    ui("archive").value = "";
    showResources();
    edit(preferred || (entries.length ? "urls" : "import"));
  }

  async function operation() {
    if (active === "undo") return {kind: "undo", key: ui("history").value};
    if (active === "categories") {
      const current = await api("demos");
      if (JSON.stringify(current.categories) !== JSON.stringify(state.categories) ||
          JSON.stringify(current.categoryDemos) !== JSON.stringify(state.categoryDemos)) {
        throw Error("分类或 Demo 列表已在其他窗口更新，请关闭并重新打开管理窗口核对。");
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
        throw Error("该 Demo 的资源已在其他窗口更新。请先复制本次输入，关闭并重新打开管理窗口核对。");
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
      panel.append(node("p", op.kind === "categories" ? "分类没有变化，无需保存。" :
        "当前内容已一致，无需保存。可返回「资源链接」核对待上传文件。"));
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
    dialog.scrollTop = 0;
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

  ui("manage").onclick = () => {
    state = null;
    ui("assignment-search").value = "";
    ui("files").replaceChildren();
    ui("item").replaceChildren();
    ui("history").replaceChildren();
    edit("import");
    dialog.showModal();
    run("正在读取 Demo 资源…", async () => {
      if (!data?.token) await load();
      if (!data?.token) throw Error("管理页尚未就绪，请重新扫描后再试。");
      await refresh();
    });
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
  tabs.forEach(tab => { tab.onclick = () => edit(tab.dataset.pane); });
  ui("back").onclick = () => plan ? edit(active) : dialog.close();
  ui("close").onclick = () => dialog.close();
  dialog.oncancel = event => { if (busy) event.preventDefault(); };
  dialog.onclose = () => {
    plan = null;
    ui("archive").value = "";
    ui("preview").replaceChildren();
  };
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
        await refresh(op.kind === "undo" ? null : op.kind === "categories" ? "categories" : "urls", op.id);
        message(msg, "done");
      } catch (err) {
        state = null;
        edit("import");
        message(msg + "。刷新列表失败，请重新打开窗口。" + err.message, "error");
      }
    });
  };
})();
