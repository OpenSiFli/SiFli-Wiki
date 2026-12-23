"use strict";

// Keep one editable copy across the configuration tabs. The workbench sends it
// through the same preview, revision check and backup flow as a part edit.
function createChipSettings(host, state, extensions, field, touch) {
  const derived = ["GPIO","USBFS","USBHS"];
  const draft = {
    revision:state.revision, action:"configure",
    settings:structuredClone(state.settings),
    peripherals:structuredClone(state.peripherals),
    counts:Object.fromEntries(state.products.map(p => [p.id, Object.fromEntries(
      Object.entries(p.peripheralCounts).filter(([key]) => !derived.includes(key)))])),
  };
  const {groups,filters,facts} = draft.settings;
  const lists = {filters, peripherals:draft.peripherals, groups, facts};
  const pages = {
    filters:["筛选项","按名称或可选值搜索","内置筛选项和自动生成的可选值可以停用。自定义选项只匹配勾选的公开料号。"],
    peripherals:["外设","按名称、代号或分组搜索","分别设置外设在需求筛选、详情和对比导出中的显示范围。编辑外设可填写每个系列的默认数量。"],
    groups:["分组","按分组名称搜索","常用分组显示在筛选栏上方，其他分组收起到「更多外设数量」。删除分组前请先移走组内外设。"],
    facts:["接口说明","按名称搜索","维护详情中的「接口模式与速率」。内置说明取自芯片参数，新增说明可按系列填写。"],
  };
  const keyFor = prefix => prefix + crypto.randomUUID().replaceAll("-","").slice(0,10);
  const open = new Map(), queries = new Map(), added = new WeakSet(), defaults = new WeakMap();
  let view, seq = 0;
  const id = () => "cfg-" + (++seq);
  for (const ext of extensions) ext.init?.(state,draft);

  function check(parent, key, label, checked) {
    const wrap = node("label","","check");
    const input = node("input");
    input.type = "checkbox";
    input.id = "chip-" + key;
    input.name = key;
    input.checked = checked;
    wrap.append(input,label);
    parent.append(wrap);
    return input;
  }

  function textField(parent, object, key, title, opts = {}) {
    const input = field(parent,id(),title,object[key],opts);
    input.dataset.field = key;
    input.oninput = () => {
      object[key] = opts.numeric ? (input.value === "" ? null : Number(input.value)) : input.value.trim();
      touch();
    };
    return input;
  }

  function flag(parent, object, key, title, changed) {
    const input = check(parent,id(),title,object[key]);
    input.dataset.field = key;
    input.onchange = () => {
      object[key] = input.checked;
      touch();
      changed?.();
    };
    return input;
  }

  function grid(parent, cls = "chip-pair") {
    const box = node("div","",cls);
    parent.append(box);
    return box;
  }

  function labels(parent, item) {
    textField(parent,item,"label","中文名称");
    textField(parent,item,"en","英文名称",{optional:true,hint:"可选"});
  }

  function actions(parent, items, item, refresh, removable, movable = true) {
    const index = items.indexOf(item);
    if (movable) for (const step of [-1,1]) {
      let to = index + step;
      while (items[to]?.removed) to += step;
      const title = step < 0 ? "上移" : "下移";
      const move = button(step < 0 ? "↑" : "↓", () => {
        [items[index], items[to]] = [items[to], items[index]];
        touch();
        refresh(item);
      },"small chip-move");
      move.title = title;
      move.setAttribute("aria-label",title + (item.label || "此项"));
      move.disabled = !items[to] || (items === filters && !!items[to].builtin);
      parent.append(move);
    }
    if (!removable) return;
    if (item.builtin || item.auto) {
      parent.append(button("移除", () => {
        if (!confirm("从选型工具移除「"+item.label+"」？可在本页的已移除列表恢复。")) return;
        item.enabled=false;
        item.removed=true;
        if (open.get(view)===item) open.delete(view);
        touch();
        refresh();
      },"small chip-remove"));
      return;
    }
    parent.append(button("删除", () => {
      if (items === groups && draft.peripherals.some(p => p.group === item.key)) {
        alert("请先在「外设数量」中把该组的外设移到其他分组。");
        return;
      }
      const note = items === draft.peripherals ? "移除后将保留已录入的数量，可按原代号重新添加。" : "";
      if (!added.has(item) && !confirm("删除「" + item.label + "」？" + note + "确认保存后生效。")) return;
      items.splice(index,1);
      if (open.get(view) === item) open.delete(view);
      touch();
      refresh();
    },"small chip-remove"));
  }

  function removedItems(parent,items,refresh) {
    const removed=items.filter(x=>x.removed);
    if (!removed.length) return;
    const details=node("details","","board");
    details.append(node("summary","已移除 · "+removed.length+" 项"));
    for (const item of removed) {
      const row=grid(details,"row");
      row.append(node("span",item.label), button("恢复",()=>{
        delete item.removed;
        item.enabled=true;
        touch();
        refresh(item);
      },"small push"));
    }
    parent.append(details);
  }

  function chooseParts(parent, opt) {
    const picker = node("details","","chip-picker");
    const summary = node("summary");
    const header = node("div","","row");
    const search = node("input");
    search.type = "search";
    search.placeholder = "搜索系列或完整料号";
    search.setAttribute("aria-label",search.placeholder);
    const body = node("div","","chip-parts");
    const selected = new Set(opt.parts), rows = [];
    function sync() {
      opt.parts = [...selected];
      summary.textContent = "匹配料号 · 已选 " + selected.size + " 个";
      for (const {all,checks} of rows) {
        const n = checks.filter(x => x.checked).length;
        all.checked = n === checks.length;
        all.indeterminate = n > 0 && n < checks.length;
      }
    }
    for (const p of state.products) {
      const parts = p.orderingParts.filter(x => !x.wiki);
      if (!parts.length) continue;
      const row = grid(body,"chip-family");
      const all = check(row,id(),p.name,false);
      const choices = grid(row,"row");
      const checks = parts.map(({number}) => {
        const input = check(choices,id(),number,selected.has(number));
        input.value = number;
        input.onchange = () => {
          if (input.checked) selected.add(number); else selected.delete(number);
          sync();
          touch();
        };
        return input;
      });
      all.onchange = () => {
        for (const input of checks) {
          input.checked = all.checked;
          if (all.checked) selected.add(input.value); else selected.delete(input.value);
        }
        sync();
        touch();
      };
      rows.push({row,all,checks,name:p.name});
    }
    search.oninput = () => {
      const q = search.value.trim().toLowerCase();
      for (const {row,name,checks} of rows)
        row.hidden = !name.toLowerCase().includes(q) && !checks.some(x => x.value.toLowerCase().includes(q));
    };
    header.append(search,button("清空选择",() => {
      selected.clear();
      for (const {checks} of rows) for (const input of checks) input.checked = false;
      sync();
      touch();
    },"small"));
    sync();
    picker.open = added.has(opt);
    picker.append(summary,header,body);
    parent.append(picker);
  }

  function optionsEditor(box, item, refresh) {
    const items = item.options, unit = item.key === "memoryUnit";
    const rule = {
      coremark:["最低跑分","1200"], voltage:["稳压电压 (V)","2.5"],
      display:["显示接口关键词","DSPI"], package:["封装关键词","QFN68"],
    }[item.key];
    const tools = grid(box,"row");
    tools.append(node("h3","可选值"));
    const list = grid(box,"boards");
    function draw(target) {
      list.replaceChildren();
      for (const opt of items) {
        if (opt.removed) continue;
        const row = grid(list,"chip-opt");
        const fixed = opt.builtin || opt.auto;
        const fields = grid(row,"chip-option-fields");
        if (opt.parts) fields.append(node("p","按料号匹配","badge"));
        else if (fixed) fields.append(node("p",opt.value + (opt.auto ? " · 自动" : ""),"meta"));
        else textField(fields,opt,"value",rule[0],{hint:rule[1]});
        labels(fields,opt);
        const operations = grid(fields,"row chip-actions");
        if (!unit) flag(operations,opt,"enabled","启用",refresh);
        actions(operations,items,opt,draw,!unit);
        if (opt.parts) chooseParts(row,opt);
        if (target === opt) reveal(row);
      }
      if (!items.some(x=>!x.removed)) list.append(node("p","请添加可选值，或恢复已移除的可选值。"));
      removedItems(list,items,draw);
      refresh();
    }
    function add(manual) {
      const opt = {value:manual ? keyFor("x_") : "",label:"",en:"",enabled:true};
      if (manual) opt.parts = [];
      added.add(opt);
      items.push(opt);
      touch();
      draw(opt);
    }
    if (!unit) {
      if (rule) tools.append(button("新增" + rule[0],() => add(false),"small edit"));
      tools.append(button("新增可选值",() => add(true),"small edit"));
    }
    draw();
  }

  function peripheralEditor(box, item) {
    const row = grid(box,"chip-grid");
    const key = textField(row,item,"key","外设代号",{hint:"例如 UART",pattern:"[A-Z][A-Z0-9_]{1,23}"});
    key.maxLength = 24;
    key.disabled = !added.has(item);
    labels(row,item);
    textField(row,item,"group","所属分组",{items:groups.map(g => [g.key,g.label])});
    const notes = grid(box);
    textField(notes,item,"note","中文说明",{optional:true});
    textField(notes,item,"noteEn","英文说明",{optional:true});
    const counts = grid(box,"boards");
    function renderCounts() {
      counts.replaceChildren();
      if (derived.includes(item.key)) {
        counts.append(node("p",item.key === "GPIO" ? "数量由各料号的 GPIO 总数决定。" : "根据系列的 USB 总数及最高速率自动计算。"));
        return;
      }
      counts.append(node("h3","系列默认数量"), node("p","手册未列出的外设按 0 计，留空也按 0 保存。单个料号的独立设置优先。"));
      const cells = grid(counts,"chip-grid");
      if (defaults.get(item)?.key !== item.key)
        defaults.set(item,{key:item.key, values:Object.fromEntries(state.products.map(p => [p.id, draft.counts[p.id][item.key] ?? 0]))});
      for (const p of state.products) {
        const input = textField(cells,defaults.get(item).values,p.id,p.name,{numeric:true,optional:true,hint:"0"});
        input.max = 1024;
      }
    }
    if (!key.disabled) {
      key.oninput = () => {
        key.value = key.value.toUpperCase();
        item.key = key.value;
        touch();
      };
      key.onchange = renderCounts;
    }
    renderCounts();
  }

  function expand(box, item, refresh) {
    if (view === "peripherals") return peripheralEditor(box,item);
    labels(grid(box),item);
    if (view === "filters" && item.options) optionsEditor(box,item,refresh);
    if (view === "facts") {
      box.append(node("h3","各系列接口说明"),node("p",item.builtin ?
        "留空时按芯片参数自动显示。填写后，此系列的详情使用这里的文字，清空即可恢复自动显示。" : "留空表示不支持。"));
      const values = grid(box);
      for (const p of state.products) {
        const input = field(values,id(),p.name,item.values?.[p.id],{optional:true,hint:item.builtin?"自动显示":"不支持"});
        input.dataset.field=p.id;
        input.oninput=()=>{
          const value=input.value.trim();
          if (value) (item.values??={})[p.id]=value;
          else if (item.values) delete item.values[p.id];
          touch();
        };
      }
    }
  }

  function summary(item) {
    if (view === "peripherals") {
      const group = groups.find(g => g.key === item.group);
      return [item.key,group?.label,item.note].filter(Boolean).join(" · ");
    }
    if (view === "groups") return draft.peripherals.filter(p => p.group === item.key).length + " 个外设";
    if (view === "facts") {
      const n = Object.keys(item.values || {}).length;
      return item.builtin ? n ? n + " 个系列指定了说明" : "随芯片参数更新" : "自定义说明";
    }
    const choices = item.options?.filter(o => o.enabled);
    return choices ? choices.length + " / " + item.options.filter(o=>!o.removed).length + " 个可选值　" +
      choices.slice(0,3).map(o => o.label).join("、") + (choices.length > 3 ? "…" : "") : "内置条件";
  }

  function reveal(row) {
    requestAnimationFrame(() => {
      if (!row.isConnected) return;
      row.scrollIntoView({block:"nearest"});
      row.querySelector("input:not(:disabled):not([type=checkbox])")?.focus({preventScroll:true});
    });
  }

  function addItem() {
    const name = keyFor("x_");
    const item = {label:"",en:""};
    if (view === "peripherals") Object.assign(item, {
      key:"",group:groups[0].key,note:"",noteEn:"",filter:true,detail:true,compare:true,
    });
    if (view === "groups") Object.assign(item,{key:keyFor("g_"),quick:false});
    if (view === "facts") Object.assign(item,{key:name,enabled:true,values:{}});
    if (view === "filters") Object.assign(item,{key:name,enabled:true,options:[]});
    lists[view].push(item);
    added.add(item);
    open.set(view,item);
    queries.delete(view);
    touch();
    drawList(item);
  }

  function drawList(target) {
    const [noun,placeholder,note] = pages[view];
    const items = lists[view];
    host.replaceChildren();
    const tools = grid(host,"row chip-tools");
    const search = node("input");
    search.type = "search";
    search.id = "chip-settings-search";
    search.placeholder = placeholder;
    search.setAttribute("aria-label",placeholder);
    search.value = queries.get(view) ?? "";
    const count = node("span","","meta");
    count.setAttribute("aria-live","polite");
    const add = button("新增" + noun,addItem,"primary");
    add.id = "chip-settings-add";
    add.disabled = view === "peripherals" && !groups.length;
    tools.append(search,count,add);
    host.append(node("p", add.disabled ? "请先创建一个外设分组。" : note));
    const list = grid(host,"chip-settings");
    const rows = new Map();
    function drawRow(item) {
      const row = grid(list,"chip-setting");
      rows.set(item,row);
      const head = grid(row,"chip-setting-head");
      const title = grid(head,"chip-setting-title");
      const name = node("strong"), caption = node("p");
      title.append(name,caption);
      function updateCaption() {
        row.dataset.key = item.key;
        name.textContent = item.label || "新" + noun;
        caption.textContent = summary(item);
      }
      updateCaption();
      const flags = grid(head,"row chip-flags");
      if (view === "peripherals") {
        flag(flags,item,"filter","筛选");
        flag(flags,item,"detail","详情");
        flag(flags,item,"compare","对比与导出");
      } else if (view === "groups") {
        flag(flags,item,"quick","常用分组",() => {
          if (item.quick) {
            for (const group of groups) if (group !== item) group.quick = false;
            drawList();
          }
        });
      } else flag(flags,item,"enabled","启用");
      const ops = grid(head,"row chip-actions");
      const expanded = item === open.get(view);
      const edit = button(expanded ? "收起" : "编辑",() => {
        if (expanded) open.delete(view); else open.set(view,item);
        drawList(item);
      },"small edit");
      edit.setAttribute("aria-expanded",String(expanded));
      ops.append(edit);
      actions(ops,items,item,drawList,true,view !== "filters" || !item.builtin);
      if (expanded) {
        const box = grid(row,"board chip-settings-fields");
        expand(box,item,updateCaption);
        box.addEventListener("input", updateCaption);
      }
      if (target === item) reveal(row);
    }
    function searchList() {
      const q = search.value.toLowerCase().trim();
      queries.set(view,search.value);
      let total = 0;
      for (const [item,row] of rows) {
        row.hidden = ![item.label,item.en,item.key,summary(item),...(item.options || []).map(o => o.label)]
          .join(" ").toLowerCase().includes(q);
        if (!row.hidden) total++;
      }
      count.textContent = total + " / " + rows.size + " 项";
    }
    for (const item of items) if (!item.removed) drawRow(item);
    removedItems(host,items,drawList);
    list.addEventListener("invalid", event => {
      if (!event.target.closest(".chip-setting")?.hidden) return;
      search.value = "";
      searchList();
    },true);
    search.oninput = searchList;
    searchList();
  }

  function limits() {
    host.append(node("h3","同时对比的料号数量"));
    const max = textField(grid(host,"chip-grid"),draft.settings,"maxCompare","上限（2 到 16）",{numeric:true});
    max.min = 2;
    max.max = 16;
    host.append(node("h3","容量滑块步长"),node("p","按正整数填写。切换为 Mbit 时，NOR Flash 和 PSRAM 的步长会自动换算。"));
    const steps = grid(host,"chip-grid");
    for (const [key,label] of [["sramMin","SRAM (KB)"],["norMin","NOR Flash (MB)"],["psramMin","PSRAM (MB)"]])
      textField(steps,draft.settings.steps,key,label,{numeric:true}).min = 1;
  }

  function show(next) {
    view = next;
    host.replaceChildren();
    if (pages[view]) drawList();
    else if (view === "limits") limits();
    else extensions.find(e => e.key === view).render(host,{state,draft,touch,node,field,button,check});
  }

  function read() {
    for (const ext of extensions) ext.validate?.(state,draft);
    for (const [page,items] of Object.entries(lists)) {
      for (const item of items) {
        const name = item.label || pages[page][0];
        if (!item.label || !item.key) throw Error("请填写" + name + "的名称和代号。");
        if (item.options && item.enabled && !item.builtin && !item.options.length) throw Error("请为「" + name + "」添加可选值，或取消启用。");
        for (const opt of item.options || []) {
          if (!opt.value || !opt.label) throw Error("请完整填写「" + name + "」的可选值及名称。");
          if (added.has(opt) && opt.parts && !opt.parts.length) throw Error("请在「" + name + "」的「" + opt.label + "」中选择公开料号。");
        }
      }
    }
    const result = structuredClone(draft);
    for (const item of draft.peripherals) {
      if (derived.includes(item.key)) continue;
      const entries = defaults.get(item);
      for (const p of state.products) {
        const row = result.counts[p.id];
        if (entries?.key === item.key) row[item.key] = entries.values[p.id] ?? 0;
        else if (!(item.key in row)) row[item.key] = 0;
      }
    }
    return result;
  }

  return {show,read,get view() { return view; }};
}
