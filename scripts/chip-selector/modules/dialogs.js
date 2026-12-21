"use strict";
/** Product details, source methodology, and notices. */
function createDialogs(context) {
  const $ = context.$;
  const { DATA, catalog, formatters, ui } = context;

  const { peripheral, evaluate } = catalog;
  const { esc, icon } = formatters;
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
    const evaluated = evaluate(p);
    const part = p.orderingParts.find(x => x.number === number);
    const target = part ? { ...p, part } : p;
    const rows = DATA.categories
      .map(
        (g) =>
          `<tr class="group-row"><th colspan="2">${esc(g.name)}</th></tr>${g.specs
            .map((s) => {
              const v = ui.comparisonRaw(target, g.name, s.name);
              return /* HTML */ `<tr>
                <td>${esc(s.name)}</td>
                <td>
                  ${v === null
                    ? '<span class="unknown-cell">待确认 · 未录入</span>'
                    : esc(v)}
                </td>
              </tr>`;
            })
            .join("")}`,
      )
      .join("");
    const [common, ...extra] = context.config.peripheralGroups;
    function counts({ title, items }) {
      return `<h3>${esc(title)}</h3><dl class="count-grid">${items.map(({key,label,note}) => {
        const value = [].concat(peripheral(p,key,part)).map(n => n ?? "待确认").join(" / ");
        return `<div data-count="${key}" class="${value.includes("待确认") ? "unconfirmed" : ""}" title="${esc(note)}"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;
      }).join("")}</dl>`;
    }
    const io = p.specs.外设;
    const facts = [
      ["USB 2.0", (p.usb === "HS" ? "HS · 480 Mbit/s · 兼容 FS" : "FS · 12 Mbit/s") + " · " + io["USB 角色"]],
      ["蓝牙", [catalog.protocol(p), p.specs.蓝牙.蓝牙模式].join(" · ")],
      ["SPI", [ui.comparisonRaw(target,"外设","SPI 时钟"), io["SPI 数据宽度"]].join(" · ")],
      ["UART", io["UART 波特率"]],
      ["I²C", io["I²C 模式与速率"]],
      ["I²S", ui.comparisonRaw(target, "外设", "I²S 模式与格式")],
      ["SDMMC", io["SDMMC 时钟"] + " · SDIO 3.0 / eMMC 4.51"],
      ["CAN", peripheral(p,"CAN",part) ? "CAN 2.0B · 1 Mbit/s · 不支持 CAN FD" : "待确认"],
      ["SAR ADC", io["通用 ADC 分辨率"]],
      ["调试接口", io.调试接口],
    ];
    const resources = p.resources.map(([label, url]) =>
      `<a class="resource-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon("ext")}</a>`
    ).join("");
    showDialog(
      part ? "PART DETAILS" : "PRODUCT FAMILY",
      `<div class="detail-heading"><h2>${esc(number || p.name)}</h2>${part ? ui.selectedHtml(p,part) : ""}</div>
       <p>${part ? esc([p.name,part.packageDetail,formatters.voltageLabel(part),part.embedded].join(" · ")) : esc(p.summary)}</p>
       <p>${esc(part?.wiki ? "Wiki 补充，订购信息待确认" : p.partDataNote)}${!part && p.orderingParts.some(x => x.wiki) ? " Wiki 补充料号需另行核实订购信息。" : ""}</p>
       ${counts(common)}
       <h3>接口模式与速率</h3>
       <dl class="interface-facts">${facts.map(([label,value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>
       <p class="detail-reference">接口速率依据 · ${esc(io["接口速率依据"])}<br>蓝牙版本 · ${esc(p.specs.蓝牙.版本依据)}</p>
       ${extra.map(counts).join("")}
       <p>数量为实例或标明的通道数。GPIO 按封装分别列值。未知数量未换算为 0。</p>
       <div class="notice">${p.notes.map(esc).join("<br>")}</div>
       <h3>官方资料与开发资源</h3><div class="resource-grid">${resources}</div>
       <details ${part ? "" : "open"}><summary>完整料号 · ${evaluated.matches.length} / ${p.orderingParts.length} 个匹配 <span>+</span></summary>
       ${partsTable(p, evaluated.partStates, true, number)}</details>
       <details><summary>扩展参数 <span>+</span></summary>
       <p>推屏帧率和部分功耗沿用旧版选型资料，请核对测试条件。</p>
       <div class="result-table-wrap"><table class="data-table"><tbody>${rows}</tbody></table></div></details>`,
    );
  }
  function peripheralGuide() {
    const notes = [
      ["USB", "FS USB 为全速（12 Mbit/s），HS USB 为高速（480 Mbit/s）。两者按最高速率分别计数。58x 的单路 HS 兼容 FS，55x 仅支持设备模式。"],
      ["SPI / UART", "SPI 支持主从模式和全双工，按通用控制器统计。UART 用于异步串行通信。时钟和波特率按规格书常用接口速率表列出。"],
      ["I²C / I²S / PDM", "I²C 用于控制外设，不同地址的器件可共用总线。I²S 传输数字音频，主设备提供时钟，从设备接收时钟。PDM 是独立的麦克风接口。"],
      ["CAN / CAN FD", "56x、57x/X 和 58x 的 CAN 支持 2.0B，最高 1 Mbit/s，不支持 CAN FD。当前资料未列独立的 I3C、LIN 控制器。"],
      ["SD / SDIO / eMMC", "SD、SDIO 和 eMMC 共用控制器，按控制器计数。"],
      ["GPIO / SWD", "GPIO 按封装列出，不含仅输出的 GPO。SWD 是芯片调试接口，J-Link 是外部调试器。"],
      ["ADC / PWM", "SAR ADC 的通道数包含内部通道。专用 PWM 模块与定时器的 PWM 输出分开统计。"],
    ];
    showDialog("PERIPHERALS", `<h2>外设与接口说明</h2>
      <dl class="interface-facts guide-facts">${notes.map(([k,v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      <p>外设数量表示硬件能力。引脚复用、合封占用、板级连接以及并发使用约束仍需验证。</p>`);
  }
  function sources() {
    showDialog(
      "DATA & METHODOLOGY",
      `<h2>数据与口径</h2><p>资料整理于 ${DATA.date}</p><p>标有“Wiki 补充”的料号见型号指南，未列入对应版本订购表，订货前请核实。</p><h3>筛选口径</h3><ul><li>系列筛选可区分 SF32LB52x / 52X、57x / 57X，订购表中完整料号逐行保留。</li><li>稳压筛选按系统电源输入判断，不含锂电池型号。即使工作电压范围覆盖 3.3 V，也要单独核对开机电压和其他电源域。</li><li>存储通过滑块仅设置最小容量，达到下限的料号会显示，0 表示不限。SRAM 单位 KB，NOR Flash 和 PSRAM 默认 MB，可切换 Mbit，8 Mbit = 1 MB。筛选容量仅统计合封存储，0 表示该订购行未列合封该类存储，不表示无法外接。</li><li>封装、供电、NOR Flash、PSRAM、GPIO 和外设数量在同一料号上联合判断。GPIO 采用离散封装数量，部分封装还含仅输出引脚，这些引脚不计入 GPIO 数量，也不作为筛选项。</li><li>具体封装按名称、尺寸、厚度和引脚间距分别列出。外设仅保留数量下限，默认 0 表示不限，设置为 2 时显示数量 ≥ 2 的料号。外设控制器、ADC 转换器实例与音频通路独立列出。未知数量保留为空。勾选包含待确认后会单独标记，不能作为已经满足的配置。</li><li>外设数量表示硬件能力。引脚复用、合封占用、板级连接以及并发使用约束仍需验证。</li><li>SRAM 为不同系统分项总和，未重复计算共享 TCM。55x 的 1312 KB SRAM 与另列的 96 KB 专用 TCM 分开。</li><li>DS5202、DS5701 和 DS5702 为草稿版。存储及外设以外的扩展参数仍保留原选型资料口径，资料冲突在系列详情单独提示。</li></ul><h3>官方资料与开发资源</h3>${DATA.sources.map((s) => `<div class="source-card"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)} ↗</a><p>${esc(s.scope)}</p></div>`).join("")}<h3>本地保存与分享</h3><p>筛选和对比保存在当前浏览器本地。页面没有服务端上传、询价、库存或生命周期接口。离线分享时发送同一 HTML 文件和条件码。CSV 导出逐料号列出容量、外设数量与规格书页码。</p><h3>导入选型条件</h3><textarea id="importValue" aria-label="粘贴分享链接或条件码" placeholder="粘贴链接、s= 开头的条件码或 JSON"></textarea><button class="button primary" id="importState">恢复这组选型条件</button>`,
    );
  }
  const helpTexts = {
    bluetooth: [
      "蓝牙版本说明",
      "双模支持经典蓝牙 BR/EDR 和低功耗蓝牙 BLE。55x 仅支持 BLE 5.2。其余系列的规格书标称双模 6.3，列有 LE Audio。52x/X 采用较新的英文 DS5201 V2.5.7 和 DS5202 V0.2.7，较早的中文 V2.5.5 和 V0.2.6 标为 5.3。请按 SDK、协议栈和对端设备核对具体功能，版本号不代表整机认证。",
    ],
    coremark: [
      "CoreMark 公开值",
      "采用官网系列概述值，55x 按规格书双核 965 + 193 合计。不同处理器、频率、编译选项与测试条件会影响分数，该数值用于系列初筛，不能替代目标应用测试。",
    ],
    sram: [
      "SRAM 的合计口径",
      "显示的是参数表已列 SRAM 分项的算术合计。例如 52 系列为 512 + 64 = 576 KB。不同核的内存不等于单核可连续分配的空间。55 系列为 1088 + 224 = 1312 KB SRAM，另有 96 KB 专用 TCM，共享 TCM 未重复统计。",
    ],
    psram: [
      "合封 PSRAM 最小容量",
      "默认 MB，可切换 Mbit，8 Mbit = 1 MB。按同一料号订购表中的合封存储匹配，外接容量未计入。",
    ],
  };

  return { toast, showDialog, details, sources, peripheralGuide, helpTexts };
}
module.exports = { createDialogs };
