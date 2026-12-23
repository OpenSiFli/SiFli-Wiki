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
    if (!/^Part #\s*\|/.test(lines[i])) continue;
    const start = i, rows = [];
    while (lines[i]?.includes("|")) rows.push(lines[i++].split("|"));
    const names = rows[0].slice(1).map(short);
    const id = series(names[0]);
    assert(!result.has(id) && names.every(n => series(n) === id) && new Set(names).size === names.length, error);
    assert(rows.every(r => r.length === names.length + 1) && label(rows.at(-1)) === "Temperature", error);
    result.set(id, {start, rows, names});
  }
  assert(result.size === 6, error);
  return result;
}

function fields(x) {
  if (!x) return {};
  const values = {
    "Part #":x.number, Package:x.package, Sizes:x.packageDimensionsMM.replaceAll("×","x") + " mm",
    Pitch:x.packagePitchMM + "mm", "\\# of GPIOs":x.gpio,
    "HCPU GPIOs":x.hcpuGpio, "LCPU GPIOs":x.hcpuGpio == null ? null : x.gpio-x.hcpuGpio,
    "AON GPO":x.gpo, "Display Interface":x.display, "I/O Voltage":x.ioVoltage && x.ioVoltage + "V",
    "Power Supply":[...new Set(x.voltage)].join("~") + "V",
  };
  for (const {name, type, mb} of x.slots)
    values[name] = type ? (mb < 1 ? mb*1024 + "KB" : mb + "MB") + " " + type : "n/a";
  return values;
}

function verifyGuide(text, catalog, en, hidden = {}) {
  const linked = catalog.products.filter(p => !p.selectorOnly);
  const parts = new Map(linked.flatMap(p => p.orderingParts.map(x => [short(x.number),x])));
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
      const values = fields(part);
      const keys = part.hcpuGpio != null ? ["HCPU GPIOs","LCPU GPIOs"]
        : series(name) === "58" ? ["AON GPO"] : ["\\# of GPIOs"];
      for (const key of [...keys,...part.slots.map(s => s.name)]) {
        const cell = columns.get(key)?.[i+1].trim();
        // The restored table lists 1 MB for this boot slot. Keep it until edited.
        if (name === "566VCB36" && key === "MPI5" && cell === "1MB NOR" && values[key] === "512KB NOR") continue;
        assert.equal(cell, String(values[key] ?? "—"), error + name + " " + key);
      }
    });
  }
  // This part was not in the historical list of recommended 57x models.
  parts.delete("570VN7N6");
  assert(!parts.size, error + parts.keys().next().value);
}

function updateGuide(text, en, before, after) {
  const nl = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(nl);
  const name = short((before || after).number);
  const {start,rows,names} = tables(lines,en).get(series(name));
  const col = names.indexOf(name) + 1;
  if (before && !col) {
    assert(name === "570VN7N6", "型号指南找不到原料号 " + name);
    if (!after || after.number === before.number) return text;
  }
  const old = fields(col ? before : null), current = fields(after);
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
    lines[start+i] = row.join("|");
  });
  return lines.join(nl);
}
module.exports = {boot, slotLabel, verifyGuide, updateGuide};
