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
  function presentation(input, fallback) {
    return {
      sort: ["series","perf","memory"].includes(input.sort) ? input.sort : fallback.sort,
      view: ["card","table"].includes(input.view) ? input.view : fallback.view,
      diffOnly: typeof input.diffOnly === "boolean" ? input.diffOnly : fallback.diffOnly,
      category: config.comparisonGroups.includes(input.category) ? input.category : fallback.category,
    };
  }
  const defaults = presentation(DATA.presentation ?? {}, {
    sort:"series", view:"table", diffOnly:false, category:"重点参数",
  });
  let state = sanitize();
  let storageError = false;
  function sanitize(input) {
    const out = {
      filters: { ...defaultFilters },
      selected: [],
      ...defaults,
      compareOpen: false,
    };
    if (!input || typeof input !== "object") return out;
    const f = input.filters ?? {};
    const unit = allowed.memoryUnit?.includes(f.memoryUnit) ? f.memoryUnit : defaultFilters.memoryUnit;
    for (const k of filterKeys) {
      if (k === "search") out.filters[k] = String(f[k] ?? "").slice(0, 120);
      else if (k === "includeUnknown") out.filters[k] = f[k] === true;
      else if (numericKeys.includes(k)) {
        const n = Number(f[k]);
        if (f[k] !== "" && f[k] != null && Number.isFinite(n) && n >= 0) {
          if (memoryKeys.includes(k)) {
            const previousUnit = f.memoryUnit === "Mbit" ? "Mbit" : "MB";
            const factor = k === "sramMin" || unit === previousUnit ? 1 : unit === "Mbit" ? 8 : 1/8;
            out.filters[k] = String(snapSliderValue(k, n * factor, unit));
          } else if (Number.isInteger(n))
            out.filters[k] = String(Math.min(1024, n));
        }
      } else if (allowed[k]?.includes(String(f[k])))
        out.filters[k] = String(f[k]);
    }
    // Earlier shares encoded a TDM requirement as an I²S clock role.
    if (f.i2sMode === "tdm" && f.i2sTdm == null && allowed.i2sTdm?.includes("yes"))
      out.filters.i2sTdm = "yes";
    // Legacy speed is a capability, not an additional controller requirement.
    if (f.usb === "HS" && out.filters.usbhsMin === "0") out.filters.usbhsMin = "1";
    if (f.usb === "FS" && !(+out.filters.usbhsMin > 0)) {
      const key = "usbfsMin" in out.filters ? "usbfsMin" : "usbMin";
      if (out.filters[key] === "0") out.filters[key] = "1";
    }
    out.selected = Array.isArray(input.selected)
      ? [...new Set(input.selected)]
          .filter((id) =>
            DATA.products.some((p) =>
              p.orderingParts.some((x) => x.number === id),
            ),
          )
          .slice(0, MAX_COMPARE)
      : [];
    Object.assign(out, presentation(input, defaults));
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
      } else {
        const current = localStorage.getItem(STORAGE_KEY);
        if (current) value = JSON.parse(current);
        else {
          value = JSON.parse(
            localStorage.getItem("sifli-selector-v2.1") ?? "null",
          );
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
