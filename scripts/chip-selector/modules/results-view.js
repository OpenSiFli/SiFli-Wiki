"use strict";
/** List/card HTML, filter controls, and selection tray. */
function createResultsView(context) {
  const $ = context.$;
  const { config, catalog, store, formatters } = context;
  const {
    MAX_COMPARE,
    memoryKeys,
    peripheralFilterKeys,
    numericKeys,
    filterKeys,
    labelFor,
  } = config;
  const { memory, results, selection, isCapacity, sliderStep, memoryLimit } =
    catalog;
  const { esc, icon, format, capacity, voltageLabel } = formatters;
  function selectedHtml(p, part) {
    return /* HTML */ `<label class="select-product"
      ><input
        type="checkbox"
        data-select="${esc(part.number)}"
        aria-label="将 ${esc(part.number)} 加入对比"
        ${store.state.selected.includes(part.number) ? "checked" : ""}
      />加入对比</label
    >`;
  }
  function detailButton(p, x) {
    return `<button type="button" class="part-detail" data-detail="${p.id}" aria-label="查看 ${esc(x.number)} 详情">详情 ${icon("arrow")}</button>`;
  }
  function partsTable(p, states, showAll = false, focus) {
    return /* HTML */ `<div class="result-table-wrap">
      <table class="data-table parts-table">
        <thead>
          <tr>
            <th>完整料号</th>
            <th>封装 / 电压</th>
            <th>NOR Flash</th>
            <th>PSRAM</th>
            <th>操作</th>
            ${showAll ? "<th>当前条件</th>" : ""}
          </tr>
        </thead>
        <tbody>
          ${states
            .map(
              ({ part: x, visible, unknown }) =>
                `<tr data-part="${esc(x.number)}" class="${x.number === focus ? "focused-part" : showAll && !visible ? "part-excluded" : ""}"><td><b>${esc(x.number)}</b>${showAll ? `<span class="source-line">${esc(x.embedded)}</span>` : ""}</td><td>${esc(x.packageDetail)}<span class="source-line">${esc(voltageLabel(x))}</span></td><td>${capacity(x.norFlashMbit)}</td><td>${capacity(x.psramMbit)}</td><td><div class="row-actions">${detailButton(p,x)}${selectedHtml(p, x)}</div></td>${showAll ? `<td>${visible ? (unknown.length ? "候选 · 未录入 " + unknown.map((k) => esc(labelFor(k))).join("、") : "匹配") : "未匹配"}</td>` : ""}</tr>`,
            )
            .join("")}
        </tbody>
      </table>
    </div>`;
  }
  function card({ p, unknown, matches }) {
    const options = p.orderingParts.length;
    return /* HTML */ `<article
      class="product ${p.orderingParts.some((x) =>
        store.state.selected.includes(x.number),
      )
        ? "is-selected"
        : ""}"
      data-id="${p.id}"
    >
      <div class="product-head">
        <div>
          <div class="series-kicker">
            ${matches.length} / ${options} 个料号匹配
          </div>
          <h3>${esc(p.name)}</h3>
        </div>
        <span class="product-badge">${esc(p.label)}</span>
      </div>
      <p class="product-desc">${esc(p.summary)}</p>
      ${unknown.length
        ? `<div class="status-warning">未录入参数 · ${unknown.map((k) => esc(labelFor(k))).join("、")}</div>`
        : ""}
      <div class="metric-grid">
        <div>
          <span class="metric-label">CoreMark 公开值</span>
          <div class="metric-value">${p.coremark == null ? "未录入" : format(p.coremark)}</div>
        </div>
        <div>
          <span class="metric-label">片上 SRAM</span>
          <div class="metric-value">${format(memory(p))}<small>KB</small></div>
        </div>
        <div>
          <span class="metric-label">处理器架构</span>
          <div class="metric-value">${p.cores}<small>核</small></div>
        </div>
      </div>
      <div class="product-tags">
        ${p.tags.map((s) => `<span>${esc(s)}</span>`).join("")}
      </div>
      <dl class="product-specs">
        <dt>蓝牙</dt><dd>${esc(catalog.protocol(p))}</dd>
        <dt>NOR Flash</dt>
        <dd>
          ${[...new Set(matches.map((x) => x.part.norFlashMbit))]
            .sort((a, b) => a - b)
            .map((x) => capacity(x))
            .join(" / ")}
        </dd>
        <dt>PSRAM</dt>
        <dd>
          ${[...new Set(matches.map((x) => x.part.psramMbit))]
            .sort((a, b) => a - b)
            .map((x) => capacity(x))
            .join(" / ")}
        </dd>
        <dt>供电选项</dt>
        <dd>
          ${[...new Set(matches.map((x) => voltageLabel(x.part)))].join(" / ")}
        </dd>
      </dl>
      <details class="part-list">
        <summary>展开 ${matches.length} 个匹配料号</summary>
        ${partsTable(p, matches)}
      </details>
      <div class="product-alert">
        ${icon("info")}<span>依据 ${esc(formatters.sourceName(p))}。</span>
      </div>
      <div class="product-bottom">
        <button class="detail-button" data-detail="${p.id}">
          料号详情与官方资料 ${icon("arrow")}</button
        ><span class="source-line">展开料号，逐个加入对比</span>
      </div>
    </article>`;
  }
  function optionLabel(key) {
    const el = $(key);
    if (key === "search") return `“${store.state.filters.search}”`;
    if (numericKeys.includes(key))
      return (
        "≥ " +
        format(store.state.filters[key]) +
        (isCapacity(key)
          ? " " + store.state.filters.memoryUnit
          : key.startsWith("sram")
            ? " KB"
            : "")
      );
    return el?.selectedOptions?.[0]?.textContent ?? store.state.filters[key];
  }
  function renderFilters() {
    for (const key of filterKeys) {
      const el = $(key);
      if (!el) continue;
      if (memoryKeys.includes(key)) {
        el.max = String(memoryLimit(key));
        el.step = sliderStep(key, store.state.filters.memoryUnit);
      }
      if (key === "includeUnknown") el.checked = store.state.filters[key];
      else if (el.value !== String(store.state.filters[key]))
        el.value = store.state.filters[key];
    }
    for (const id of peripheralFilterKeys) $(id).classList.toggle("active-input", +store.state.filters[id] > 0);
    $("sort").value = store.state.sort;
    $("diffOnly").checked = store.state.diffOnly;
    $("category").value = store.state.category;
    $("cardView").setAttribute(
      "aria-pressed",
      String(store.state.view === "card"),
    );
    $("tableView").setAttribute(
      "aria-pressed",
      String(store.state.view === "table"),
    );
    if (peripheralFilterKeys.some((k) => !config.quickKeys.includes(k) && +store.state.filters[k] > 0))
      $("peripheralSection").open = true;
    for (const key of memoryKeys) {
      const el = $(key),
        unit = key === "sramMin" ? "KB" : store.state.filters.memoryUnit,
        n = +store.state.filters[key];
      el.step = sliderStep(key, store.state.filters.memoryUnit);
      $(key + "Value").textContent = n
        ? "≥ " + format(n) + " " + unit
        : "0 " + unit + " · 不限";
      $(key + "MaxLabel").textContent = format(+el.max) + " " + unit;
      $(key + "StepLabel").textContent =
        "每档 " +
        format(sliderStep(key, store.state.filters.memoryUnit)) +
        " " +
        unit;
      el.setAttribute(
        "aria-valuetext",
        n ? "最小容量 " + format(n) + " " + unit : "不限容量",
      );
      el.style.setProperty("--fill", (+el.max ? (n / +el.max) * 100 : 0) + "%");
    }
  }
  function resultTable(list) {
    const unit = store.state.filters.memoryUnit;
    const divisor = unit === "MB" ? 8 : 1;
    const definitions = {
      package: {
        label:"封装 / 供电",
        content:(p,x) => `<span class="sku-package">${esc(x.package)}</span>
          <span class="sku-dimensions">${esc(x.packageDetail.replace(x.package + " · ", ""))}</span>
          <span class="source-line">${esc(voltageLabel(x))}</span>`,
      },
      sram: {label:"SRAM", unit:"KB", content:p => format(memory(p))},
      nor: {label:"NOR Flash", unit, content:(p,x) => format(x.norFlashMbit / divisor)},
      psram: {label:"PSRAM", unit, content:(p,x) => format(x.psramMbit / divisor)},
      bluetooth: {
        label:"蓝牙", note:"版本与模式",
        content:p => `${esc(p.btVersion)}<span class="source-line">${p.btMode === "le" ? "BLE" : "BR/EDR + BLE"}</span>`,
      },
    };
    const selected = context.DATA.presentation?.columns;
    const columns = Array.isArray(selected) ? [...new Set(selected)].filter(key => Object.hasOwn(definitions,key))
      : Object.keys(definitions);
    const headings = columns.map(key => {
      const field = definitions[key], small = field.unit || field.note;
      return `<th scope="col" data-column="${key}">${field.label}${small ? `<small>${esc(small)}</small>` : ""}</th>`;
    }).join("");
    function cells(p, x) {
      return columns.map(key => {
        const field = definitions[key], label = field.label + (field.unit ? " / " + field.unit : "");
        return `<td data-column="${key}" data-label="${esc(label)}"${field.unit ? ' class="sku-numeric"' : ""}>${field.content(p,x)}</td>`;
      }).join("");
    }
    const sections = context.DATA.presentation?.sections;
    const hint = !Array.isArray(sections) || sections.includes("counts") || sections.includes("facts");
    return /* HTML */ `<div class="list-intro">
        <span>匹配料号列表</span>
        ${hint ? "<small>点击详情查看外设与接口。</small>" : ""}
      </div>
      <table class="data-table sku-results">
        <caption class="sr-only">
          当前筛选条件下匹配的完整料号与关键参数
        </caption>
        <thead>
          <tr>
            <th scope="col">完整料号 / 系列</th>
            ${headings}
            <th scope="col">操作</th>
          </tr>
        </thead>
        <tbody>
          ${list
            .flatMap(({ p, matches }) =>
              matches.map(
                ({ part: x, unknown }, i) =>
                  `<tr data-part="${esc(x.number)}" data-series="${esc(p.id)}"
                       class="${i === 0 ? "series-start " : ""}${store.state.selected.includes(x.number) ? "row-selected" : ""}">
                    <td data-label="完整料号 / 系列">
                      <button class="detail-button sku-number" data-detail="${p.id}">${esc(x.number)}</button>
                      <span class="sku-family">${esc(p.name)}</span>
                      ${unknown.length ? `<span class="sku-warning">未录入 · ${unknown.map(k => esc(labelFor(k))).join("、")}</span>` : ""}
                    </td>
                    ${cells(p,x)}
                    <td><div class="row-actions">${detailButton(p,x)}${selectedHtml(p, x)}</div></td>
                  </tr>`,
              ),
            )
            .join("")}
        </tbody>
      </table>`;
  }
  function renderTray() {
    const ps = selection();
    $("compareTray").hidden = ps.length === 0;
    document.body.classList.toggle("has-tray", ps.length > 0);
    $("selectedCount").textContent = `${ps.length} / ${MAX_COMPARE}`;
    $("selectedNames").textContent = ps.map((p) => p.name).join(" · ");
    $("compareNow").disabled = ps.length < 2;
    $("compareNow").setAttribute(
      "aria-label",
      ps.length < 2 ? "至少选择 2 款后开始对比" : "开始对比所选料号",
    );
  }

  return {
    selectedHtml,
    partsTable,
    card,
    optionLabel,
    renderFilters,
    resultTable,
    renderTray,
  };
}
module.exports = { createResultsView };
