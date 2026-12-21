// Rebuild the bilingual, dependency-free page served by both Wiki sites.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const read = name => fs.readFileSync(path.join(__dirname, name), "utf8").replace(/\r\n/g, "\n");
const output = path.resolve(__dirname, "../../source/_static/芯片选型对比.html");

function compile(input = JSON.parse(read("catalog.json"))) {
  const data = structuredClone(input);
  const parts = new Set(), packages = new Set(), families = new Set();
  const roles = {
    master: "仅主模式，PCM 最高 24 位",
    both: "主从模式，全双工，PCM 最高 24 位",
    tdm: "主从模式，全双工，PCM 最高 24 位，支持 TDM",
  };
  for (const p of data.products) {
    assert(/^\w+$/.test(p.id) && !families.has(p.id), p.id);
    families.add(p.id);
    const ds = p.datasheet;
    const items = p.orderingParts;
    assert(items.length && items.every(x => !x.wiki), "公开目录不应包含内部料号。");
    const specs = p.specs;
    const distinct = field => [...new Set(items.map(item => item[field]))];
    for (const x of items) {
      assert(/^SF32LB[A-Z0-9]+$/.test(x.number) && !parts.has(x.number), x.number);
      parts.add(x.number);
      const total = nor => x.slots.reduce((sum, s) => sum + ((s.type === "NOR") === nor ? s.mb * 8 : 0), 0);
      assert.equal(total(true), x.norFlashMbit, x.number + " NOR");
      assert.equal(total(false), x.psramMbit, x.number + " PSRAM");
      assert(x.voltage[0] > 0 && x.voltage[0] <= x.voltage[1], x.number);
      for (const n of [x.norFlashMbit, x.psramMbit, x.gpio])
        assert(Number.isInteger(n) && n >= 0, x.number);
      for (const [key,n] of Object.entries({ ...p.peripheralCounts, ...x.peripheralCounts })) {
        assert(data.peripherals.some(item => item.key === key), key);
        assert(n === null || (Number.isInteger(n) && n >= 0), x.number + " " + key);
      }
      x.packageDetail = `${x.package} · ${x.packageDimensionsMM} mm · P${x.packagePitchMM}`;
      packages.add(x.packageDetail);
    }
    assert(["HS", "FS"].includes(p.usb) && ["device", "both"].includes(p.usbRole));
    // Count each controller once at its highest bus speed.
    p.peripheralCounts.USBFS = p.usb === "FS" ? p.peripheralCounts.USB : 0;
    p.peripheralCounts.USBHS = p.usb === "HS" ? p.peripheralCounts.USB : 0;
    specs.外设["USB 角色"] = p.usbRole === "device" ? "仅设备 Device" : "主机 / 设备 Host / Device";
    specs.外设["接口速率依据"] = `${ds.code} · PDF ${p.ratePage}`;
    p.partDataNote = `${ds.code} V${ds.version}，订购表第 ${ds.page} 页（PDF 第 ${ds.pdfPage} 页）。`;
    data.sources.push({id: ds.code, name: p.name + " · " + ds.code + " V" + ds.version,
      url: ds.url + "#page=" + ds.pdfPage, scope: p.partDataNote + " " + ds.status});
    const edition = ds.url.includes("-Datasheet") ? "EN" : "CN";
    p.resources.splice(2, 0, [`I²C / I²S · ${edition} PDF ${p.interfacePages}`,
      ds.url + "#page=" + p.interfacePages.split("–")[0]]);
    p.resources.splice(3, 0,
      [`USB · ${ds.code} PDF ${p.usbPage}`, ds.url + "#page=" + p.usbPage],
      [`UART / SPI / SDMMC · ${ds.code} PDF ${p.ratePage}`, ds.url + "#page=" + p.ratePage],
      [`USB · ${p.manual.code} CN PDF ${p.manual.usbPage}`, p.manual.url + "#page=" + p.manual.usbPage],
      [`I²S · ${p.manual.code} CN PDF ${p.manual.i2sPage}`, p.manual.url + "#page=" + p.manual.i2sPage],
      [`SWD · ${ds.code} PDF ${p.debugPage}`, ds.url + "#page=" + p.debugPage]);
    for (const [,url] of p.resources) assert.equal(new URL(url).protocol, "https:");
    specs.封装 = {封装: distinct("packageDetail").join("\n")};
    for (const [key,name] of [["psramMbit","合封PSRAM容量"], ["norFlashMbit","合封Flash容量"]])
      specs.存储[name] = distinct(key).sort((a,b) => a-b).join(" / ") + " Mbit，按料号";
    assert(p.btMode === "le" || p.btMode === "dual");
    assert(roles[p.i2sMode]);
    specs.蓝牙.协议 = (p.btMode === "le" ? "BLE " : "双模蓝牙 ") + p.btVersion;
    specs.蓝牙.蓝牙模式 = p.btMode === "le" ? "仅低功耗蓝牙" : "BR/EDR + BLE · LE Audio";
    specs.外设["I²C 模式与速率"] = "主从、多主、DMA，最高 3.4 Mbit/s" + (p.i2cAutoTask ? "，支持自动任务模式（AT）" : "");
    specs.外设["I²S 模式与格式"] = [roles[p.i2sMode], p.i2sRestriction].filter(Boolean).join(" · ");
    for (const { name } of data.categories.find(g => g.name === "外设").specs) {
      if (name in specs.外设) continue;
      const counts = items.map(x => name === "GPIO" ? x.gpio :
        Object.hasOwn(x.peripheralCounts ?? {}, name) ? x.peripheralCounts[name] : p.peripheralCounts[name]);
      specs.外设[name] = [...new Set(counts.map(n => n ?? "未录入"))].join(" / ");
    }
  }
  data.packageOptions = [...packages].sort((a,b) => a.localeCompare(b, "en", {numeric:true}));
  return data;
}

function bundle(input) {
  const data = compile(input);
  const items = data.products.flatMap(p => p.orderingParts);
  const replacements = {
    SERIES_COUNT: data.products.length, PART_COUNT: items.length, DATE: data.date,
    VERSION: data.version,
  };
  const modules = fs.readdirSync(path.join(__dirname, "modules")).filter(n => n.endsWith(".js")).sort();
  const factories = modules.map(file =>
    `"${file.slice(0,-3)}": function(module, exports, require) {\n${read("modules/" + file)}\n}`);
  const js = `window.SIFLI_DATA = ${JSON.stringify(data, null, 2)};
(() => {
  "use strict";
  const factories = {\n${factories.join(",\n")}\n};
  const cache = {};
  function require(name) {
    const id = name.replace(/^\\.\\//, "");
    if (cache[id]) return cache[id].exports;
    const module = cache[id] = {exports: {}};
    factories[id](module, module.exports, require);
    return module.exports;
  }
  require("main");
})();`;
  return read("index.html")
    .replace("<!doctype html>", "<!doctype html>\n<!-- Generated by scripts/chip-selector/build.cjs -->")
    .replace(/\{\{(\w+)\}\}/g, (_,key) => { assert(key in replacements); return replacements[key]; })
    .replace('<link rel="stylesheet" href="style.css" />', () => "<style>\n"+read("style.css")+"\n</style>")
    .replace(/<script src="data.js"><\/script>\s*<script src="app.js"><\/script>/,
      () => "<script>\n"+js.replace(/<\/script/gi,"<\\/script")+"\n</script>");
}
if (require.main === module) {
  const html = bundle();
  assert(!html.includes("<script src=") && !html.includes("{{"));
  if (process.argv.includes("--check")) {
    assert(fs.readFileSync(output,"utf8").replace(/\r\n/g,"\n") === html, "Rebuild the selector");
    console.log("Selector is up to date.");
  } else {
    fs.writeFileSync(output,html);
    console.log(output);
  }
}
module.exports = {compile, bundle};
