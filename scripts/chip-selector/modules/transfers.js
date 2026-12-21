"use strict";
/** CSV, print, clipboard sharing, and compatible condition imports. */
function createTransfers(context) {
  const $ = context.$;
  const { DATA, config, catalog, store, formatters, ui } = context;
  const { peripheralKeys, labels } = config;
  const { memory, peripheral, results, selection } = catalog;
  const { esc, voltageLabel, sourceName } = formatters;
  const activeKeys = () => config.activeKeys(store.state.filters);
  const toast = (...args) => ui.toast(...args),
    showDialog = (...args) => ui.showDialog(...args),
    optionLabel = (...args) => ui.optionLabel(...args),
    allRows = () => ui.allRows(),
    visibleRows = () => ui.visibleRows();
  function download(text, name) {
    const url = URL.createObjectURL(
      new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = context.i18n?.t(name) ?? name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function csvValue(value) {
    let s = context.i18n?.t(value ?? "待确认") ?? String(value ?? "待确认");
    if (/^[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  const makeCsv = (rows) =>
    rows.map((row) => row.map(csvValue).join(",")).join("\r\n");
  function filterDescription() {
    const keys = activeKeys();
    if (store.state.filters.includeUnknown) keys.push("includeUnknown");
    return keys.length
      ? keys.map((k) => k === "includeUnknown" ? labels[k] : labels[k] + " " + optionLabel(k)).join(" / ")
      : "全部系列";
  }
  function exportResults() {
    const rs = results();
    if (!rs.length) {
      toast("当前没有结果可导出");
      return;
    }
    const rows = [
      ["思澈芯片逐料号筛选结果", "整理日期", DATA.date],
      ["筛选条件", filterDescription()],
      ["说明", "容量为合封存储，各类外设为实例或指定通道数，未知值需复核"],
      [
        "系列",
        "完整料号",
        "料号来源",
        "状态",
        "待确认条件",
        "封装",
        "电压_V",
        "SRAM_KB",
        "NOR_Flash_MB",
        "PSRAM_MB",
        "NOR_Flash_Mbit",
        "PSRAM_Mbit",
        "蓝牙版本",
        "蓝牙模式",
        "版本依据",
        "USB 角色",
        "UART 波特率",
        "SPI 时钟",
        "SPI 数据宽度",
        "SDMMC 时钟",
        "接口速率依据",
        "通用 ADC 分辨率",
        "调试接口",
        "I²C 模式与速率",
        "I²S 模式与格式",
        "显示接口",
        ...DATA.peripherals.map((x) => x.label),
        "合封描述",
        "规格书",
        "版本",
        "订购表页码",
        "PDF页码",
        "规格书链接",
        "料号来源链接",
      ],
      ...rs.flatMap(({ p, matches }) =>
        matches.map(({ part: x, unknown }) => [
          p.name,
          x.number,
          x.wiki ? "Wiki 补充，订购信息待确认" : "规格书订购表",
          unknown.length ? "含待确认" : "匹配",
          unknown.map((k) => labels[k] || k).join("、"),
          x.packageDetail,
          voltageLabel(x),
          memory(p),
          x.norFlashMbit / 8,
          x.psramMbit / 8,
          x.norFlashMbit,
          x.psramMbit,
          p.btVersion,
          p.specs.蓝牙.蓝牙模式,
          p.specs.蓝牙.版本依据,
          p.specs.外设["USB 角色"],
          p.specs.外设["UART 波特率"],
          x.spiClock ?? p.specs.外设["SPI 时钟"],
          p.specs.外设["SPI 数据宽度"],
          p.specs.外设["SDMMC 时钟"],
          p.specs.外设["接口速率依据"],
          p.specs.外设["通用 ADC 分辨率"],
          p.specs.外设["调试接口"],
          p.specs.外设["I²C 模式与速率"],
          x.i2sNote ?? p.specs.外设["I²S 模式与格式"],
          catalog.displayFor(p, x),
          ...peripheralKeys.map((k) => peripheral(p, k, x)),
          x.embedded,
          p.datasheet.code,
          p.datasheet.version,
          x.wiki ? "" : p.datasheet.page,
          x.wiki ? "" : p.datasheet.pdfPage,
          p.datasheet.url,
          x.wiki ? DATA.sources.find(s => s.id === "guide").url : p.datasheet.url + "#page=" + p.datasheet.pdfPage,
        ]),
      ),
    ];
    download(makeCsv(rows), "思澈芯片逐料号筛选结果.csv");
    toast(`已导出 ${rows.length - 4} 个匹配料号`);
  }
  function exportComparison() {
    const ps = selection();
    if (ps.length < 2) return;
    const rows = [
      ["思澈料号完整对比", ...ps.map((p) => p.name)],
      ["数据整理日期", ...ps.map(() => DATA.date)],
      [
        "注意",
        ...ps.map(
          () =>
            "封装、合封存储、供电和 GPIO 按料号列出。外设与显示接口优先使用料号数据，未单列时采用系列规格。功耗需结合测试条件核对。",
        ),
      ],
      ["分组 / 参数", ...ps.map((p) => p.name)],
      ...allRows().map((row) => [
        row.group + " / " + row.name,
        ...ps.map((p) => row.get(p)),
      ]),
    ];
    download(makeCsv(rows), "思澈芯片完整对比.csv");
    toast("已导出全部参数与来源说明");
  }
  function printComparison() {
    const ps = selection();
    if (ps.length < 2) return;
    let group = "";
    // Selected parts may come from different filters. Print their own supplies and sources.
    const headers = ps.map(p =>
      `<th><strong>${esc(p.name)}</strong><br>${esc(p.seriesName)} · ${esc(voltageLabel(p.part))}<br>${esc(sourceName(p))}</th>`
    ).join("");
    $("printReport").innerHTML =
      `<h1>思澈芯片选型比较</h1><p>资料整理日期 ${DATA.date} · ${esc(store.state.category)}${store.state.diffOnly ? " · 只看差异" : ""}</p><p>封装、合封存储、供电和 GPIO 按料号列出。外设与显示接口优先使用料号数据，未单列时采用系列规格。功耗需结合测试条件核对。</p><table><thead><tr><th>参数 / 条件</th>${headers}</tr></thead><tbody>${visibleRows()
        .map((row) => {
          let title = "";
          if (group !== row.group) {
            group = row.group;
            title = `<tr class="print-group"><th colspan="${ps.length + 1}">${esc(group)}</th></tr>`;
          }
          return (
            title +
            `<tr><td>${esc(row.name)}</td>${ps.map((p) => `<td>${ui.cellContent(row,p)}</td>`).join("")}</tr>`
          );
        })
        .join(
          "",
        )}</tbody></table><p>SRAM 为已列分项合计。打印内容遵循当前参数分组和差异选项。</p>`;
    context.i18n?.apply();
    window.print();
  }
  function sharePayload() {
    return JSON.stringify({
      schema: 4,
      selectionType: "part",
      layoutVersion: 4,
      filters: store.state.filters,
      selected: store.state.selected,
      sort: store.state.sort,
      view: store.state.view,
      diffOnly: store.state.diffOnly,
      category: store.state.category,
      compareOpen: store.state.compareOpen,
    });
  }
  async function share() {
    const code = "s=" + encodeURIComponent(sharePayload());
    const isFile = location.protocol === "file:";
    const url = new URL(location.href);
    url.searchParams.delete("embed");
    url.hash = code;
    const text = isFile ? code : url.href;
    if (!isFile) history.replaceState(null, "", "#" + code);
    try {
      await navigator.clipboard.writeText(text);
      toast(isFile ? "条件码已复制，可在“数据与口径”中恢复" : "选型链接已复制");
    } catch {
      showDialog(
        "SHARE YOUR SELECTION",
        `<h2>分享这组选型条件</h2><p>${isFile ? "将此条件码和同一 HTML 文件发给同事。对方可通过“数据与口径”中的导入入口恢复。" : "复制以下链接分享当前筛选与对比清单。"}</p><textarea id="shareValue" readonly aria-label="选型分享内容">${esc(text)}</textarea>`,
      );
      $("shareValue").select();
    }
  }
  function importState() {
    try {
      let text = $("importValue").value.trim();
      if (text.includes("#s=")) text = text.split("#s=")[1];
      else if (text.startsWith("s=")) text = text.slice(2);
      if (!text.startsWith("{")) text = decodeURIComponent(text);
      const input = JSON.parse(text);
      if (!input.schema && input.filters && !input.filters.memoryUnit)
        input.filters.memoryUnit = "Mbit";
      if (!input.filters || typeof input.filters !== "object")
        throw new Error("invalid");
      store.state = store.sanitize(input);
      $("detailDialog").close();
      ui.render();
      toast("已恢复分享的筛选与对比条件");
    } catch {
      toast("条件码格式无效，请复制完整内容重试");
    }
  }

  return {
    csvValue,
    makeCsv,
    exportResults,
    exportComparison,
    printComparison,
    sharePayload,
    share,
    importState,
  };
}
module.exports = { createTransfers };
