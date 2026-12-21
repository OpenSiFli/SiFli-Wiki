"use strict";
// Filter definitions and compatibility limits. No chip specifications belong here.
function createConfig(DATA) {
  const MAX_COMPARE = 8;
  const peripheralKeys = DATA.peripherals.map((x) => x.key);
  const memoryKeys = ["sramMin", "norMin", "psramMin"];
  const peripheralFilterKeys = peripheralKeys.map(
    (k) => k.toLowerCase() + "Min",
  );
  const numericKeys = [...memoryKeys, ...peripheralFilterKeys];
  const defaultFilters = {
    series: "any",
    memoryUnit: "MB",
    search: "",
    bluetooth: "any",
    btVersion: "any",
    origin: "any",
    i2sMode: "any",
    coremark: "0",
    package: "any",
    voltage: "any",
    display: "any",
    usb: "any",
    ...Object.fromEntries(numericKeys.map((k) => [k, "0"])),
    includeUnknown: false,
  };
  const filterKeys = Object.keys(defaultFilters);
  const labels = {
    series: "芯片系列",
    memoryUnit: "容量单位",
    search: "搜索",
    bluetooth: "蓝牙",
    btVersion: "蓝牙版本",
    origin: "料号来源",
    i2sMode: "I²S 模式",
    coremark: "CoreMark",
    package: "封装",
    voltage: "供电",
    display: "显示接口",
    usb: "USB",
    sramMin: "SRAM 最小容量",
    norMin: "NOR Flash 最小容量",
    psramMin: "PSRAM 最小容量",
    includeUnknown: "包含待确认",
  };
  for (const p of DATA.peripherals) {
    labels[p.key] = p.label;
    labels[p.key.toLowerCase() + "Min"] = p.label + " 下限";
  }
  const allowed = {
    series: ["any", ...DATA.products.map((p) => p.id)],
    memoryUnit: ["MB", "Mbit"],
    bluetooth: ["any", "dual", "ble", "le"],
    btVersion: ["any", ...new Set(DATA.products.map(p => p.btVersion))],
    i2sMode: ["any", "slave", "tdm"],
    origin: ["any", "datasheet", "wiki"],
    coremark: ["0", "1000", "1500", "2000"],
    package: ["any", "QFN", "BGA", ...DATA.packageOptions],
    voltage: ["any", "1.8", "3.3", "lithium"],
    display: ["any", "QSPI", "QSPI-DDR", "8080", "RGB", "MIPI", "JDI", "EPD"],
    usb: ["any", "FS", "HS"],
  };
  const activeKeys = (filters) =>
    filterKeys.filter(
      (key) =>
        !["includeUnknown", "memoryUnit"].includes(key) &&
        String(filters[key]) !== String(defaultFilters[key]),
    );

  return {
    MAX_COMPARE,
    comparisonGroups: ["重点参数", "全部参数", "蓝牙与接口", "料号与存储", "系列概览", "外设数量",
      ...DATA.categories.map(g => g.name), "资料与核对"],
    peripheralKeys,
    memoryKeys,
    peripheralFilterKeys,
    numericKeys,
    defaultFilters,
    filterKeys,
    labels,
    allowed,
    activeKeys,
  };
}
module.exports = { createConfig };
