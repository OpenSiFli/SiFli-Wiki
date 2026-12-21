"use strict";
// The historical key and share format intentionally remain compatible.
const STORAGE_KEY = "sifli-selector-v2.4";
function createStore(DATA, config, catalog, environment, sharePayload) {
  const { localStorage, location, history } = environment;
  const {
    defaultFilters,
    filterKeys,
    numericKeys,
    memoryKeys,
    allowed,
    MAX_COMPARE,
  } = config;
  const { snapSliderValue } = catalog;
  let state = {
    filters: { ...defaultFilters },
    selected: [],
    sort: "series",
    view: "table",
    diffOnly: false,
    category: "重点参数",
    compareOpen: false,
  };
  let storageError = false;
  function sanitize(input) {
    const out = {
      filters: { ...defaultFilters },
      selected: [],
      sort: "series",
      view: "table",
      diffOnly: false,
      category: "重点参数",
      compareOpen: false,
    };
    if (!input || typeof input !== "object") return out;
    const f = input.filters ?? {};
    for (const k of filterKeys) {
      if (k === "search") out.filters[k] = String(f[k] ?? "").slice(0, 120);
      else if (k === "includeUnknown") out.filters[k] = f[k] === true;
      else if (numericKeys.includes(k)) {
        const n = Number(f[k]);
        if (f[k] !== "" && f[k] != null && Number.isFinite(n) && n >= 0) {
          if (memoryKeys.includes(k)) {
            out.filters[k] = String(
              snapSliderValue(k, n, f.memoryUnit === "Mbit" ? "Mbit" : "MB"),
            );
          } else if (Number.isInteger(n))
            out.filters[k] = String(Math.min(1024, n));
        }
      } else if (allowed[k]?.includes(String(f[k])))
        out.filters[k] = String(f[k]);
    }
    // Earlier versions used a minimum speed. All current parts support FS.
    if (f.usb === "HS" && !+out.filters.usbhsMin) out.filters.usbhsMin = "1";
    if (f.usb === "FS" && !+out.filters.usbMin) out.filters.usbMin = "1";
    out.selected = Array.isArray(input.selected)
      ? [...new Set(input.selected)]
          .filter((id) =>
            DATA.products.some((p) =>
              p.orderingParts.some((x) => x.number === id),
            ),
          )
          .slice(0, MAX_COMPARE)
      : [];
    out.sort = ["series", "perf", "memory"].includes(input.sort)
      ? input.sort
      : "series";
    out.view = input.view === "card" ? "card" : "table";
    out.diffOnly = input.diffOnly === true;
    out.category = config.comparisonGroups.includes(input.category)
      ? input.category
      : "重点参数";
    out.compareOpen = input.compareOpen === true && out.selected.length >= 2;
    return out;
  }
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      storageError = true;
    }
    if (location.hash.startsWith("#s=") && location.protocol !== "file:") {
      try {
        history.replaceState(
          null,
          "",
          "#s=" + encodeURIComponent(sharePayload()),
        );
      } catch {}
    }
  }
  function restore() {
    let value = null;
    try {
      const hash = location.hash.slice(1);
      if (hash.startsWith("s=")) {
        value = JSON.parse(decodeURIComponent(hash.slice(2)));
        if (value?.layoutVersion !== 4) value = { ...value, view: "table" };
      } else {
        const current = localStorage.getItem(STORAGE_KEY);
        if (current) value = JSON.parse(current);
        else {
          value = JSON.parse(
            localStorage.getItem("sifli-selector-v2.1") ?? "null",
          );
          if (value) value = { ...value, view: "table" };
        }
      }
    } catch {}
    state = sanitize(value);
  }

  return {
    get state() {
      return state;
    },
    set state(value) {
      state = value;
    },
    get storageError() {
      return storageError;
    },
    sanitize,
    save,
    restore,
  };
}
module.exports = { createStore, STORAGE_KEY };
