"use strict";
// Validate the workbench draft before it becomes part of the public catalog.
// Keys are stable identifiers. Display names and ordering are independent.
const assert = require("node:assert/strict");
const {isDeepStrictEqual: same} = require("node:util");
const {syncOptions} = require("./build.cjs");
const custom = /^x_[a-z0-9]{1,32}$/;
const groupKey = /^(?:common|communication|analog|timers|g_[a-z0-9]{1,32})$/;
const derived = new Set(["GPIO","USBFS","USBHS"]);
const record = v => !!v && typeof v === "object" && !Array.isArray(v);
const text = (s, max = 240) => typeof s === "string" && s === s.trim() &&
  s.length <= max && !/[<>{}\x00-\x1f]/.test(s);
function shape(item, fields, name) {
  assert(record(item) && Object.keys(item).every(k => fields.includes(k)), name + "包含未知字段或格式错误。");
}
function booleans(item, fields, name) {
  assert(fields.every(k => typeof item[k] === "boolean"),name + "的开关值无效。");
}
function indexed(items, name, id = "key") {
  assert(Array.isArray(items), name + "必须为列表。");
  const byId = new Map();
  for (const item of items) {
    assert(record(item) && text(item[id]) && item[id], name + "标识无效。");
    assert(!byId.has(item[id]), name + "标识重复 " + item[id]);
    assert(text(item.label,120) && item.label && text(item.en ?? "",160), name + "名称不能为空，请填写单行文本。");
    byId.set(item[id],item);
  }
  return byId;
}

// Built-in rules and generated options can be disabled. They must never be
// silently removed or converted into operator-defined matching rules.
function fixed(before, after, name) {
  for (const [key,item] of before)
    if (item.builtin || item.auto) assert(after.has(key),name + " " + key + " 请停用，不能直接删除。");
  for (const [key,item] of after) {
    const old = before.get(key);
    assert(item.builtin === old?.builtin && item.auto === old?.auto, name + " " + key + " 的内置标识不可修改。");
    if (Object.hasOwn(item,"removed")) assert((item.builtin || item.auto) && item.removed === true &&
      !item.enabled, name + " " + key + " 已移除的选项不能同时启用。");
  }
}
function validateOptions(filter, old, publicParts) {
  const {key,label} = filter;
  const name = label + "选项";
  const before = indexed(old?.options ?? [],name,"value");
  const after = indexed(filter.options,name,"value");
  fixed(before,after,name);
  assert(filter.builtin || !filter.enabled || after.size,name + "至少添加一个可选值。");
  const unique = new Set(filter.options.filter(x => x.builtin).map(x => x.value.toLowerCase()));
  for (const [value,item] of after) {
    shape(item,["value","label","en","enabled","auto","builtin","parts","removed"],name);
    booleans(item,["enabled"],name);
    assert(value !== "any" && value !== "0", name + "不能占用不限选项。");
    if (key === "memoryUnit") assert(item.enabled, "容量单位需要同时支持 MB 和 Mbit。");
    if (custom.test(value)) {
      assert(key !== "memoryUnit" && Array.isArray(item.parts) && (item.parts.length || before.has(value)),
        name + "需要勾选公开料号。");
      assert(item.parts.every(n => publicParts.has(n)) && new Set(item.parts).size === item.parts.length,
        name + "的关联料号必须为不重复的公开料号。");
      continue;
    }
    assert(!Object.hasOwn(item,"parts"),name + "的内置规则不接受手工料号。");
    if (item.builtin || item.auto) continue;
    let normalized = value;
    if (key === "coremark" || key === "voltage") {
      assert(/^\d+(?:\.\d+)?$/.test(value) && +value > 0 && Number.isFinite(+value) &&
        (key !== "coremark" || Number.isSafeInteger(+value)),name + "请输入有效的正数。");
      normalized = String(+value);
    } else {
      assert(["display","package"].includes(key) && /^[a-z0-9][a-z0-9 .+/_-]{0,63}$/i.test(value),
        name + "请填写有效关键词，或按公开料号匹配。");
      normalized = value.toLowerCase();
    }
    assert(!unique.has(normalized), name + "匹配条件重复 " + value);
    unique.add(normalized);
  }
}
function validateSettings(settings, catalog) {
  shape(settings,["filters","groups","facts","maxCompare","steps","seriesFields"],"选型配置");
  const seriesFields = settings.seriesFields === undefined ? [] : settings.seriesFields;
  const labels = new Set(["系列定位","处理器核心数","CoreMark","SRAM 合计 (KB)","简介","蓝牙模式","蓝牙版本","供电方式",
    "USB 最高速率","USB 角色","I²S 时钟角色","I²S 时分复用（TDM）","I²S 收发与位宽","I²S 限制","I²C 自动任务（AT）","电子纸专用接口"]);
  const families = catalog.products.map(p => p.id);
  for (const [key,item] of indexed(seriesFields,"系列参数")) {
    shape(item,["key","label","en","detail","compare","values","valuesEn"],"系列参数");
    booleans(item,["detail","compare"],item.label);
    assert(custom.test(key),"系列参数标识无效。");
    assert(!labels.has(item.label),"系列参数名称重复，请更换名称。");
    labels.add(item.label);
    for (const values of [item.values,item.valuesEn]) {
      shape(values,families,item.label);
      assert(Object.values(values).every(v=>text(v,500)),item.label+" 请填写 500 字以内的单行文本。");
    }
    assert(Object.keys(item.valuesEn).every(id=>item.values[id]),item.label+" 请先填写对应系列的参数值。");
  }
  const {filters,groups,facts,maxCompare,steps} = settings;
  assert(Number.isInteger(maxCompare) && maxCompare >= 2 && maxCompare <= 16,"对比数量上限须为 2 到 16 的整数。");
  const sliders = ["sramMin","norMin","psramMin"];
  shape(steps,sliders,"容量步长");
  assert(sliders.every(k => Number.isSafeInteger(steps[k]) && steps[k] > 0),"容量步长须为正整数。");
  const byGroup = indexed(groups,"外设分组");
  for (const [key,group] of byGroup) {
    shape(group,["key","label","en","quick"],"外设分组");
    assert(groupKey.test(key),"外设分组标识无效。");
    booleans(group,["quick"],group.label);
  }
  assert(groups.filter(g => g.quick).length <= 1, "最多设置一个常用外设分组。");
  const partNumbers = new Set(catalog.products.flatMap(p => p.orderingParts.map(x => x.number)));
  const previous = indexed(catalog.settings.filters,"原筛选项");
  const next = indexed(filters,"筛选项");
  fixed(previous,next,"筛选项");
  for (const [key,filter] of next) {
    shape(filter,["key","label","en","enabled","builtin","options","removed"],"筛选项");
    booleans(filter,["enabled"],filter.label);
    assert(filter.builtin || custom.test(key),"筛选项标识无效。");
    const old = previous.get(key);
    if (!filter.builtin || old?.options) validateOptions(filter,old,partNumbers);
    else assert(!Object.hasOwn(filter,"options"),filter.label + "不是下拉筛选项。");
  }
  const factsByKey = indexed(facts,"接口说明");
  fixed(indexed(catalog.settings.facts,"原接口说明"),factsByKey,"接口说明");
  for (const [key,fact] of factsByKey) {
    shape(fact,["key","label","en","enabled","builtin","values","removed"],"接口说明");
    booleans(fact,["enabled"],fact.label);
    assert(fact.builtin || custom.test(key),"接口说明标识无效。");
    if (!fact.builtin || Object.hasOwn(fact,"values")) {
      shape(fact.values,catalog.products.map(p => p.id),"接口说明");
      assert(Object.values(fact.values).every(s => text(s)), "接口说明请填写 240 字以内单行文本。");
    }
  }
  return byGroup;
}

function validateCounts(catalog, peripherals, counts, groups) {
  const items = indexed(peripherals,"外设");
  for (const [key,item] of items) {
    shape(item,["key","label","en","group","note","noteEn","filter","detail","compare"],"外设");
    booleans(item,["filter","detail","compare"],item.label);
    assert(/^[A-Z][A-Z0-9_]{1,23}$/.test(key) && !["SRAM","NOR","PSRAM"].includes(key),
      "外设标识须为大写字母开头的 2 到 24 位大写字母、数字及下划线，不能与存储项重名。");
    assert(groups.has(item.group),item.label + " 请选择存在的外设分组。");
    assert(text(item.note ?? "") && text(item.noteEn ?? ""),"外设说明请填写 240 字以内单行文本。");
  }
  shape(counts,catalog.products.map(p => p.id),"系列外设数量");
  for (const p of catalog.products) {
    const old = p.peripheralCounts;
    const draft = counts[p.id] ?? {};
    shape(draft,[...Object.keys(old),...items.keys(),...derived],p.name + " 外设数量");
    for (const [key,v] of Object.entries(draft)) {
      assert(v === null || Number.isInteger(v) && v >= 0 && v <= 1024,
        p.name + " " + key + " 数量须为 0 到 1024 的整数或未录入。");
      if (derived.has(key)) assert(v === old[key] || v === null,p.name + " " + key + " 数量为自动计算值。");
    }
  }
  return items;
}

function note(changes,field,before,after) {
  if (same(before,after)) return;
  const display = value => value === undefined ? "—" : value === null ? "未录入" :
    typeof value === "boolean" ? (value ? "是" : "否") :
    Array.isArray(value) ? value.join("、") || "无" : String(value) || "（空）";
  changes.push({field,before:display(before),after:display(after)});
}
function diffRows(changes,name,old,rows,id = "key") {
  const a = new Map(old.map(x => [x[id],x]));
  const b = new Map(rows.map(x => [x[id],x]));
  const common = (from,to) => [...from.keys()].filter(k => to.has(k));
  const prevOrder = common(a,b), nextOrder = common(b,a);
  if (!same(prevOrder,nextOrder)) {
    const show = keys => keys.map(k => a.get(k).label + " (" + k + ")");
    note(changes,name + "顺序",show(prevOrder),show(nextOrder));
  }
  const fields = {label:"名称",en:"英文名称",enabled:"启用",removed:"已移除",quick:"常用",group:"分组",
    note:"说明",noteEn:"英文说明",filter:"筛选",detail:"详情",compare:"对比与导出",parts:"适用料号"};
  for (const key of new Set([...a.keys(),...b.keys()])) {
    const prev = a.get(key), next = b.get(key);
    if (same(prev,next)) continue;
    const label = (next ?? prev).label;
    const showKey = id === "value" && !custom.test(key) || name === "外设";
    const prefix = name + " · " + label + (showKey && key !== label ? " (" + key + ")" : "") + " · ";
    for (const [k,title] of Object.entries(fields)) {
      if ((!prev || !next) && (prev ?? next)[k] === "") continue;
      note(changes,prefix + title,prev?.[k],next?.[k]);
    }
    if (prev?.options || next?.options)
      diffRows(changes,prefix + "选项",prev?.options ?? [],next?.options ?? [],"value");
    for (const field of ["values","valuesEn"]) {
      const names = new Set([...Object.keys(prev?.[field] ?? {}),...Object.keys(next?.[field] ?? {})]);
      for (const n of names) note(changes,prefix + "系列 " + n + (field==="valuesEn"?" 英文值":""),
        prev?.[field]?.[n],next?.[field]?.[n]);
    }
  }
}

// Show the effects of changing a package or Bluetooth version in the same preview.
function syncChoices(catalog,changes) {
  const fields = catalog.settings.filters;
  const auto = field => field.options?.filter(o => o.auto).map(o => o.value);
  const before = fields.map(auto);
  syncOptions(catalog);
  fields.forEach((f,i) => note(changes,f.label + " · 自动选项",before[i],auto(f)));
}

function configure(catalog, op) {
  const {settings,peripherals,counts} = op;
  const groups = validateSettings(settings,catalog);
  const items = validateCounts(catalog,peripherals,counts,groups);
  const changes = [];
  const old = catalog.settings;
  note(changes,"最多对比料号",old.maxCompare,settings.maxCompare);
  for (const [key,label] of [["sramMin","SRAM"],["norMin","NOR Flash"],["psramMin","PSRAM"]])
    note(changes,label + " 步长",old.steps[key],settings.steps[key]);
  diffRows(changes,"外设分组",old.groups,settings.groups);
  diffRows(changes,"外设",catalog.peripherals,peripherals);
  diffRows(changes,"筛选",old.filters,settings.filters);
  diffRows(changes,"接口说明",old.facts,settings.facts);
  diffRows(changes,"系列参数",old.seriesFields ?? [],settings.seriesFields ?? []);
  // Removing a peripheral hides its definition, not the historical measurements.
  for (const p of catalog.products) {
    const input = counts[p.id] ?? {};
    for (const [key,item] of items) {
      if (derived.has(key)) continue;
      const prev = p.peripheralCounts[key];
      const next = Object.hasOwn(input,key) ? input[key] : prev ?? null;
      if (prev !== undefined || next !== null)
        note(changes,p.name + " · " + item.label + " 数量",prev,next);
      p.peripheralCounts[key] = next;
    }
  }
  catalog.settings = settings;
  catalog.peripherals = peripherals;
  if (op.extra != null) require("./extra.cjs").applyExtra(catalog,op.extra,changes);
  syncChoices(catalog,changes);
  assert(changes.length, "内容未变化，无需保存。");
  return {summary:"更新选型配置 · " + changes.length + " 项变更",changes};
}

// A renamed part keeps its memberships. Deleting or making it private must
// remove its number even from disabled options in the public JSON.
function syncPartReferences(catalog,before,after,changes) {
  if (!before || before.number === after?.number) return;
  for (const filter of catalog.settings.filters) {
    for (const item of filter.options ?? []) {
      if (!item.parts?.includes(before.number)) continue;
      const next = item.parts.flatMap(n => n !== before.number ? [n] : after ? [after.number] : []);
      note(changes,filter.label + " · " + item.label + " · 适用料号",item.parts,next);
      item.parts = next;
    }
  }
}
module.exports = {configure,syncPartReferences,syncChoices};
