"use strict";
/** Product details, source methodology, and notices. */
function createDialogs(context) {
  const $ = context.$;
  const { DATA, catalog, store, formatters, ui } = context;

  const { raw, peripheral, evaluate } = catalog;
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
    const peripheralRows = DATA.peripherals
      .map(({ key, label, note }) => {
        const n = peripheral(p, key, part);
        return /* HTML */ `<tr>
          <td>${esc(label)}<span class="source-line">${esc(note)}</span></td>
          <td>
            ${Array.isArray(n)
              ? n.map((x) => x ?? "待确认").join(" / ")
              : (n ?? "待确认")}
          </td>
        </tr>`;
      })
      .join("");
    showDialog(
      "PRODUCT FAMILY & PART NUMBERS",
      `<h2>${esc(number || p.name)}</h2>
       <p>${esc(p.name)} · ${esc(p.summary)}</p>
       <dl class="bus-summary">
         <dt>蓝牙</dt><dd>${esc(catalog.protocol(p))} · ${esc(p.specs.蓝牙.蓝牙模式)}<span class="source-line">${esc(p.specs.蓝牙.版本依据)}</span></dd>
         ${["I2C", "I2S"].map((key,i) => {
           const label = i ? "I²S" : "I²C";
           const count = peripheral(p, key, part);
           return `<dt>${label} × ${[].concat(count).join(" / ")}</dt><dd>${esc(p.specs.外设[i ? "I²S 模式与格式" : "I²C 模式与速率"])}</dd>`;
         }).join("")}
       </dl>
       <p>${esc(part?.wiki ? "Wiki 补充，订购信息待确认" : p.partDataNote)}${!part && p.orderingParts.some(x => x.wiki) ? " Wiki 补充料号需另行核实订购信息。" : ""}</p>
       <div class="resource-grid">${p.resources.map(([label, url]) => `<a class="resource-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon("ext")}</a>`).join("")}</div>
       <h3>完整料号 · ${evaluated.matches.length} / ${p.orderingParts.length} 个匹配</h3>
       ${partsTable(p, evaluated.partStates, true, number)}
       <div class="notice">${p.notes.map(esc).join("<br>")}</div>
       <h3>外设数量</h3>
       <p>数量为实例或标明的通道数。GPIO 按封装分别列值。未知数量未换算为 0。</p>
       <div class="result-table-wrap"><table class="data-table"><thead><tr><th>外设 / 统计口径</th><th>数量 / 封装选项</th></tr></thead><tbody>${peripheralRows}</tbody></table></div>
       <h3>扩展参数</h3>
       <p>推屏帧率和部分功耗沿用旧版选型资料，请核对测试条件。</p>
       <div class="result-table-wrap"><table class="data-table"><tbody>${rows}</tbody></table></div>`,
    );
  }
  function sources() {
    showDialog(
      "DATA & METHODOLOGY",
      `<h2>数据与口径</h2><p>资料整理于 ${DATA.date}</p><p>标有“Wiki 补充”的料号见型号指南，未列入对应版本订购表，订货前请核实。</p><h3>筛选口径</h3><ul><li>系列筛选可区分 SF32LB52x / 52X、57x / 57X，订购表中完整料号逐行保留。</li><li>稳压筛选按系统电源输入判断，不含锂电池型号。即使工作电压范围覆盖 3.3 V，也要单独核对开机电压和其他电源域。</li><li>存储通过滑块仅设置最小容量，达到下限的料号会显示，0 表示不限。SRAM 单位 KB，NOR Flash 和 PSRAM 默认 MB，可切换 Mbit，8 Mbit = 1 MB。筛选容量仅统计合封存储，0 表示该订购行未列合封该类存储，不表示无法外接。</li><li>封装、供电、NOR Flash、PSRAM、GPIO 和外设数量在同一料号上联合判断。GPIO 采用离散封装数量，部分封装还含仅输出引脚，这些引脚不计入 GPIO 数量，也不作为筛选项。</li><li>具体封装按名称、尺寸、厚度和引脚间距分别列出。外设仅保留数量下限，默认 0 表示不限，设置为 2 时显示数量 ≥ 2 的料号。外设控制器、ADC 转换器实例与音频通路独立列出。未知数量保留为空。勾选包含待确认后会单独标记，不能作为已经满足的配置。</li><li>外设数量表示硬件能力。引脚复用、合封占用、板级连接以及并发使用约束仍需验证。</li><li>SRAM 为不同系统分项总和，未重复计算共享 TCM。55x 的 1312 KB SRAM 与另列的 96 KB 专用 TCM 分开。</li><li>DS5202、DS5701 和 DS5702 为草稿版。存储及外设以外的扩展参数仍保留原选型资料口径，资料冲突在系列详情单独提示。</li></ul><h3>官方资料与开发资源</h3>${DATA.sources.map((s) => `<div class="source-card"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)} ↗</a><p>${esc(s.scope)}</p></div>`).join("")}<h3>本地保存与分享</h3><p>筛选和对比保存在当前浏览器本地。页面没有服务端上传、询价、库存或生命周期接口。离线分享时发送同一 HTML 文件和条件码。CSV 导出逐料号列出容量、外设数量与规格书页码。</p><h3>导入选型条件</h3><textarea id="importValue" aria-label="粘贴分享链接或条件码" placeholder="粘贴链接、s= 开头的条件码或 JSON"></textarea><button class="button primary" id="importState">恢复这组选型条件</button>`,
    );
  }
  const helpTexts = {
    buses: [
      "I²C / I²S 选型说明",
      "I²C 是双线控制总线，用于连接传感器等器件。不同地址的设备可以共用一个控制器。各系列支持主从模式、DMA 和最高 3.4 Mbit/s。I²S 传输数字音频，主设备提供时钟，从设备接收时钟。各系列支持全双工和最高 24 位 PCM。55x 和 58x 仅支持主模式，57x/X 另支持 TDM。数量按控制器统计，使用前请核对引脚复用。",
    ],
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

  return { toast, showDialog, details, sources, helpTexts };
}
module.exports = { createDialogs };
