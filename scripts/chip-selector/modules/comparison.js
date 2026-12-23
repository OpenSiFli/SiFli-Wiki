"use strict";
/** Comparison field definitions and table rendering. */
function createComparison(context) {
  const $ = context.$;
  const { catalog, store, formatters } = context;
  const { compareCounts, compareSpecs, textFor, groupLabel } = context.config;

  const { raw, normal, memory, peripheral, selection } = catalog;
  const { esc, sourceName, capacity, voltageLabel, countLabel } = formatters;
  function comparisonRaw(p, g, k) {
    if (!catalog.specSupported(p,g,k,p.part))
      return ["PWM","DCMI"].includes(k) ? "0" : "不支持";
    if (p.part) {
      if (g === "封装" && k === "封装") return p.part.packageDetail;
      if (g === "电源管理" && k === "供电电压") return voltageLabel(p.part);
      if (g === "存储" && k === "合封PSRAM容量")
        return capacity(p.part.psramMbit);
      if (g === "存储" && k === "合封Flash容量")
        return capacity(p.part.norFlashMbit);
      if (g === "外设" && k === "I²S 模式与格式" && p.part.i2sNote) {
        const note = p.part.i2sNote;
        if (/TDM|时分复用/i.test(note)) return note;
        return note + (p.i2sTdm ? " · 支持 TDM" : " · 不支持 TDM");
      }
      if (g === "外设" && k === "SPI 时钟" && p.part.spiClock) return p.part.spiClock;
      if (g === "图形" && k === "显示接口") return catalog.displayFor(p, p.part) || "不支持";
    }
    const value = raw(p, g, k);
    if (g === "外设") {
      // Preserve documented PWM and DCMI modes, but use the current count for numeric entries.
      const numeric = ["PWM", "DCMI"].includes(k) && (value == null || value === "-" || /^\d+$/.test(value));
      if (numeric || configurableCount(k) || Object.hasOwn(p.part?.peripheralCounts ?? {}, k))
        return countLabel(peripheral(p, k, p.part));
    }
    return value == null || value === "" || value === "-" ? "不支持" : value;
  }
  function configurableCount(name) {
    return context.config.peripheralKeys.includes(name) && !["USB", "PWM", "DCMI"].includes(name);
  }
  function allRows() {
    return [
      {
        group: "料号与存储",
        name: "完整料号",
        get: (p) => p.part?.number ?? p.name,
      },
      {
        group: "料号与存储",
        name: "所属系列",
        get: (p) => p.seriesName ?? p.name,
      },
      {
        group: "料号与存储",
        name: "封装规格",
        get: (p) => p.part?.packageDetail ?? null,
      },
      {
        group: "料号与存储",
        name: "供电电压",
        get: (p) => (p.part ? voltageLabel(p.part) : null),
      },
      {
        group: "料号与存储",
        name: "SRAM 分项合计（KB）",
        get: (p) => String(memory(p)),
      },
      {
        group: "料号与存储",
        name: "NOR Flash 合封容量",
        get: (p) => (p.part ? capacity(p.part.norFlashMbit) : null),
      },
      {
        group: "料号与存储",
        name: "PSRAM 合封容量",
        get: (p) => (p.part ? capacity(p.part.psramMbit) : null),
      },
      ...(compareCounts.some(x => x.key === "GPIO") ? [{
        group: "料号与存储",
        name: "GPIO 数量",
        get: (p) => countLabel(peripheral(p, "GPIO", p.part)),
      }] : []),
      {
        group: "料号与存储",
        name: "合封原文",
        get: (p) => p.part?.embedded ?? null,
      },
      {
        group: "系列概览",
        name: "CoreMark 公开值",
        get: (p) => p.coremark == null ? null : String(p.coremark),
      },
      { group: "系列概览", name: "处理器核心数", get: (p) => String(p.cores) },
      ...context.config.compareSeries.map(item=>({
        group:"系列概览",key:item.key,name:textFor(item),get:p=>context.config.seriesValue(item,p) ?? "不支持",
      })),
      {
        group: "系列概览",
        name: "资料依据",
        get: sourceName,
      },
      ...compareCounts.map((x) => ({
        group: "外设数量",
        key: x.key,
        name: textFor(x),
        get: (p) => countLabel(peripheral(p, x.key, p.part)),
      })),
      ...compareSpecs.flatMap((g) =>
        g.specs.map((s) => ({
          group: g.name,
          key: s.name,
          name: textFor(s,"name"),
          get: (p) => comparisonRaw(p, g.name, s.name),
        })),
      ),
      {
        group: "资料与核对",
        name: "参数说明",
        get: (p) => p.notes.map(note => context.i18n.t(note)).join("\n"),
      },
      { group: "资料与核对", name: "产品资料", link: true, get: (p) => p.docs[context.i18n.language] },
    ];
  }

  // Show the common buses next to the protocol, before the full controller list.
  const connectionFields = [
    ["蓝牙", "协议"], ["蓝牙", "蓝牙模式"],
    ["外设数量", "I2C"], ["外设", "I²C 模式与速率"],
    ["外设数量", "I2S"], ["外设", "I²S 模式与格式"],
    ...["UART", "SPI", "PDM", "CAN", "SDIO"].map(name => ["外设数量", name]),
    ["外设数量", "USBFS"], ["外设数量", "USBHS"], ["外设", "USB 角色"],
    ["外设", "UART 波特率"], ["外设", "SPI 时钟"], ["外设", "SPI 数据宽度"],
    ["外设", "SDMMC 时钟"], ["外设", "调试接口"], ["图形", "显示接口"],
  ];
  function visibleRows() {
    let rows = allRows();
    const category = store.state.category;
    if (category === "重点参数" || category === "蓝牙与接口") {
      const links = connectionFields.map(([group, name]) =>
        rows.find(r => r.group === group && r.key === name)).filter(Boolean);
      const summary = links.map(r => ({...r, group: "蓝牙与接口"}));
      if (category === "蓝牙与接口") rows = summary;
      else rows = [
        ...rows.filter(r => r.group === "料号与存储"),
        ...summary,
        ...rows.filter(r => !links.includes(r) && (
          ["系列概览", "外设数量", "资料与核对"].includes(r.group) ||
          ["大核", "小核", "SRAM", "GPU", "推屏帧率"].includes(r.key)
        )),
      ];
    } else if (category === "全部参数") {
      rows = rows.filter(r => r.group !== "外设" || !configurableCount(r.key));
    } else rows = rows.filter(r => r.group === category);
    const ps = selection();
    if (store.state.diffOnly)
      rows = rows.filter(
        (r) => new Set(ps.map((p) => normal(r.get(p) ?? "—"))).size > 1,
      );
    return rows;
  }
  function cellContent(row, p) {
    const value = row.get(p);
    if (row.link) {
      const label = sourceName(p);
      return `<a href="${esc(value)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
    }
    return esc(value ?? "—");
  }
  function renderCompare() {
    const ps = selection();
    const rows = visibleRows();
    let group = "";
    const body = rows
      .map((row) => {
        const values = ps.map((p) => row.get(p));
        const diff = new Set(values.map((v) => normal(v ?? "—"))).size > 1;
        let heading = "";
        if (group !== row.group) {
          group = row.group;
          heading = `<tr class="group-row"><th colspan="${ps.length + 1}">${esc(groupLabel(group))}</th></tr>`;
        }
        return `${heading}<tr><td>${esc(row.name)}</td>${ps.map(p => `<td class="${diff ? "changed" : ""}">${cellContent(row,p)}</td>`).join("")}</tr>`;
      })
      .join("");
    $("compareHint").textContent =
      `${ps.length} 个料号 · 当前显示 ${rows.length} 项 · 浅蓝色标出差异`;
    $("compareTable").innerHTML =
      `<table class="data-table compare-table"><thead><tr><th>参数 / 条件</th>${ps.map((p) => `<th>${esc(p.name)}<span class="source-line">${esc(p.seriesName)}</span><button class="remove-compare" data-remove-selected="${p.id}">从对比移除 ×</button></th>`).join("")}</tr></thead><tbody>${body || `<tr><td colspan="${ps.length + 1}">当前分组没有可显示的差异项。</td></tr>`}</tbody></table>`;
    context.i18n?.apply();
  }

  return { comparisonRaw, allRows, visibleRows, renderCompare, cellContent };
}
module.exports = { createComparison };
