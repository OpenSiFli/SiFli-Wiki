"use strict";
/** Domain calculations. No DOM, storage, downloads, or event handling. */
function createCatalog(DATA, config, getState) {
  const selectable = config.peripheralGroups.flatMap(g => g.items);
  const peripheralKeys = selectable.map(x => x.key);
  const familyNames = new Set(DATA.products.map(p => p.name));
  const searchToken = value => value.normalize("NFKC").toLowerCase().replace(/[\s_-]/g, "");
  const searchKeys = new Map();
  for (const {key,label,en} of selectable)
    for (const name of [label,en]) if (name) searchKeys.set(searchToken(name),key);
  for (const [alias,key] of Object.entries({fsusb:"USBFS", hsusb:"USBHS", usb20fs:"USBFS",
    usb20hs:"USBHS", "usb2.0fs":"USBFS", "usb2.0hs":"USBHS",
    sdmmc:"SDIO", emmc:"SDIO", gpadc:"ADC", usart:"UART"}))
    if (peripheralKeys.includes(key)) searchKeys.set(alias,key);
  for (const key of peripheralKeys) searchKeys.set(searchToken(key),key);
  // Explicit lists are part-level rules even when attached to a family filter.
  function nativeChoice(f, key) {
    const option = config.options.get(key)?.get(f[key]);
    return option?.parts ? null : option;
  }
  const raw = (p, g, k) => p.specs[g]?.[k] ?? null;
  const normal = (v) =>
    String(v ?? "")
      .replace(/[～–—]/g, "~")
      .replace(/\s/g, "");
  const memory = (p) => p.sramKB ?? null;
  const protocol = (p) => raw(p, "蓝牙", "协议");
  function isCapacity(k) {
    return ["norMin", "psramMin"].includes(k);
  }
  const parts = DATA.products.flatMap(p => p.orderingParts);
  const maxima = {
    sramMin: Math.max(...DATA.products.map(memory)),
    norMin: Math.max(...parts.map(x => x.norFlashMbit)) / 8,
    psramMin: Math.max(...parts.map(x => x.psramMbit)) / 8,
  };
  const unitFactor = (k, unit) => isCapacity(k) && unit === "Mbit" ? 8 : 1;
  function sliderStep(k, unit = getState().filters.memoryUnit) {
    // Keep at least one usable step when the highest-capacity part is removed.
    const step = Math.min(config.steps[k], maxima[k] || 1);
    return step * unitFactor(k, unit);
  }
  function memoryLimit(k, unit = getState().filters.memoryUnit) {
    const max = maxima[k] * unitFactor(k, unit);
    const step = sliderStep(k, unit);
    return Math.floor(max / step) * step;
  }
  function snapSliderValue(k, value, unit = getState().filters.memoryUnit) {
    const step = sliderStep(k, unit);
    return Math.max(
      0,
      Math.min(memoryLimit(k, unit), Math.round(Number(value) / step) * step),
    );
  }
  function lowerBound(n, minimum) {
    return n == null ? null : n >= +minimum;
  }
  function supportedVoltage(p, part, target) {
    if (!part.voltage) return null;
    const [lo, hi] = part.voltage;
    // A battery input range alone does not guarantee cold start at 3.3 V.
    if (target === "lithium") return p.supplyType === "battery";
    return p.supplyType === "regulated" && +target >= lo && +target <= hi;
  }
  function peripheral(p, key, part) {
    if (!part) {
      const values = [...new Set(p.orderingParts.map(x => peripheral(p, key, x)))];
      return values.length === 1 ? values[0] : values;
    }
    if (key === "GPIO") return part.gpio;
    if (part?.peripheralCounts && Object.hasOwn(part.peripheralCounts, key))
      return part.peripheralCounts[key];
    return p.peripheralCounts[key] ?? null;
  }
  function displayFor(p, part) {
    return part?.display ?? raw(p, "图形", "显示接口");
  }
  function partEvaluation(p, part, f, familyFail = [], familyUnknown = []) {
    const fail = [...familyFail], unknown = [...familyUnknown];
    const test = (key, v) => {
      if (v === null) unknown.push(key);
      else if (!v) fail.push(key);
    };
    const display = displayFor(p, part);
    // Every HS controller can run at FS. Reserve dedicated HS requests first.
    // Search only checks support. Details and exports keep the physical counts.
    function meetsMinimum(key, minimum, reservedHS = 0) {
      if (key === "USBFS")
        return lowerBound(peripheral(p, "USB", part), minimum + reservedHS);
      return lowerBound(peripheral(p, key, part), minimum);
    }
    function supportsDisplay(key) {
      if (key === "EPD") return p.epaper;
      if (display == null) return null;
      return ["RGB","DPI"].includes(key) ? /RGB|DPI/.test(display) :
        display.toLowerCase().includes(key.toLowerCase());
    }
    for (const [key, choices] of config.options) {
      const numbers = choices.get(f[key])?.parts;
      if (numbers) test(key, numbers.includes(part.number));
    }
    if (nativeChoice(f, "display")) test("display", supportsDisplay(f.display));
    const query = config.fields.has("search") && f.search?.trim().normalize("NFKC");
    if (query) {
      // Only registered families reserve a two-digit query. Preserve x/X when both exist.
      const family = /^(?:SF32LB)?(\d{2})([xX]?)$/i.exec(query);
      const prefix = family && "SF32LB" + family[1];
      const lower = family && familyNames.has(prefix + "x");
      const upper = family && familyNames.has(prefix + "X");
      const q = query.toLowerCase();
      const compact = searchToken(q);
      const peripheralKey = searchKeys.get(compact);
      if (lower || upper)
        test("search", lower && upper && family[2] ? p.name === prefix + family[2] : p.name.startsWith(prefix));
      else if (/^(mipi|mipi-dsi|jdi|dpi|rgb|8080|dspi|qspi|qspi-ddr|epd)$/i.test(query))
        test("search", supportsDisplay(query.toUpperCase()));
      else if (compact === "tdm" || compact === "i2stdm")
        test("search", p.i2sTdm);
      else if (["i2cat","i2c自动任务","自动任务"].includes(compact))
        test("search", p.i2cAutoTask ?? null);
      else if (peripheralKey)
        test("search", meetsMinimum(peripheralKey, 1));
      else if (["i3c","canfd","lin","jlink"].includes(compact))
        test("search", compact === "canfd" && p.peripheralCounts.CAN ? false : null);
      else {
        const searchable = [
          p.name, p.label, p.summary, ...p.tags, part.number, part.package, part.embedded,
          "Bluetooth", p.btMode === "dual" ? "dual-mode" : "BLE only",
          p.epaper ? "EPD e-paper" : "", display,
          ...Object.values(p.specs).flatMap(g => Object.entries(g)
            .filter(([k]) => k !== "显示接口" && k !== "封装")
            .map(([,v]) => v)),
        ];
        test("search", searchable.join(" ").normalize("NFKC").toLowerCase().includes(q));
      }
    }
    const pkg = nativeChoice(f, "package");
    if (pkg) test("package", pkg.auto ? part.packageDetail === pkg.value :
      part.package.toLowerCase().includes(pkg.value.toLowerCase()));
    if (nativeChoice(f, "voltage")) test("voltage", supportedVoltage(p, part, f.voltage));
    for (const [key, field] of [
      ["nor", "norFlashMbit"],
      ["psram", "psramMbit"],
    ])
      if (config.fields.has(key + "Min") && +f[key + "Min"] > 0) {
        const value =
          part[field] == null
            ? null
            : part[field] / (f.memoryUnit === "MB" ? 8 : 1);
        test(key + "Min", lowerBound(value, f[key + "Min"]));
      }
    const reservedHS = peripheralKeys.includes("USBHS") ? Number(f.usbhsMin || 0) : 0;
    for (const key of peripheralKeys) {
      const minimum = Number(f[key.toLowerCase() + "Min"]);
      if (minimum > 0) test(key, meetsMinimum(key, minimum, reservedHS));
    }
    return {
      part,
      fail,
      unknown,
      visible: !fail.length && (!unknown.length || config.fields.has("includeUnknown") && f.includeUnknown),
    };
  }
  function evaluate(p, f = getState().filters) {
    const fail = [],
      unknown = [];
    const test = (key, v) => {
      if (v === null) unknown.push(key);
      else if (!v) fail.push(key);
    };
    if (nativeChoice(f, "series")) test("series", p.id === f.series);
    if (nativeChoice(f, "bluetooth"))
      test("bluetooth", f.bluetooth === "ble" || p.btMode === f.bluetooth);
    if (nativeChoice(f, "btVersion")) test("btVersion", p.btVersion === f.btVersion);
    if (nativeChoice(f, "i2sMode"))
      test("i2sMode", p.i2sMode === "both" || p.i2sMode === f.i2sMode);
    if (nativeChoice(f, "i2sTdm")) test("i2sTdm",p.i2sTdm);
    if (nativeChoice(f, "coremark"))
      test("coremark", p.coremark == null ? null : p.coremark >= +f.coremark);
    if (nativeChoice(f, "usbRole"))
      test("usbRole", p.usbRole === (f.usbRole === "host" ? "both" : "device"));
    if (config.fields.has("sramMin") && +f.sramMin > 0) test("sramMin", lowerBound(memory(p), f.sramMin));
    const partStates = p.orderingParts.map((part) =>
      partEvaluation(p, part, f, fail, unknown),
    );
    const matches = partStates
      .filter((x) => x.visible)
      .sort((a, b) => a.unknown.length - b.unknown.length);
    if (!matches.length) {
      fail.push("parts");
      unknown.push(...partStates.flatMap((x) => x.unknown));
    } else unknown.push(...new Set(matches.flatMap((x) => x.unknown)));
    return {
      fail,
      unknown: [...new Set(unknown)],
      matches,
      partStates,
      visible: !fail.length && (!unknown.length || config.fields.has("includeUnknown") && f.includeUnknown),
    };
  }
  function results(f = getState().filters) {
    return DATA.products
      .map((p) => ({ p, ...evaluate(p, f) }))
      .filter((v) => v.visible)
      .sort((a, b) => {
        if (a.unknown.length !== b.unknown.length)
          return a.unknown.length - b.unknown.length;
        if (getState().sort === "perf") return b.p.coremark - a.p.coremark;
        if (getState().sort === "memory") return memory(b.p) - memory(a.p);
        return a.p.id.localeCompare(b.p.id);
      });
  }
  function selection() {
    return getState()
      .selected.map((number) => {
        const p = DATA.products.find((p) =>
          p.orderingParts.some((x) => x.number === number),
        );
        if (!p) return null;
        const part = p.orderingParts.find((x) => x.number === number);
        return { ...p, part, seriesId: p.id, seriesName: p.name, id: number, name: number };
      })
      .filter(Boolean);
  }

  return {
    raw,
    normal,
    memory,
    protocol,
    displayFor,
    isCapacity,
    sliderStep,
    memoryLimit,
    snapSliderValue,
    lowerBound,
    supportedVoltage,
    peripheral,
    partEvaluation,
    evaluate,
    results,
    selection,
  };
}
module.exports = { createCatalog };
