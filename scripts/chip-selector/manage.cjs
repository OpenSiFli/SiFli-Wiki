"use strict";
// Compute a workbench preview in memory. File access and backup belong to WikiAdmin.
const assert = require("node:assert/strict");
const {isDeepStrictEqual: equal} = require("node:util");
const {bundle} = require("./build.cjs");
const {configure, syncPartReferences, syncChoices} = require("./settings.cjs");
const {changeSeries} = require("./series.cjs");
const {boot, slotLabel, updateGuide, verifyGuide} = require("./guides.cjs");
const integer = n => Number.isSafeInteger(n) && n >= 0;
const positive = n => Number.isFinite(n) && n > 0;
const record = v => !!v && typeof v === "object" && !Array.isArray(v);
const plain = s => typeof s === "string" && s.trim() && s.length <= 240 && !/[<>{}|\x00-\x1f]/.test(s);
const serialize = data => JSON.stringify(data,null,2) + "\n";

function readPart(p, input, before) {
  assert(record(input) && typeof input.number === "string", "请填写料号。");
  const number = input.number.trim().toUpperCase();
  assert(/^SF32LB\d{2}[A-Z0-9]{4,14}$/.test(number) && number.startsWith(p.name.slice(0,8)),
    "请填写所属系列的完整 SF32LB 料号。");
  if (["52","52X","57","57X"].includes(p.id))
    assert(/[A-Z]/.test(number[8]) === p.id.endsWith("X"), "供电系列与子型号不符，锂电池用数字，稳压供电用字母。");
  const x = {number};
  if (Object.hasOwn(input,"wiki")) {
    assert(typeof input.wiki === "boolean","请选择展示范围。");
    if (input.wiki) x.wiki = true;
  }
  assert(plain(input.package) && /^[A-Za-z][A-Za-z0-9-]{1,23}$/.test(input.package), "请核对封装名称。");
  x.package = input.package.toUpperCase();
  const size = input.packageDimensionsMM;
  assert(plain(size) && /^\d+(?:\.\d+)?(?:×\d+(?:\.\d+)?){2}$/.test(size) &&
    size.split("×").every(s => positive(Number(s))), "请用长 × 宽 × 厚填写封装尺寸。");
  x.packageDimensionsMM = size;
  assert(positive(input.packagePitchMM), "引脚间距应大于 0。");
  x.packagePitchMM = input.packagePitchMM;
  const slots = p.orderingParts[0].slots;
  assert(Array.isArray(input.slots) && input.slots.length === slots.length, "请核对存储接口数。");
  let nor = 0, ram = 0;
  x.slots = slots.map(({name}, i) => {
    const slot = input.slots[i];
    assert(record(slot) && slot.name === name, "请核对存储接口 " + name);
    const {type, mb} = slot;
    assert(["","NOR","QPI-P","OPI-P","HPI-P"].includes(type) &&
      (!boot(name) || !type || type === "NOR"), name + " 存储类型无效。");
    assert(integer(mb * 8) && (type ? positive(mb) : mb === 0),
      name + " 未合封时请留空，合封容量应为 0.125 MB 的正整数倍。");
    if (type === "NOR") nor += mb * 8;
    else ram += mb * 8;
    return {name,type,mb};
  });
  x.norFlashMbit = nor;
  x.psramMbit = ram;
  x.embedded = equal(before?.slots,x.slots) ? before.embedded :
    x.slots.filter(s => s.type).map(s => s.name + " " + slotLabel(s) + (boot(s.name) ? " NOR" : "")).join(" + ") || "—";
  assert(integer(input.gpio) && (input.gpo == null || integer(input.gpo)), "GPIO 和 GPO 须为非负整数。");
  x.gpio = input.gpio;
  x.gpo = input.gpo ?? 0;
  if (["55","56"].includes(p.id)) {
    assert(integer(input.hcpuGpio) && input.hcpuGpio <= x.gpio, "HCPU 的 GPIO 数不能超过总数。");
    x.hcpuGpio = input.hcpuGpio;
  }
  const v = input.voltage;
  assert(Array.isArray(v) && v.length === 2 && v.every(positive) && v[0] <= v[1], "请核对供电上下限。");
  x.voltage = v;
  if (p.id.startsWith("52")) {
    assert(["1.8 / 3.3","3.3","1.8"].includes(input.ioVoltage), "请选择 I/O 电压。");
    x.ioVoltage = input.ioVoltage;
  }
  for (const k of ["display","spiClock","i2sNote"]) {
    if (input[k] == null || input[k] === "") continue;
    assert(plain(input[k]), "接口说明请填写 240 字以内的单行纯文本。");
    x[k] = input[k].trim();
  }
  if (input.peripheralCounts != null) {
    assert(record(input.peripheralCounts),"请核对外设数量。");
    for (const [k,v] of Object.entries(input.peripheralCounts)) {
      assert(Object.hasOwn(p.peripheralCounts,k) && !["GPIO","USB","USBFS","USBHS"].includes(k), "无法修改该项外设。");
      assert(v === null || integer(v), k + " 数量须为非负整数。");
      // Explicit legacy null overrides must not inherit a positive family count.
      (x.peripheralCounts ??= {})[k] = v ?? 0;
    }
  }
  return x;
}

function fields(x) {
  if (!x) return {};
  return {
    完整料号:x.number, 展示范围:x.wiki ? "仅工作台" : "公开 · 规格书订购表",
    封装:x.package, "尺寸 (mm)":x.packageDimensionsMM, "间距 (mm)":x.packagePitchMM,
    GPIO:x.gpio, GPO:x.gpo ?? 0, "HCPU GPIO":x.hcpuGpio,
    "供电 (V)":x.voltage.join("–"), "I/O 电压 (V)":x.ioVoltage,
    ...Object.fromEntries(x.slots.map(s => [s.name,slotLabel(s)])),
    "NOR (MB)":x.norFlashMbit / 8, "PSRAM (MB)":x.psramMbit / 8,
    显示接口:x.display, "SPI 时钟":x.spiClock, "I²S 说明":x.i2sNote,
    ...Object.fromEntries(Object.entries(x.peripheralCounts ?? {}).map(([k,n]) => [k,n ?? 0])),
  };
}
function changesFor(a,b) {
  const old = fields(a), next = fields(b);
  return [...new Set([...Object.keys(old),...Object.keys(next)])].filter(k => old[k] !== next[k])
    .map(field => ({field, before:String(old[field] ?? (a ? "继承系列" : "—")),
      after:String(next[field] ?? (b ? "继承系列" : "—"))}));
}

function changePart(catalog, hidden, zh, en, op) {
  assert(["edit","add","delete"].includes(op.action),"请选择操作。");
  const p = catalog.products.find(f => f.id === op.series);
  assert(p,"请选择芯片系列。");
  const internal = hidden[p.id] ?? [];
  const before = op.action === "add" ? null : [...p.orderingParts,...internal].find(x => x.number === op.number);
  assert(op.action === "add" || before,"原料号不存在，请刷新。");
  const after = op.action === "delete" ? null : readPart(p,op.part,before);
  // A deleted display definition no longer has an input in the part form.
  // Keep its original override on unrelated edits, including private records.
  if (after) {
    const keys = new Set(catalog.peripherals.map(x => x.key));
    for (const [key,value] of Object.entries(before?.peripheralCounts ?? {}))
      if (!keys.has(key)) (after.peripheralCounts ??= {})[key] = value;
  }
  const all = [...catalog.products.flatMap(f => f.orderingParts),...Object.values(hidden).flat()];
  assert(!after || !all.some(x => x !== before && x.number === after.number), "该料号已存在。");
  const changes = changesFor(before,after);
  assert(changes.length, "内容未变化，无需保存。");
  const modify = (rows,local) => {
    const next = after && !!after.wiki === local ? [after] : [];
    if (before && !!before.wiki === local) rows.splice(rows.indexOf(before),1,...next);
    else rows.push(...next);
  };
  modify(p.orderingParts,false);
  modify(internal,true);
  assert(p.orderingParts.length, "该系列仅余一个公开料号。请先添加另一个公开料号，再移除本项。");
  if (internal.length) hidden[p.id] = internal;
  else delete hidden[p.id];

  const oldPart = before?.wiki ? null : before;
  const newPart = after?.wiki ? null : after;
  if (oldPart || newPart) {
    syncPartReferences(catalog,oldPart,newPart,changes);
    syncChoices(catalog,changes);
    if (!p.selectorOnly) {
      zh = updateGuide(zh,false,oldPart,newPart,p);
      en = updateGuide(en,true,oldPart,newPart,p);
    }
  }
  const verb = {edit:"修改",add:"新增",delete:"删除"}[op.action];
  const summary = verb + " " + (after ?? before).number + " · " +
    (newPart ? "公开" : oldPart ? "从公开列表移除" : "仅工作台");
  return {zh,en,summary,changes,publicChange:!!(newPart || oldPart)};
}

function plan({catalog, private: hidden, zh, en, operation:op}) {
  assert(record(op),"请选择操作。");
  for (const [key,parts] of Object.entries(hidden))
    assert(catalog.products.some(f => f.id === key) && Array.isArray(parts) && parts.every(x => x.wiki === true),
      "内部数据格式错误。");
  let result;
  if (op.action === "configure") {
    // Device-specific display overrides take precedence over the series default.
    const defaults = new Map(catalog.products.map(p => [p.id,p.specs.图形?.显示接口]));
    const configured = configure(catalog,op);
    for (const p of catalog.products) {
      const prior = defaults.get(p.id);
      if (p.selectorOnly || !["55","56"].includes(p.id) || prior === p.specs.图形?.显示接口) continue;
      const oldProduct = {specs:{图形:{显示接口:prior}}};
      for (const x of p.orderingParts) {
        zh = updateGuide(zh,false,x,x,p,oldProduct);
        en = updateGuide(en,true,x,x,p,oldProduct);
      }
    }
    result = {...configured,zh,en,publicChange:true};
  }
  else if (op.action === "addSeries" || op.action === "deleteSeries")
    result = changeSeries(catalog,hidden,zh,en,op,readPart,changesFor);
  else result = changePart(catalog,hidden,zh,en,op);
  ({zh,en} = result);
  if (result.publicChange) catalog.date = new Intl.DateTimeFormat("sv-SE").format(new Date());
  verifyGuide(zh,catalog,false,hidden);
  verifyGuide(en,catalog,true,hidden);
  const html = bundle(catalog);
  const json = serialize(catalog);
  const internal = Object.values(hidden).flat();
  if (internal.length) {
    const outputs = [zh,en,html,json].map(text => text.toUpperCase());
    for (const part of internal)
      assert(!outputs.some(text => text.includes(part.number.toUpperCase().replace(/^SF32LB/,""))),
        "公开文件正文仍引用内部料号 " + part.number + "，请先处理引用。");
  }
  return {catalog:json,private:serialize(hidden),zh,en,html,summary:result.summary,changes:result.changes};
}
if (require.main === module) {
  try {
    process.stdout.write(JSON.stringify(plan(JSON.parse(require("node:fs").readFileSync(0,"utf8")))));
  } catch (e) {
    process.stdout.write(JSON.stringify({error:e.message}));
    process.exitCode = 1;
  }
}
module.exports = {plan, readPart};
