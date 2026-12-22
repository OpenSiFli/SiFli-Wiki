"use strict";
// Only change rows owned by the SF32LB catalog. Leave the surrounding prose,
// diagrams, headings and manual Markdown intact.
const assert = require("node:assert/strict");

const tableRow = cells => "| " + cells.join(" | ") + " |";
const boot = name => name === "MPI5" || name === "QSPI1-L";
function slotLabel({name, type, mb}) {
  if (!type) return "—";
  const size = mb < 1 ? mb * 1024 + " KB" : mb + " MB";
  return boot(name) ? size : size + " " + type;
}
function partRow(x) {
  const model = x.number;
  const cells = x.slots.map(slotLabel);
  switch (x.number.slice(6,8)) {
    case "52": {
      const v = [...new Set(x.voltage)].join("–") + " V";
      return tableRow([model, v === "1.8 V" ? "**1.8 V**" : v, x.ioVoltage + " V", x.gpio, ...cells]);
    }
    case "55":
    case "56":
      return tableRow([model, x.package, x.hcpuGpio + " + " + (x.gpio - x.hcpuGpio), ...cells]);
    case "57":
      return tableRow([model, x.package, x.packageDimensionsMM.replaceAll("×"," × "), x.gpio, ...cells]);
    case "58":
      return tableRow([model, ...cells]);
    default: throw Error("该系列尚无型号指南表格。");
  }
}

function summaryRows(p, en, lines) {
  // The guide owns the last column. Preserve it when splitting or merging rows.
  // All three 55x models share a datasheet. Keep 52x/52X and 57x/57X distinct.
  const family = p.id === "55" ? "SF32LB55" : p.name;
  const row = lines.find(s => s.startsWith("| " + family) && /^\| SF32LB\w{3}(?: · \w+)? \| /.test(s));
  const ref = row?.match(/\| (\[[^\]]+\]\(https:\/\/[^\s)]+\)) \|$/)?.[1];
  assert(ref, "请检查型号指南的规格书列 " + p.name);
  const mode = p.btMode === "le" ? "BLE" : en ? "Dual mode" : "双模";
  const clock = en ? {master:"Master only", both:"Master / slave", tdm:"Master / slave + TDM"}
    : {master:"仅主模式", both:"主 / 从", tdm:"主 / 从 + TDM"};
  const groups = new Map();
  for (const x of p.orderingParts) {
    const label = p.id === "55" ? x.number.slice(0,9) : p.name;
    if (!groups.has(label)) groups.set(label, []);
    const values = {...p.peripheralCounts, ...x.peripheralCounts};
    const get = k => values[k] ?? (en ? "Not recorded" : "未录入");
    groups.get(label).push({part:x.number, cells:[mode + " " + p.btVersion, get("I2C"), get("I2S"),
      clock[p.i2sMode], get("UART"), get("SPI"), get("PDM"), p.usb, ref]});
  }
  // Split a family into explicitly labelled parts if their interface counts differ.
  return [...groups].flatMap(([label, entries]) => {
    const first = tableRow([label, ...entries[0].cells]);
    return entries.every(x => tableRow([label, ...x.cells]) === first)
      ? [first] : entries.map(x => tableRow([label + " · " + x.part, ...x.cells]));
  });
}

// These published guide entries are maintained independently of the selector.
// A part listed in the catalog always goes through full row validation.
const guideOnly = new Set([
  "SF32LB520U36", "SF32LB523LUB6", "SF32LB52BU36", "SF32LB52BU56", "SF32LB52EUB6", "SF32LB52GUC6",
  "SF32LB560UNN26", "SF32LB561UBN26", "SF32LB56WUND26",
  "SF32LB585V5E56",
]);
const rowNumber = row => row.split(" | ", 1)[0].slice(2);

function verifyGuide(text, catalog, en) {
  const independent = new Set(guideOnly);
  for (const p of catalog.products)
    for (const x of p.orderingParts) independent.delete(x.number);
  // Exempt at most one row per guide-only number. Duplicates remain mismatches.
  const rows = text.split(/\r?\n/).filter(row =>
    row.startsWith("| SF32LB") && !independent.delete(rowNumber(row)));
  const expected = catalog.products.flatMap(p => [...summaryRows(p,en,rows), ...p.orderingParts.map(partRow)]);
  const mismatch = expected.find(row => !rows.includes(row)) ?? rows.find(row => !expected.includes(row));
  assert(!mismatch && rows.length === expected.length,
    (en ? "英文" : "中文") + "型号指南与选型数据不一致，请先核对 " + (mismatch?.split("|")[1] || "重复行"));
}

function updateGuide(text, en, prev, next, before, after) {
  const nl = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(nl);
  const oldSummary = summaryRows(prev,en,lines), i = lines.indexOf(oldSummary[0]);
  assert(i >= 0 && oldSummary.every((line,j) => line === lines[i+j]), "请检查型号指南的系列汇总表。");
  lines.splice(i,oldSummary.length,...summaryRows(next,en,lines));
  if (before) {
    const index = lines.indexOf(partRow(before));
    assert(index >= 0, "找不到原料号行。");
    lines.splice(index,1,...(after ? [partRow(after)] : []));
  } else {
    // If the operator adds a guide entry to the selector, update it in place.
    const existing = guideOnly.has(after.number)
      ? lines.findIndex(line => line.startsWith("| SF32LB") && rowNumber(line) === after.number) : -1;
    if (existing >= 0) {
      lines[existing] = partRow(after);
      return lines.join(nl);
    }
    const numbers = new Set(prev.orderingParts.map(x => x.number));
    const index = lines.findLastIndex(line => line.startsWith("| ") && numbers.has(line.split(" ")[1]));
    assert(index >= 0, "找不到系列表格。");
    lines.splice(index + 1, 0, partRow(after));
  }
  return lines.join(nl);
}
module.exports = {boot, slotLabel, verifyGuide, updateGuide};
