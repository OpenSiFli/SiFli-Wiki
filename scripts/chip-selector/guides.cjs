"use strict";
// Only change columns owned by the SF32LB catalog. Leave the surrounding prose,
// diagrams, headings and manual Markdown intact.
const assert = require("node:assert/strict");

const boot = name => name === "MPI5" || name === "QSPI1-L";
function slotLabel({name, type, mb}) {
  if (!type) return "—";
  const size = mb < 1 ? mb * 1024 + " KB" : mb + " MB";
  return boot(name) ? size : size + " " + type;
}

// The historical guide lists selected models by column, usually without SF32LB.
// Both 52 supplies share one table, while the two 57 supplies have separate ones.
const guideOnly = new Set([
  "520U36", "52BU36", "52BU56", "52EUB6", "52GUC6", "560UNN26", "561UBN26",
  "56WUND26", "585V5E56", "SS6600A8",
]);
const short = number => number.trim().replace(/^SF32LB/, "");
const series = n => n === "SS6600A8" ? "55" : /^57[A-Z]/.test(n) ? "57X" : n.slice(0,2);
const label = row => row[0].trim().replace(/\s+(?:Boot )?SiP$/, "");

function tables(lines, en) {
  const result = new Map();
  const error = (en ? "英文" : "中文") + "型号指南的料号表格式异常";
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*\|?\s*Part #\s*\|/.test(lines[i])) continue;
    const start = i, rows = [], edges = [];
    // Markdown editors can add outer pipes. They are not extra part columns.
    while (lines[i]?.includes("|")) {
      const line = lines[i++];
      const left = line.match(/^\s*\|/)?.[0] ?? "";
      const right = line.match(/\|\s*$/)?.[0] ?? "";
      edges.push([left,right]);
      rows.push(line.slice(left.length,line.length-right.length).split("|"));
    }
    const names = rows[0].slice(1).map(short);
    const id = series(names[0]);
    assert(!result.has(id) && names.every(n => series(n) === id) && new Set(names).size === names.length, error);
    assert(rows.every(r => r.length === names.length + 1) && label(rows.at(-1)) === "Temperature", error);
    result.set(id, {start, rows, names, edges});
  }
  assert(result.size === 6, error);
  return result;
}

function fields(x, product) {
  if (!x) return {};
  // These guide-only fields are absent from the selector schema. Restrict the
  // fallbacks to the documented packages (57x HW tables 2-1-1 to 2-1-6, DS5801).
  let io = x.ioVoltage;
  if (!io && ["57","57X"].includes(product?.id) && ["QFN68","QFN80","BGA112"].includes(x.package))
    io = product.id === "57" && x.package === "QFN68" ? "3.3" : "1.8 / 3.3";
  const split58 = product?.id === "58" && x.package === "BGA256" && x.gpio === 154;
  const hp = x.hcpuGpio ?? (split58 ? 94 : null);
  const values = {
    "Part #":x.number, Package:x.package, Sizes:x.packageDimensionsMM.replaceAll("×","x") + " mm",
    Pitch:x.packagePitchMM + "mm", "\\# of GPIOs":x.gpio,
    "HCPU GPIOs":hp, "LCPU GPIOs":hp == null ? null : x.gpio-hp,
    "AON GPO":x.gpo, GPO:x.gpo,
    "Display Interface":x.display ?? product?.specs?.图形?.显示接口,
    "I/O Voltage":io?.split(/\s*\/\s*/).map(v => v+"V").join("/"),
    "Power Supply":[...new Set(x.voltage)].map(v => v===3 ? "3.0" : v).join("~") + "V",
    // The 55 table gives DS5501 Table 4-1 ambient conditions. The order-code
    // temperature grade is explained separately in the guide.
    Temperature:product?.id === "55" || x.number.endsWith("6") ? "-40~85C" : x.number.endsWith("5") ? "-20~70C" : null,
  };
  for (const {name, type, mb} of x.slots)
    values[name] = type ? (mb < 1 ? mb*1024 + "KB" : mb + "MB") + " " + type : "n/a";
  return values;
}

function verifyGuide(text, catalog, en, hidden = {}) {
  const linked = catalog.products.filter(p => !p.selectorOnly);
  const parts = new Map(linked.flatMap(p => p.orderingParts.map(x => [short(x.number),x])));
  const owners = new Map(linked.map(p => [p.id,p]));
  const detached = new Set(catalog.detachedGuideSeries ?? []);
  for (const p of linked) detached.delete(p.id);
  const internal = new Set(Object.values(hidden).flat().map(x => short(x.number)));
  const error = (en ? "英文" : "中文") + "型号指南与选型数据不一致，请先核对 ";
  for (const {rows,names} of tables(text.split(/\r?\n/),en).values()) {
    const columns = new Map(rows.map(r => [label(r),r]));
    names.forEach((name,i) => {
      const part = parts.get(name);
      assert(!internal.has(name), "型号指南仍引用内部料号 " + name);
      // The mixed 52 table has independent lithium and regulated supply columns.
      const owner = /^52[A-Z]/.test(name) ? "52X" : series(name);
      if (!part) return assert(guideOnly.has(name) || detached.has(owner), error + name);
      parts.delete(name);
      const values = fields(part,owners.get(owner));
      const keys = ["Package","Sizes","Pitch","Power Supply",...part.slots.map(s => s.name)];
      if (values["HCPU GPIOs"] != null) keys.push("HCPU GPIOs","LCPU GPIOs");
      if (part.hcpuGpio == null) keys.push("\\# of GPIOs");
      if (owner === "58") keys.push("AON GPO");
      if (owner === "57" || owner === "57X") keys.push("GPO");
      if (owner === "55" || owner === "56") keys.push("Display Interface");
      if (values["I/O Voltage"]) keys.push("I/O Voltage");
      if (values.Temperature) keys.push("Temperature");
      for (const key of keys) {
        const cell = columns.get(key)?.[i+1].trim();
        assert.equal(cell, String(values[key] ?? "—"), error + name + " " + key);
      }
      if (owner === "58" && values["HCPU GPIOs"] == null) {
        const split = ["HCPU GPIOs","LCPU GPIOs"].map(k => columns.get(k)?.[i+1].trim());
        assert(split.every(v => v === "—") ||
          (split.every(v => /^\d+$/.test(v)) && Number(split[0])+Number(split[1]) === part.gpio),
          error + name + " HCPU + LCPU GPIOs");
      }
    });
  }
  assert(!parts.size, error + parts.keys().next().value);
}

function updateGuide(text, en, before, after, product, oldProduct = product) {
  const nl = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(nl);
  const name = short((before || after).number);
  const {start,rows,names,edges} = tables(lines,en).get(series(name));
  const col = names.indexOf(name) + 1;
  assert(!before || col, "型号指南找不到原料号 " + name);
  const old = fields(col ? before : null,oldProduct), current = fields(after,product);
  rows.forEach((row,i) => {
    const key = label(row);
    const value = i === 1 ? "-:" : current[key] ?? "—";
    if (!after) row.splice(col,1);
    else if (!col) row.push(i === 1 ? value : " " + value);
    else if (i !== 1 && (before ? old[key] !== current[key] : current[key] != null)) {
      // Keep the original padding and untouched manual cells on an edit.
      const width = row[col].length;
      row[col] = " " + value;
      if (col < row.length-1) row[col] = row[col].padEnd(width);
    }
    lines[start+i] = edges[i][0] + row.join("|") + edges[i][1];
  });
  return lines.join(nl);
}
module.exports = {boot, slotLabel, verifyGuide, updateGuide};
