"use strict";
// The published catalog controls which inputs, detail rows and export columns exist.
function createConfig(DATA, i18n) {
  const { groups, filters, maxCompare: MAX_COMPARE, steps } = DATA.settings;
  const translate = text => i18n ? i18n.t(text) : text;
  function textFor(item, field = "label") {
    const text = field === "name" && item.label ? item.label : item[field] ?? "";
    return i18n?.language === "en" ? item[field === "note" ? "noteEn" : "en"] || translate(text) : text;
  }
  const enabled = filters.filter(f => f.enabled)
    .map(f => ({...f, options:f.options?.filter(o => o.enabled && o.parts?.length !== 0)}))
    .filter(f => !f.options || f.options.length);
  const fields = new Map(enabled.map(f => [f.key, f]));
  const peripheralKeys = DATA.peripherals.map(x => x.key);
  const groupsFor = view => groups.map(g => ({
    ...g, items: DATA.peripherals.filter(x => x.group === g.key && x[view]),
  })).filter(g => g.items.length);
  const peripheralGroups = groupsFor("filter");
  const detailGroups = groupsFor("detail");
  const compareCounts = DATA.peripherals.filter(x => x.compare);
  const seriesFields = DATA.settings.seriesFields ?? [];
  const detailSeries = seriesFields.filter(item => item.detail);
  const compareSeries = seriesFields.filter(item => item.compare);
  function seriesValue(item, p) {
    const id = p.seriesId ?? p.id;
    const value = item.values[id];
    if (!value) return null;
    return i18n?.language === "en" ? item.valuesEn[id] || translate(value) : value;
  }
  const countId = x => x.key.toLowerCase() + "Min";
  const quickKeys = peripheralGroups.filter(g => g.quick).flatMap(g => g.items.map(countId));
  const memoryKeys = enabled.map(f => f.key).filter(key => Object.hasOwn(steps, key));
  const peripheralFilterKeys = peripheralGroups.flatMap(g => g.items.map(countId));
  const numericKeys = [...memoryKeys, ...peripheralFilterKeys];

  // Disabled options and fields are excluded when restoring a saved or shared selection.
  const allowed = {}, defaultFilters = {memoryUnit:"MB"};
  const options = new Map();
  for (const field of enabled) {
    const key = field.key;
    if (key === "search") defaultFilters[key] = "";
    else if (key === "includeUnknown") defaultFilters[key] = false;
    else if (memoryKeys.includes(key)) defaultFilters[key] = "0";
    else {
      const byValue = new Map(field.options.map(o => [o.value, o]));
      options.set(key, byValue);
      if (key === "memoryUnit") {
        allowed[key] = [...byValue.keys()];
        defaultFilters[key] = allowed[key][0];
      } else {
        defaultFilters[key] = key === "coremark" ? "0" : "any";
        allowed[key] = [defaultFilters[key], ...byValue.keys()];
      }
    }
  }
  for (const key of peripheralFilterKeys) defaultFilters[key] = "0";
  const filterKeys = [...fields.keys(), ...peripheralFilterKeys];
  function labelFor(key) {
    if (key === "search") return translate("搜索");
    const field = fields.get(key);
    if (field) return textFor(field);
    const item = DATA.peripherals.find(x => x.key === key || countId(x) === key);
    if (!item) return key;
    return textFor(item) + (item.key === key ? "" : " " + translate("下限"));
  }
  const activeKeys = filters => filterKeys.filter(key =>
    !["includeUnknown", "memoryUnit"].includes(key) && filters[key] != null &&
    String(filters[key]) !== String(defaultFilters[key]));

  // Do not reintroduce a removed count through an identically named legacy spec.
  const counts = new Map(DATA.peripherals.map(x => [x.key, x]));
  const countNames = new Set(["GPIO", "USBFS", "USBHS", ...peripheralKeys,
    ...DATA.products.flatMap(p => Object.keys(p.peripheralCounts))]);
  const specsFor = view => DATA.categories.filter(g => g[view] !== false).map(g => ({
    ...g, specs: g.specs.filter(s => s[view] !== false &&
      (g.name !== "外设" || !countNames.has(s.name) || counts.get(s.name)?.[view])),
  })).filter(g => g.specs.length);
  const detailSpecs = specsFor("detail"), compareSpecs = specsFor("compare");
  const comparisonGroups = ["重点参数", "全部参数", "蓝牙与接口", "料号与存储", "系列概览",
    ...(compareCounts.length ? ["外设数量"] : []), ...compareSpecs.map(g => g.name), "资料与核对"];
  function groupLabel(name) {
    const item = compareSpecs.find(g => g.name === name);
    return item ? textFor(item, "name") : translate(name);
  }
  return {
    MAX_COMPARE, steps, fields, options, textFor, labelFor, groupLabel,
    peripheralGroups, detailGroups, compareCounts, detailSpecs, compareSpecs, detailSeries, compareSeries, seriesValue,
    quickKeys, comparisonGroups, peripheralKeys, memoryKeys, peripheralFilterKeys,
    numericKeys, defaultFilters, filterKeys, allowed, activeKeys,
  };
}
module.exports = { createConfig };
