"use strict";
(() => {
  const ui = id => document.getElementById("chip-" + id);
  const dialog = ui("manager"), editor = ui("editor"), submit = ui("submit");
  const series = ui("series"), query = ui("query");
  const titles = {add:"新增料号", edit:"编辑料号", delete:"删除料号", restore:"恢复备份",
    addSeries:"新增芯片系列", deleteSeries:"删除芯片系列"};
  const extensions = window.chipSettingsExtensions || [];
  for (const {key,label} of extensions) {
    const tab = button(label);
    tab.dataset.view = key;
    ui("nav").append(tab);
  }
  let settings, returnSeries;
  let state, action, readOperation, plan, busy = false, listTop = 0, dirty = false;

  function message(text = "", status = "") {
    ui("message").textContent = text;
    ui("message").dataset.status = status;
  }

  function controls() {
    ui("body").inert = busy;
    ui("close").disabled = ui("back").disabled = busy;
    ui("add").disabled = !state;
    ui("restore").disabled = !state;
    ui("nav").hidden = !!plan || !!action && !settings;
    for (const tab of ui("nav").children) {
      tab.disabled = busy || !state;
      tab.setAttribute("aria-pressed", String(tab.dataset.view === (settings?.view ?? "parts")));
    }
    ui("back").textContent = plan ? "返回修改" : returnSeries ? "返回系列参数" : action ? "返回列表" : "关闭";
    submit.hidden = !action;
    submit.disabled = busy || !readOperation || !!plan && !plan.fingerprint || !!settings && !dirty;
    const deleting = action === "delete" || action === "deleteSeries";
    submit.textContent = plan ? (action === "restore" ? "确认恢复" : deleting ? "备份并删除" : "备份并保存") :
      action === "restore" ? "预览恢复" : deleting ? "预览删除" : "预览修改";
    submit.classList.toggle("chip-danger", deleting);
    ui("title").textContent = plan ? "核对变更" : titles[action] || "芯片选型管理";
    ui("list").hidden = !!action;
    editor.hidden = !action || !!plan;
    ui("preview").hidden = !plan;
  }

  async function run(status, task) {
    if (busy) return;
    busy = true;
    controls();
    message(status);
    try { await task(); }
    catch (err) { message(err.message, "error"); }
    finally { busy = false; controls(); }
  }

  function reset() {
    action = readOperation = plan = settings = returnSeries = null;
    dirty = false;
    editor.replaceChildren();
    ui("preview").replaceChildren();
    message();
    controls();
    dialog.scrollTop = listTop;
  }

  function renderList() {
    const results = ui("results");
    results.replaceChildren();
    const keyword = query.value.trim().toLowerCase();
    let count = 0, total = 0;
    for (const product of state?.products || []) {
      total += product.orderingParts.length;
      if (series.value && product.id !== series.value) continue;
      for (const part of product.orderingParts) {
        const {number, gpio, gpo, norFlashMbit, psramMbit} = part;
        if (ui("scope").value && ui("scope").value !== (part.wiki ? "wiki" : "ds")) continue;
        if (![number, product.name, part.package].join(" ").toLowerCase().includes(keyword)) continue;
        count++;
        const row = node("div", "", "chip-row");
        row.dataset.number = number;
        const id = node("div"), pkg = node("div"), memory = node("div"), actions = node("div", "", "row");
        id.append(node("strong", number), node("p", product.name + " · " + (part.wiki ? "仅工作台" : "公开"), part.wiki ? "chip-private" : ""));
        pkg.append(node("span", part.package), node("p", gpio + " GPIO" + (gpo ? " + " + gpo + " GPO" : "")));
        memory.append(node("span", "NOR " + norFlashMbit / 8 + " MB"), node("p", "PSRAM " + psramMbit / 8 + " MB"));
        actions.append(button("编辑", () => edit("edit", product, part), "small edit"),
          button("复制", () => edit("add", product, part), "small"),
          button("删除", () => edit("delete", product, part), "small chip-remove"));
        row.append(id, pkg, memory, actions);
        results.append(row);
      }
    }
    ui("count").textContent = state ? "显示 " + count + " / " + total + " 个料号" : "";
    if (!count && state) results.append(node("p", "没有匹配的料号。请切换系列或清空搜索。", "empty"));
  }

  async function refresh() {
    const selected = series.value;
    state = await api("chips");
    series.replaceChildren(option("全部系列", ""), ...state.products.map(p => option(p.name, p.id)));
    if (state.products.some(p => p.id === selected)) series.value = selected;
    renderList();
    message("保存前可预览差异。修改仅写入本机 Wiki。");
  }

  function field(parent, key, label, value, options = {}) {
    const wrap = node("label", label);
    const input = node(options.items ? "select" : "input");
    input.id = "chip-" + key;
    input.name = key;
    if (options.items) {
      for (const [v, caption] of options.items) input.append(option(caption, v));
    } else {
      input.type = options.numeric ? "number" : "text";
      if (options.numeric) {
        input.step = options.decimal ? "any" : "1";
        input.min = "0";
      }
      input.placeholder = options.hint || "";
      if (options.pattern) input.pattern = options.pattern;
    }
    input.value = value ?? "";
    input.required = !options.optional;
    if (options.note) wrap.title = options.note;
    wrap.append(input);
    parent.append(wrap);
    return input;
  }

  function slotFields(box, product, part) {
    const group = node("div", "", "board");
    const total = node("strong");
    total.setAttribute("aria-live", "polite");
    group.append(node("h3", "合封存储"), node("p", "按槽位填写容量，单位 MB（1 MB = 8 Mbit）。"));
    const slots = (part?.slots || product.orderingParts[0].slots).map((slot, i) => {
      const row = node("div", "", "chip-slot");
      const items = [["", "未合封"], ["NOR", "NOR Flash"]];
      if (!["MPI5", "QSPI1-L"].includes(slot.name)) {
        for (const t of ["OPI-P","QPI-P","HPI-P"]) items.push([t, t + " · PSRAM"]);
      }
      const type = field(row, "slot-type-" + i, slot.name, part ? slot.type : "", {items, optional:true});
      const mb = field(row, "slot-mb-" + i, "容量 (MB)", part && slot.mb || "", {numeric:true, decimal:true});
      mb.setAttribute("aria-label", slot.name + " 容量 (MB)");
      mb.min = mb.step = "0.125";
      const update = () => {
        mb.disabled = !type.value;
        if (mb.disabled) mb.value = "";
      };
      type.onchange = () => { update(); calculate(); };
      mb.oninput = () => calculate();
      update();
      group.append(row);
      return () => ({name:slot.name, type:type.value, mb:type.value ? Number(mb.value) : 0});
    });
    function calculate() {
      const values = slots.map(read => read());
      let nor = 0, psram = 0;
      for (const slot of values) {
        if (slot.type === "NOR") nor += slot.mb;
        else psram += slot.mb;
      }
      total.textContent = "合计　NOR " + nor + " MB　·　PSRAM " + psram + " MB";
      return values;
    }
    calculate();
    group.append(total);
    box.append(group);
    return calculate;
  }

  function partFields(box, product, part, newSeries) {
    box.replaceChildren();
    const basic = node("div", "", "chip-grid");
    const requiredNumber = {numeric:true}, decimal = {numeric:true,decimal:true};
    const number = field(basic, "number", "完整料号", action === "edit" ? part.number : "", {hint:"SF32LB…"});
    const source = field(basic, "source", "展示范围", newSeries ? "" : action === "add" || part.wiki ? "wiki" : "ds",
      {items:[newSeries ? ["","请确认已核对订购表"] : ["wiki","仅工作台"], ["ds","公开 · 规格书订购表"]]});
    const pkg = field(basic, "package", "封装", part?.package, {hint:"例如 QFN68"});
    const size = field(basic, "dimensions", "长 × 宽 × 厚 (mm)", part?.packageDimensionsMM, {hint:"7×7×0.9"});
    const pitch = field(basic, "pitch", "引脚间距 (mm)", part?.packagePitchMM, decimal);
    const gpio = field(basic, "gpio", "GPIO 总数", part?.gpio, requiredNumber);
    const gpo = field(basic, "gpo", "GPO 仅输出", part?.gpo ?? 0, {numeric:true, optional:true, hint:"0"});
    let hp, lp, io;
    if (newSeries || ["55","56"].includes(product.id)) {
      hp = field(basic, "hcpuGpio", "HCPU GPIO", part?.hcpuGpio, requiredNumber);
      lp = node("p");
      const compute = () => {
        hp.max = gpio.value;
        lp.textContent = "LCPU GPIO　" + (gpio.value && hp.value ? Number(gpio.value) - Number(hp.value) : "—");
      };
      gpio.oninput = hp.oninput = compute;
      compute();
      basic.append(lp);
    }
    const min = field(basic, "vmin", "最低供电 (V)", part?.voltage?.[0], decimal);
    const max = field(basic, "vmax", "最高供电 (V)", part?.voltage?.[1], decimal);
    min.oninput = () => { max.min = min.value; };
    min.oninput();
    if (newSeries || ["52","52X"].includes(product.id)) {
      io = field(basic, "ioVoltage", "I/O 电压 (V)", part?.ioVoltage || "",
        {items:[["","请选择"],["1.8 / 3.3","1.8 / 3.3"],["3.3","3.3"]]});
    }
    if (newSeries) {
      // Special fields depend on the target family, not the selected template.
      function syncFamily() {
        const id = seriesId(newSeries.value);
        lp.hidden = hp.parentElement.hidden = hp.disabled = !["55","56"].includes(id);
        io.parentElement.hidden = io.disabled = !["52","52X"].includes(id);
        number.placeholder = /^\d{2}X?$/.test(id) ? "SF32LB" + id.slice(0,2) + "…" : "SF32LB…";
      }
      newSeries.addEventListener("input", syncFamily);
      syncFamily();
    }
    const info = node("details", "", "change");
    info.append(node("summary", product.name + " 系列参数（只读）· 蓝牙 " + product.btVersion + " · USB " + product.usb));
    for (const [section, values] of Object.entries(product.specs || {})) {
      info.append(node("h3",section), node("p",Object.entries(values).map(([k,v]) => k + " " + v).join("　·　")));
    }
    box.append(info, node("p",newSeries ? "首个料号须已列入规格书订购表。请核对后选择公开。" :
      "只有已列入规格书订购表的料号才可公开。补充料号仅在工作台可见。", "before"), basic);
    const readSlots = slotFields(box, product, part);
    const overrides = node("div", "", "chip-grid");
    box.append(node("h3", "外设数量"), node("p", "留空继承系列值。手册未列出该料号的外设时，填 0 覆盖系列值。USB 数量和速率由系列决定。"), overrides);
    const counts = {};
    for (const {key,label,note} of state.peripherals) {
      if (["GPIO","USB","USBFS","USBHS"].includes(key)) continue;
      const current = part?.peripheralCounts?.[key], inherited = product.peripheralCounts[key];
      // Old explicit null overrides mean zero. Only an absent key inherits.
      counts[key] = field(overrides, "count-" + key, label, current === null ? 0 : current,
        {numeric:true, optional:true, hint:"继承 " + (inherited ?? 0), note});
    }
    box.append(node("h3","单料号说明（选填）"));
    const notes = {};
    for (const [key,label] of [["display","显示接口"], ["spiClock","SPI 时钟"], ["i2sNote","I²S 说明"]]) {
      notes[key] = field(box, key, label, part?.[key], {optional:true, hint:"留空沿用系列说明"});
    }
    return () => {
      const result = {...part, number:number.value.trim().toUpperCase(), package:pkg.value.trim(),
        packageDimensionsMM:size.value.trim().replace(/\s*[xX*×]\s*/g, "×"), packagePitchMM:Number(pitch.value),
        gpio:Number(gpio.value), gpo:Number(gpo.value),
        voltage:[Number(min.value), Number(max.value)], slots:readSlots()};
      if (hp && !hp.disabled) result.hcpuGpio = Number(hp.value);
      if (io && !io.disabled) result.ioVoltage = io.value;
      if (newSeries && source.value !== "ds") throw Error("请核对首个料号并选择公开。");
      if (source.value === "wiki") result.wiki = true;
      else delete result.wiki;
      for (const [key,input] of Object.entries(notes)) {
        if (input.value.trim()) result[key] = input.value.trim();
        else delete result[key];
      }
      const values = {};
      for (const [key,input] of Object.entries(counts)) {
        if (input.value !== "") values[key] = Number(input.value);
      }
      if (Object.keys(values).length) result.peripheralCounts = values;
      else delete result.peripheralCounts;
      return result;
    };
  }

  // An uppercase suffix is significant (e.g. 57x and 57X).
  const seriesId = value => value.trim().replace(/^SF32LB/i,"").replace(/x$/,"");

  function addSeries(template) {
    editor.append(node("p","模板为 " + template.name + "。将沿用核心、协议、存储接口、外设默认数量和扩展规格。请先核对这些参数。料号、标签、备注和开发资源需另行填写。","warning"));
    const basic = node("div","","chip-grid");
    const id = field(basic,"series-id","新系列编号或全称","",{hint:"例如 59、59X 或 SF32LB59x"});
    const label = field(basic,"series-label","系列定位","");
    const name = node("p","例如编号 59 对应 SF32LB59x，59X 对应 SF32LB59X。");
    id.oninput = () => {
      const key = seriesId(id.value);
      const valid = /^\d{2}X?$/.test(key);
      const error = !valid ? "请输入两位数字，可带 x 或 X 后缀。" :
        state.products.some(p => p.id === key) ? "该系列已存在，请更换编号。" : "";
      id.setCustomValidity(error);
      name.textContent = error || "新系列名称　SF32LB" + key + (key.endsWith("X") ? "" : "x");
    };
    editor.append(basic,name);
    const summary = field(editor,"series-summary","系列简介","");
    const docs = node("div","","chip-grid");
    const zh = field(docs,"series-zh","中文章节标识","",{hint:"中文链接 # 后的内容"});
    const en = field(docs,"series-en","英文章节标识","",{hint:"英文链接 # 后的内容"});
    const parts = node("div","","boards");
    editor.append(node("p","填写产品资料汇总页中对应的章节标识。新增系列只更新选型工具，中英文型号指南保持原样。"),
      docs,node("h3","首个公开料号"),parts);
    const read = partFields(parts, template, null, id);
    return () => ({
      action:"addSeries", revision:state.revision, template:template.id, series:seriesId(id.value),
      family:{label:label.value.trim(), summary:summary.value.trim(), docSection:{zh:zh.value.trim(),en:en.value.trim()}},
      part:{...read(), wiki:false},
    });
  }

  function deleteSeries(product) {
    editor.append(node("h3",product.name + " · " + product.orderingParts.length + " 个公开料号"),
      node("p",product.orderingParts.map(p => p.number).join("、"),"before"),
      node("p","将从选型工具移除整个系列及以上料号，并清理关联筛选和参数。中英文型号指南保持原样。确认后会先备份再删除。","warning"));
    const name = field(editor,"confirm-series","输入完整系列名以确认删除（区分 x 和 X）","",{hint:product.name});
    name.oninput = () => name.setCustomValidity(name.value.trim() === product.name ? "" : "请准确输入 " + product.name);
    return () => ({action:"deleteSeries", revision:state.revision, series:product.id, confirmName:name.value.trim()});
  }

  function showSeries(id) {
    configure("series");
    const select = ui("family-edit");
    if (select && state.products.some(p => p.id === id)) {
      select.value = id;
      select.dispatchEvent(new Event("change"));
    }
  }

  function edit(kind, product, part) {
    listTop = dialog.scrollTop;
    action = kind;
    message();
    editor.replaceChildren();
    const base = {revision:state.revision, action};
    if (kind === "restore") {
      if (!state.backups.length) {
        editor.append(node("p", "暂无备份。首次保存后可在这里恢复之前的版本。"));
      } else {
        const history = field(editor, "backup", "选择要恢复的备份", state.backups[0].id,
          {items:state.backups.map(b => [b.id, b.label])});
        editor.append(node("p", "只可恢复与当前文件版本匹配的备份。请在预览中核对受影响的料号和文件。", "warning"));
        readOperation = () => ({...base, backup:history.value});
      }
    } else if (kind === "delete") {
      editor.append(node("p", "将从 " + product.name + " 删除 " + part.number + "。请先核对预览，再确认删除。", "warning"));
      readOperation = () => ({...base, series:product.id, number:part.number});
    } else {
      const selector = field(editor, "product", "所属系列", product.id, {items:state.products.map(p => [p.id, p.name])});
      selector.disabled = !!part;
      if (part && kind === "add") editor.append(node("p", "已复制 " + part.number + " 的配置。请填写新料号并核对来源。"));
      const box = node("div", "", "boards");
      editor.append(box);
      const selectProduct = () => {
        if (dirty && !confirm("切换系列会重置表单，是否继续？")) {
          selector.value = product.id;
          return;
        }
        product = state.products.find(p => p.id === selector.value);
        const read = partFields(box, product, part);
        readOperation = () => {
          const op = {...base, series:product.id, part:read()};
          if (kind === "edit") op.number = part.number;
          return op;
        };
        dirty = false;
      };
      selector.onchange = selectProduct;
      selectProduct();
    }
    controls();
    dialog.scrollTop = 0;
    (ui("number") || ui("backup") || ui("back")).focus({preventScroll:true});
  }

  function review(operation, result) {
    const panel = ui("preview");
    panel.replaceChildren(node("h3", result.summary));
    const format = v => v == null ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v);
    const changed = result.changes.length && result.files.length;
    if (!changed) panel.append(node("p", "没有待保存的修改。"));
    else if (result.files.every(path => path.startsWith("AI-Doc/"))) {
      panel.append(node("p", "本次仅修改工作台数据，公开选型工具和中英文指南保持原样。", "before"));
    } else {
      panel.append(node("p", "本次会修改公开选型内容。请核对规格书订购表及下方文件。", "warning"));
    }
    for (const change of result.changes) {
      const row = node("div", "", "chip-diff");
      row.append(node("strong", change.field), node("span", "原值　" + format(change.before), "removed"),
        node("span", "新值　" + format(change.after), "added"));
      panel.append(row);
    }
    panel.append(node("h3", "涉及文件（" + result.files.length + "）"));
    for (const file of result.files) panel.append(node("code", file));
    plan = {operation, fingerprint:changed ? result.fingerprint : null};
    message(changed ? "请核对变更。确认后会先备份再写入本机 Wiki。" : "返回后可以继续修改。");
    controls();
    dialog.scrollTop = 0;
  }

  function discard() {
    return !dirty || confirm("放弃本次尚未保存的修改？");
  }

  function configure(view) {
    if (!settings) {
      listTop = dialog.scrollTop;
      settings = createChipSettings(editor, state, extensions, field, () => {
        if (!dirty) {
          dirty = true;
          message("修改将一起预览，确认保存前不会写入文件。");
          controls();
        }
      });
      action = "configure";
      readOperation = settings.read;
      message("可跨页签调整配置，再一起预览和保存。");
    }
    settings.show(view);
    controls();
    dialog.scrollTop = 0;
  }

  function openManager() {
    if (dialog.open) return;
    listTop = 0;
    state = null;
    reset();
    renderList();
    dialog.showModal();
    run("正在读取选型配置…", refresh);
  }

  ui("manage").onclick = () => {
    if (location.hash !== "#chips") history.replaceState(null, "", "#chips");
    openManager();
  };
  window.addEventListener("hashchange", () => { if (location.hash === "#chips") openManager(); });
  ui("refresh").onclick = () => run("正在刷新…", refresh);
  // During edits, keep the version the form was started with. Retry when back on the list.
  dialog.addEventListener("wiki-index-changed", event => {
    if (!dialog.open || action || plan || busy || !state) return;
    event.preventDefault();
    run("正在同步选型配置…", refresh);
  });
  ui("nav").onclick = event => {
    const tab = event.target.closest("button[data-view]");
    if (!tab || tab.getAttribute("aria-pressed") === "true") return;
    if (tab.dataset.view === "parts") {
      if (discard()) reset();
    } else configure(tab.dataset.view);
  };
  ui("scope").onchange = series.onchange = query.oninput = renderList;
  ui("add").onclick = () => edit("add", state.products.find(p => p.id === series.value) || state.products[0]);
  ui("restore").onclick = () => edit("restore");
  editor.addEventListener("click", event => {
    const trigger = event.target.closest("#chip-add-series,#chip-delete-series");
    if (!trigger || busy || plan || settings?.view !== "series") return;
    if (dirty) return message("请先预览并保存当前配置，或返回列表放弃修改，再增删系列。","error");
    const product = state.products.find(p => p.id === ui("family-edit").value);
    const deleting = trigger.id === "chip-delete-series";
    if (deleting && state.products.length === 1) return message("选型工具至少需要一个系列。","error");
    if (deleting && product.orderingParts.some(p => p.wiki))
      return message("该系列还有仅工作台可见的料号。请先在「料号」中核对和处理这些记录。","error");
    returnSeries = product.id;
    settings = null;
    action = deleting ? "deleteSeries" : "addSeries";
    editor.replaceChildren();
    readOperation = deleting ? deleteSeries(product) : addSeries(product);
    message();
    controls();
    dialog.scrollTop = 0;
    ui(deleting ? "confirm-series" : "series-id").focus({preventScroll:true});
  });
  editor.oninput = e => { if (!settings && e.target.id !== "chip-product") dirty = true; };
  ui("close").onclick = () => { if (discard()) dialog.close(); };
  dialog.oncancel = e => { if (busy || !discard()) e.preventDefault(); };
  dialog.onclose = () => {
    if (location.hash === "#chips") history.replaceState(null, "", location.pathname + location.search);
    reset();
  };
  ui("back").onclick = () => {
    if (plan) {
      plan = null;
      message();
      controls();
      dialog.scrollTop = 0;
    } else if (!action) dialog.close();
    else if (discard()) {
      const original = returnSeries;
      reset();
      if (original) showSeries(original);
    }
  };
  ui("form").onsubmit = event => {
    event.preventDefault();
    if (submit.disabled || !action) return;
    run(plan ? "正在备份并写入…" : "正在检查改动…", async () => {
      if (!data?.token) await load();
      if (!data?.token) throw Error("管理页尚未就绪，请重新扫描后再试。");
      if (!plan) {
        const operation = readOperation();
        review(operation, await api("chip-preview", {operation}));
        return;
      }
      const result = await api("chip-save", plan);
      const savedView = returnSeries ? "series" : settings?.view;
      const savedSeries = action === "addSeries" ? plan.operation.series : ui("family-edit")?.value;
      const msg = result.message + "　备份编号 " + result.backup;
      if (action === "add" || action === "edit") {
        query.value = plan.operation.part.number;
        series.value = plan.operation.series;
      } else query.value = series.value = "";
      ui("scope").value = "";
      state = null;
      listTop = 0;
      reset();
      renderList();
      try {
        await refresh();
        if (savedView === "series") showSeries(savedSeries);
        else if (savedView) configure(savedView);
        message(msg, "done");
      } catch (err) {
        message(msg + "。刷新失败，请点击刷新。" + err.message, "error");
      }
    });
  };
  if (location.hash === "#chips") openManager();
})();
