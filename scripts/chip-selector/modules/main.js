"use strict";
// Composition root. Modules receive explicit dependencies through context.
const { createConfig } = require("./config");
const { createCatalog } = require("./catalog");
const { createStore } = require("./store");
const { createFormat } = require("./format");
const { createResultsView } = require("./results-view");
const { createComparison } = require("./comparison");
const { createDialogs } = require("./dialogs");
const { createTransfers } = require("./transfers");
const { createI18n } = require("./i18n");
let storage;
try { storage = window.localStorage; } catch {}
const i18n = createI18n(storage);
const DATA = window.SIFLI_DATA;
if (window.self !== window.top && new URL(location.href).searchParams.get("embed") === "1")
  document.documentElement.classList.add("wiki-embed");
const $ = (id) => document.getElementById(id);
const config = createConfig(DATA),
  ui = {};
let store;
const catalog = createCatalog(DATA, config, () => store.state);
store = createStore(
  DATA,
  config,
  catalog,
  { localStorage: storage, location, history },
  () => ui.sharePayload(),
);
const formatters = createFormat(() => store.state);
const context = { DATA, config, catalog, store, formatters, $, ui, i18n };
Object.assign(
  ui,
  createResultsView(context),
  createComparison(context),
  createDialogs(context),
  createTransfers(context),
);
const {
  MAX_COMPARE,
  memoryKeys,
  peripheralFilterKeys,
  numericKeys,
  defaultFilters,
  filterKeys,
  labels,
} = config;
const {
  results,
  memoryLimit,
  sliderStep,
  snapSliderValue,
} = catalog;
const { esc, icon } = formatters;
const {
  card,
  optionLabel,
  renderFilters,
  resultTable,
  renderTray,
  renderCompare,
  toast,
  showDialog,
  details,
  sources,
  helpTexts,
  exportResults,
  exportComparison,
  printComparison,
  share,
  importState,
} = ui;
const { save, restore } = store;
const activeKeys = () => config.activeKeys(store.state.filters);
function render() {
  const expanded = [
    ...document.querySelectorAll(".product .part-list[open]"),
  ].map((el) => el.closest(".product").dataset.id);
  renderFilters();
  const list = results();
  $("resultCount").textContent = list.length + " 系列";
  $("resultsJump").textContent = "查看结果" + " (" + list.reduce((n, r) => n + r.matches.length, 0) + ")";
  const unknownCount = list.filter((v) => v.unknown.length).length;
  const active = activeKeys();
  $("resultSummary").textContent =
    `${list.reduce((sum, x) => sum + x.matches.length, 0)} 个料号匹配 · ${active.length} 项筛选条件${unknownCount ? " · " + unknownCount + " 个系列含未录入参数" : ""} · 最多对比 ${MAX_COMPARE} 个料号`;
  $("activeFilters").innerHTML = active
    .map(
      (k) =>
        `<button class="filter-pill" data-remove-filter="${k}" aria-label="移除 ${esc(labels[k])} 筛选">${esc(labels[k])} · ${esc(optionLabel(k))} ${icon("close")}</button>`,
    )
    .join("");
  $("combinationNote").hidden = active.filter((k) => k !== "search").length < 2;
  $("cards").hidden = store.state.view !== "card" || !list.length;
  $("tableResults").hidden = store.state.view !== "table" || !list.length;
  $("cards").innerHTML = list.map(card).join("");
  document.querySelectorAll(".product .part-list").forEach((el) => {
    el.open = expanded.includes(el.closest(".product").dataset.id);
  });
  $("tableResults").innerHTML = resultTable(list);
  const filterKey = JSON.stringify([store.state.filters, store.state.sort]);
  if ($("tableResults").dataset.filters !== filterKey) {
    $("tableResults").scrollTop = 0;
    $("tableResults").dataset.filters = filterKey;
  }
  $("empty").hidden = list.length !== 0;
  if (!list.length) {
    const suggestions = active
      .map((k) => {
        const f = { ...store.state.filters, [k]: defaultFilters[k] };
        return { key: k, count: results(f).length };
      })
      .filter((v) => v.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
    $("relaxations").innerHTML = suggestions
      .map(
        (s) =>
          `<button class="button small" data-remove-filter="${s.key}">移除${esc(labels[s.key])} · 可见 ${s.count} 款</button>`,
      )
      .join("");
  }
  renderTray();
  if (store.state.compareOpen && store.state.selected.length >= 2) {
    $("compareSection").hidden = false;
    renderCompare();
  } else $("compareSection").hidden = true;
  save();
  i18n.apply();
}
function toggleSelect(id, checked) {
  if (checked) {
    if (store.state.selected.includes(id)) {
      render();
      return;
    }
    if (
      !DATA.products.some((p) => p.orderingParts.some((x) => x.number === id))
    )
      return;
    if (store.state.selected.length >= MAX_COMPARE) {
      toast(`最多对比 ${MAX_COMPARE} 个料号，请先移除一个候选`);
      render();
      return;
    }
    if (!store.state.selected.includes(id)) store.state.selected.push(id);
  } else store.state.selected = store.state.selected.filter((x) => x !== id);
  if (store.state.selected.length < 2) store.state.compareOpen = false;
  render();
}
function openCompare() {
  if (store.state.selected.length < 2) {
    toast("请选择至少 2 个料号");
    return;
  }
  store.state.compareOpen = true;
  render();
  $("compareSection").scrollIntoView({ behavior: "smooth", block: "start" });
}
function resetFilters() {
  store.state.filters = { ...defaultFilters };
  render();
}

Object.assign(ui, { render, toggleSelect, openCompare, resetFilters });
function initializeControls() {
  for (const p of DATA.products)
    $("series").insertAdjacentHTML(
      "beforeend",
      `<option value="${esc(p.id)}">${esc(p.name)} · ${p.orderingParts.length} 个料号</option>`,
    );
  for (const version of config.allowed.btVersion.slice(1).sort())
    $("btVersion").add(new Option(version, version));
  for (const option of DATA.packageOptions)
    $("package").insertAdjacentHTML(
      "beforeend",
      `<option value="${esc(option)}">${esc(option)}</option>`,
    );
  for (const [key, label] of [
    ["sram", "SRAM"],
    ["nor", "NOR Flash"],
    ["psram", "PSRAM"],
  ])
    $("memoryControls").insertAdjacentHTML(
      "beforeend",
      `<div class="memory-slider"><div class="slider-heading"><label for="${key}Min">${label}</label><output id="${key}MinValue" for="${key}Min">0 · 不限</output></div><input id="${key}Min" type="range" min="0" max="${memoryLimit(key + "Min", "MB")}" step="${sliderStep(key + "Min", "MB")}" value="0" aria-label="${label}最小容量"><div class="slider-scale"><span>0 · 不限</span><span id="${key}MinStepLabel"></span><span id="${key}MinMaxLabel"></span></div></div>`,
    );
  for (const [index, group] of config.peripheralGroups.entries()) {
    const inputs = group.items.map(({key, label, note}) => {
      const id = key.toLowerCase() + "Min";
      const text = key === "SDIO" ? "SDIO" : label;
      return `<div class="peripheral-minimum">
        <label for="${id}" title="${esc(note)}"><strong>${esc(text)}</strong>${index ? `<small>${esc(note)}</small>` : ""}</label>
        <input id="${id}" type="number" inputmode="numeric" min="0" max="1024" step="1" value="0" aria-label="${esc(label)}数量下限" title="${esc(note)}">
      </div>`;
    }).join("");
    if (!index) $("busControls").innerHTML = inputs;
    else $("peripheralControls").insertAdjacentHTML("beforeend", `<h3>${esc(group.title)}</h3>${inputs}`);
  }
}
function bindEvents() {
  document.querySelectorAll("[data-language]").forEach((button) => {
    button.addEventListener("click", () => {
      i18n.setLanguage(button.dataset.language);
      i18n.apply();
      document.querySelectorAll("input[type=number]").forEach((input) => {
        if (input.validity.customError)
          input.setCustomValidity(i18n.t("请输入 0 到 1024 的整数"));
      });
      render();
      i18n.apply();
    });
  });
  for (const key of filterKeys) {
    const el = $(key);
    el.addEventListener(
      ["search", ...numericKeys].includes(key) ? "input" : "change",
      () => {
        if (peripheralFilterKeys.includes(key)) {
          if (
            el.validity?.badInput ||
            (el.value !== "" &&
              (!Number.isInteger(el.valueAsNumber) ||
                el.valueAsNumber < 0 ||
                el.valueAsNumber > 1024))
          ) {
            el.setCustomValidity(i18n.t("请输入 0 到 1024 的整数"));
            el.reportValidity();
            return;
          }
          el.setCustomValidity("");
        }
        if (key === "memoryUnit") {
          const unit = el.value;
          for (const k of ["norMin", "psramMin"])
            store.state.filters[k] = String(
              snapSliderValue(
                k,
                +store.state.filters[k] * (unit === "MB" ? 1 / 8 : 8),
                unit,
              ),
            );
        }
        store.state.filters[key] =
          key === "includeUnknown"
            ? el.checked
            : memoryKeys.includes(key)
              ? String(
                  snapSliderValue(
                    key,
                    el.value,
                    store.state.filters.memoryUnit,
                  ),
                )
              : numericKeys.includes(key)
                ? el.value || "0"
                : el.value;
        render();
      },
    );
    if (peripheralFilterKeys.includes(key))
      el.addEventListener("blur", () => {
        if (el.value === "") {
          el.value = "0";
          store.state.filters[key] = "0";
          el.setCustomValidity("");
          render();
        }
      });
  }
  document.addEventListener("click", (event) => {
    const target = event.target.closest("button");
    if (!target) return;
    if (target.dataset.removeFilter) {
      store.state.filters[target.dataset.removeFilter] =
        defaultFilters[target.dataset.removeFilter];
      render();
    }
    if (target.dataset.detail) details(target.dataset.detail, target.closest("[data-part]")?.dataset.part);
    if (target.dataset.removeSelected)
      toggleSelect(target.dataset.removeSelected, false);
    if (target.dataset.help) {
      event.preventDefault();
      if (target.dataset.help === "buses") return ui.peripheralGuide();
      const [title, text] = helpTexts[target.dataset.help];
      showDialog(
        "PARAMETER GUIDE",
        `<h2>${esc(title)}</h2><p>${esc(text)}</p>`,
      );
    }
    if (target.id === "importState") importState();
  });
  document.addEventListener("change", (event) => {
    if (event.target.dataset.select) {
      toggleSelect(event.target.dataset.select, event.target.checked);
      document
        .querySelectorAll("#detailDialog input[data-select]")
        .forEach(
          (el) =>
            (el.checked = store.state.selected.includes(el.dataset.select)),
        );
    }
  });
  $("sort").onchange = () => {
    store.state.sort = $("sort").value;
    render();
  };
  $("cardView").onclick = () => {
    store.state.view = "card";
    render();
  };
  $("tableView").onclick = () => {
    store.state.view = "table";
    render();
  };
  $("reset").onclick = resetFilters;
  $("morePeripherals").onclick = () => {
    const section = $("peripheralSection");
    section.open = true;
    section.querySelector("summary").focus({ preventScroll: true });
    section.scrollIntoView({ block: "start" });
  };
  $("resultsJump").onclick = () => {
    $("filterToggle").setAttribute("aria-expanded", "false");
    $("filterBody").classList.remove("mobile-open");
    $("results").scrollIntoView();
  };
  $("filterToggle").onclick = () => {
    const open = $("filterToggle").getAttribute("aria-expanded") !== "true";
    $("filterToggle").setAttribute("aria-expanded", String(open));
    $("filterBody").classList.toggle("mobile-open", open);
  };
  $("emptyReset").onclick = resetFilters;
  $("home").onclick = (event) => {
    event.preventDefault();
    resetFilters();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  $("clearCompare").onclick = () => {
    store.state.selected = [];
    store.state.compareOpen = false;
    render();
  };
  $("compareNow").onclick = openCompare;
  $("closeCompare").onclick = () => {
    store.state.compareOpen = false;
    render();
  };
  $("diffOnly").onchange = () => {
    store.state.diffOnly = $("diffOnly").checked;
    renderCompare();
    save();
  };
  $("category").onchange = () => {
    store.state.category = $("category").value;
    renderCompare();
    save();
  };
  $("closeDialog").onclick = () => $("detailDialog").close();
  $("detailDialog").addEventListener("click", (event) => {
    if (event.target === $("detailDialog")) {
      const r = $("detailDialog").getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        $("detailDialog").close();
    }
  });
  ["sources", "sourceTop", "sourceBottom"].forEach(
    (id) => ($(id).onclick = sources),
  );
  $("share").onclick = share;
  $("export").onclick = exportResults;
  $("compareCsv").onclick = exportComparison;
  $("print").onclick = printComparison;
  window.addEventListener("hashchange", () => {
    restore();
    render();
  });
}
function start() {
  initializeControls();
  bindEvents();
  for (const group of config.comparisonGroups)
    $("category").add(new Option(group, group));
  restore();
  render();
}
start();
