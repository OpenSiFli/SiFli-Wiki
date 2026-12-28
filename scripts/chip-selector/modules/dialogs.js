"use strict";
/** Product details, source methodology, and notices. */
function createDialogs(context) {
  const $ = context.$;
  const { DATA, catalog, formatters, ui } = context;

  const { peripheral, evaluate } = catalog;
  const { esc, icon, sourceName } = formatters;
  const sections = DATA.presentation?.sections;
  const showSection = name => !Array.isArray(sections) || sections.includes(name);
  function documentationLink(p) {
    return `<a class="resource-link" href="${esc(p.docs[context.i18n.language])}" target="_blank" rel="noopener noreferrer">${esc(sourceName(p))}${icon("ext")}</a>`;
  }
  const partsTable = (...args) => ui.partsTable(...args);
  let timer;
  function toast(text) {
    $("toast").textContent = text;
    context.i18n?.apply();
    $("toast").classList.add("show");
    clearTimeout(timer);
    timer = setTimeout(() => $("toast").classList.remove("show"), 2600);
  }
  function showDialog(kicker, html) {
    $("dialogKicker").textContent = kicker;
    $("dialogContent").innerHTML = html;
    if (!$("detailDialog").open) $("detailDialog").showModal();
    $("detailDialog").scrollTop = 0;
    context.i18n?.apply();
  }
  function details(id, number) {
    const p = DATA.products.find((p) => p.id === id);
    if (!p) return;
    const evaluated = showSection("parts") && evaluate(p);
    const part = p.orderingParts.find(x => x.number === number);
    const target = part ? { ...p, part } : p;
    const { textFor, detailSpecs, peripheralKeys } = context.config;
    const familyRows = context.config.detailSeries.map(item =>
      `<div><dt>${esc(textFor(item))}</dt><dd>${esc(context.config.seriesValue(item,p) ?? "不支持")}</dd></div>`
    ).join("");
    const detailGroups = showSection("counts") ? context.config.detailGroups : [];
    const rows = (showSection("specs") ? detailSpecs : [])
      .map(g => g.name === "外设" && !showSection("counts")
        ? {...g, specs:g.specs.filter(s => !peripheralKeys.includes(s.name))} : g)
      .filter(g => g.specs.length)
      .map(
        (g) =>
          `<tr class="group-row"><th colspan="2">${esc(textFor(g,"name"))}</th></tr>${g.specs
            .map((s) => {
              const v = ui.comparisonRaw(target, g.name, s.name);
              return /* HTML */ `<tr>
                <td>${esc(textFor(s,"name"))}</td>
                <td>${esc(v)}</td>
              </tr>`;
            })
            .join("")}`,
      )
      .join("");
    function counts(group) {
      return `<h3>${esc(textFor(group))}</h3><dl class="count-grid">${group.items.map(item => {
        const {key} = item;
        const value = formatters.countLabel(peripheral(p,key,part));
        return `<div data-count="${esc(key)}" title="${esc(textFor(item,"note"))}"><dt>${esc(textFor(item))}</dt><dd>${esc(value)}</dd></div>`;
      }).join("")}</dl>`;
    }
    const io = p.specs.外设;
    const builtin = {
      usb: (p.usb === "HS" ? "HS · 480 Mbit/s · 兼容 FS" : "FS · 12 Mbit/s") + " · " + io["USB 角色"],
      bluetooth: [catalog.protocol(p), p.specs.蓝牙.蓝牙模式].join(" · "),
      spi: [ui.comparisonRaw(target,"外设","SPI 时钟"), io["SPI 数据宽度"]].filter(Boolean).join(" · "),
      uart: io["UART 波特率"],
      i2c: io["I²C 模式与速率"],
      i2s: ui.comparisonRaw(target, "外设", "I²S 模式与格式"),
      sdmmc: io["SDMMC 时钟"] && io["SDMMC 时钟"] + " · SDIO 3.0 / eMMC 4.51",
      can: "CAN 2.0B · 1 Mbit/s · 不支持 CAN FD",
      adc: io["通用 ADC 分辨率"],
      debug: io.调试接口,
    };
    const controllers = {usb:"USB",spi:"SPI",uart:"UART",i2c:"I2C",i2s:"I2S",sdmmc:"SDIO",can:"CAN",adc:"ADC"};
    const facts = (showSection("facts") ? DATA.settings.facts : []).filter(f => f.enabled).map(f => {
      const key = f.builtin && controllers[f.key];
      const value = (!key || catalog.hasPeripheral(p,key,part)) && (f.values?.[p.id] || (f.builtin ? builtin[f.key] : null));
      return `<div><dt>${esc(textFor(f))}</dt><dd>${esc(value || "不支持")}</dd></div>`;
    });
    // Use verified English copies of the 52 and 57 hardware guides and the 57 EPD board page.
    const guideUrl = url => context.i18n.language === "en"
      ? url
        .replace(/^https:\/\/wiki\.sifli\.com\/hardware\/(SF32LB(?:52B-E-G-J|57x)-HW-Application\.html)(?=$|[?#])/, "https://wiki.sifli.com/en/hardware/$1")
        .replace(/^https:\/\/www\.sifli\.com\/zh\/products\/devkits\/sf32lb57-devkit-epd(?=$|[?#])/, "https://www.sifli.com/en/products/devkits/sf32lb57-devkit-epd")
      : url;
    const resources = p.resources.map(([label, url]) =>
      `<a class="resource-link" href="${esc(guideUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon("ext")}</a>`
    ).join("");
    showDialog(
      part ? "PART DETAILS" : "PRODUCT FAMILY",
      `<div class="detail-heading"><h2>${esc(number || p.name)}</h2>${part ? ui.selectedHtml(p,part) : ""}</div>
       <p>${part ? esc([p.name,part.packageDetail,formatters.voltageLabel(part),part.embedded].join(" · ")) : esc(p.summary)}</p>
       <p>依据 ${esc(sourceName(p))}。</p>
       ${familyRows ? `<h3>系列概览</h3><dl class="interface-facts family-parameters">${familyRows}</dl>` : ""}
       ${detailGroups.filter(g => g.quick).map(counts).join("")}
       ${facts.length ? `<h3>接口模式与速率</h3><dl class="interface-facts">${facts.join("")}</dl>` : ""}
       ${detailGroups.filter(g => !g.quick).map(counts).join("")}
       ${detailGroups.length ? "<p>数量为实例或标明的通道数。GPIO 按封装分别列值。手册未列出的外设按 0 计，功能按不支持处理。</p>" : ""}
       ${showSection("notes") && p.notes.length ? `<div class="notice">${p.notes.map(esc).join("<br>")}</div>` : ""}
       ${showSection("resources") ? `<h3>官方资料与开发资源</h3><div class="resource-grid">${documentationLink(p)}${resources}</div>` : ""}
       ${evaluated ? `<details ${part ? "" : "open"}><summary>完整料号 · ${evaluated.matches.length} / ${p.orderingParts.length} 个匹配 <span>+</span></summary>
       ${partsTable(p, evaluated.partStates, true, number)}</details>` : ""}
       ${rows ? `<details><summary>扩展参数 <span>+</span></summary>
       <div class="result-table-wrap"><table class="data-table"><tbody>${rows}</tbody></table></div></details>` : ""}`,
    );
  }
  function peripheralGuide() {
    const notes = DATA.help.peripherals;
    showDialog("PERIPHERALS", `<h2>外设与接口说明</h2>
      <dl class="interface-facts guide-facts">${notes.map(([k,v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      <p>引脚复用、合封存储和板级连接会影响可同时使用的接口数量。</p>`);
  }
  function sources() {
    showDialog(
      "DATA & METHODOLOGY",
      `<h2>数据与口径</h2><p>资料整理于 ${DATA.date}</p><h3>筛选口径</h3><ul><li>系列筛选可区分 SF32LB52x / 52X、57x / 57X，订购表中完整料号逐行保留。</li><li>稳压筛选按系统电源输入判断，不含锂电池型号。即使工作电压范围覆盖 3.3 V，也要单独核对开机电压和其他电源域。</li><li>存储通过滑块仅设置最小容量，达到下限的料号会显示，0 表示不限。SRAM 单位 KB，NOR Flash 和 PSRAM 默认 MB，可切换 Mbit，8 Mbit = 1 MB。筛选容量仅统计合封存储，0 表示该订购行未列合封该类存储，不表示无法外接。</li><li>封装、供电、NOR Flash、PSRAM、GPIO 和外设数量在同一料号上联合判断。GPIO 采用离散封装数量，部分封装还含仅输出引脚，这些引脚不计入 GPIO 数量，也不作为筛选项。</li><li>具体封装按名称、尺寸、厚度和引脚间距分别列出。外设仅保留数量下限，默认 0 表示不限，设置为 2 时显示数量 ≥ 2 的料号。外设控制器、ADC 转换器实例与音频通路独立列出。仅匹配手册明确支持的功能。</li><li>引脚复用、合封存储和板级连接会影响可同时使用的接口数量。</li><li>SRAM 为不同系统分项总和，未重复计算共享 TCM。55x 的 1312 KB SRAM 与另列的 96 KB 专用 TCM 分开。</li></ul><h3>官方资料与开发资源</h3><div class="resource-grid">${DATA.products.map(documentationLink).join("")}</div>${DATA.sources.map((s) => `<div class="source-card"><a href="${esc(context.i18n.language === "en" && s.enUrl || s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)} ↗</a><p>${esc(s.scope)}</p></div>`).join("")}<h3>本地保存与分享</h3><p>筛选和对比保存在当前浏览器本地。页面没有服务端上传、询价、库存或生命周期接口。离线分享时发送同一 HTML 文件和条件码。CSV 导出逐料号列出容量、外设数量和系列资料链接。</p><h3>导入选型条件</h3><textarea id="importValue" aria-label="粘贴分享链接或条件码" placeholder="粘贴链接、s= 开头的条件码或 JSON"></textarea><button class="button primary" id="importState">恢复这组选型条件</button>`,
    );
  }
  const helpTexts = DATA.help.topics;

  return { toast, showDialog, details, sources, peripheralGuide, helpTexts };
}
module.exports = { createDialogs };
