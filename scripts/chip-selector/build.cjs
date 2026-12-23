// Rebuild the bilingual, dependency-free page served by both Wiki sites.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const read = name => fs.readFileSync(path.join(__dirname, name), "utf8").replace(/\r\n/g, "\n");
const output = path.resolve(__dirname, "../../source/_static/芯片选型对比.html");
const packageLabel = x => `${x.package} · ${x.packageDimensionsMM} mm · P${x.packagePitchMM}`;

// Keep edited captions, visibility and ordering when a model changes. Only public
// parts can contribute auto-generated choices. The raw settings also feed WikiAdmin.
function syncOptions(data) {
  const families = data.products;
  const unique = values => [...new Set(values)].sort((a,b) => a.localeCompare(b,"en",{numeric:true}));
  const sources = {
    series: families.map(p => [p.id, p.name]),
    btVersion: unique(families.map(p => p.btVersion)).map(v => [v,v]),
    package: unique(families.flatMap(p => p.orderingParts.map(packageLabel))).map(v => [v,v]),
  };
  for (const f of data.settings.filters) {
    if (!Object.hasOwn(sources, f.key)) continue;
    const pending = new Map(sources[f.key]);
    f.options = f.options.filter(o => !o.auto || pending.delete(o.value));
    for (const [value,label] of pending) {
      assert(!f.options.some(o => o.value === value), "自动选项与已有选项重复 " + label);
      f.options.push({value,label,en:"",enabled:true,auto:true});
    }
  }
}

function compile(input = JSON.parse(read("catalog.json"))) {
  const data = structuredClone(input);
  syncOptions(data);
  // The workbench keeps removed built-in definitions for one-click recovery.
  data.settings.filters=data.settings.filters.filter(f=>!f.removed && f.key!=="includeUnknown");
  data.settings.facts=data.settings.facts.filter(f=>!f.removed);
  for (const f of data.settings.filters) if (f.options) f.options=f.options.filter(o=>!o.removed);
  const index = data.sources.find(s => s.id === "index");
  const parts = new Set(), packages = new Set(), families = new Set();
  const roles = {master: "仅主模式", slave: "仅从模式", both: "主从模式"};
  for (const p of data.products) {
    assert(/^\w+$/.test(p.id) && !families.has(p.id), p.id);
    families.add(p.id);
    const items = p.orderingParts;
    assert(items.length && items.every(x => !x.wiki), "公开目录不应包含内部料号。");
    const specs = p.specs;
    // Older catalogs used null for unlisted counts and capabilities. A missing
    // part override still inherits the family value, an explicit null means zero.
    for (const counts of [p.peripheralCounts,...items.map(x=>x.peripheralCounts ?? {})]) {
      for (const key of Object.keys(counts)) if (key !== "GPIO") counts[key] ??= 0;
    }
    for (const key of ["epaper","i2sTdm","i2cAutoTask"]) {
      p[key] ??= false;
      assert.equal(typeof p[key],"boolean",p.id+" "+key);
    }
    const distinct = field => [...new Set(items.map(item => item[field]))];
    for (const x of items) {
      x.gpo ??= 0;
      assert(/^SF32LB[A-Z0-9]+$/.test(x.number) && !parts.has(x.number), x.number);
      parts.add(x.number);
      const total = nor => x.slots.reduce((sum, s) => sum + ((s.type === "NOR") === nor ? s.mb * 8 : 0), 0);
      assert.equal(total(true), x.norFlashMbit, x.number + " NOR");
      assert.equal(total(false), x.psramMbit, x.number + " PSRAM");
      assert(x.voltage[0] > 0 && x.voltage[0] <= x.voltage[1], x.number);
      for (const n of [x.norFlashMbit, x.psramMbit, x.gpio, x.gpo])
        assert(Number.isInteger(n) && n >= 0, x.number);
      for (const [key,n] of Object.entries({ ...p.peripheralCounts, ...x.peripheralCounts })) {
        // Removing a display definition leaves the original measurements intact.
        assert(/^[A-Z][A-Z0-9_]{1,23}$/.test(key), key);
        assert((key === "GPIO" && n === null) || (Number.isInteger(n) && n >= 0), x.number + " " + key);
      }
      x.packageDetail = packageLabel(x);
      packages.add(x.packageDetail);
    }
    assert(["HS", "FS"].includes(p.usb) && ["device", "both"].includes(p.usbRole));
    // Count each controller once at its highest bus speed.
    p.peripheralCounts.USBFS = p.usb === "FS" ? p.peripheralCounts.USB : 0;
    p.peripheralCounts.USBHS = p.usb === "HS" ? p.peripheralCounts.USB : 0;
    specs.外设["USB 角色"] = p.usbRole === "device" ? "仅设备 Device" : "主机 / 设备 Host / Device";
    // Link to each family's documentation index, independent of PDF revisions.
    p.docs = {
      zh: index.url + "#" + p.docSection.zh,
      en: index.enUrl + "#" + p.docSection.en,
    };
    for (const url of [...Object.values(p.docs), ...p.resources.map(r => r[1])])
      assert.equal(new URL(url).protocol, "https:");
    specs.封装 = {...specs.封装, 封装: distinct("packageDetail").join("\n")};
    for (const [key,name] of [["psramMbit","合封PSRAM容量"], ["norFlashMbit","合封Flash容量"]])
      specs.存储[name] = distinct(key).sort((a,b) => a-b).join(" / ") + " Mbit，按料号";
    assert(p.btMode === "le" || p.btMode === "dual");
    assert(Object.hasOwn(roles,p.i2sMode),p.id + " I²S");
    specs.蓝牙.协议 = (p.btMode === "le" ? "BLE " : "双模蓝牙 ") + p.btVersion;
    specs.蓝牙.蓝牙模式 = p.btMode === "le" ? "仅低功耗蓝牙" : "BR/EDR + BLE · LE Audio";
    const at = p.i2cAutoTask ? "，支持自动任务模式（AT）" : "，不支持自动任务模式（AT）";
    specs.外设["I²C 模式与速率"] = "主从、多主、DMA，最高 3.4 Mbit/s" + at;
    const tdm = p.i2sTdm ? "支持 TDM" : "不支持 TDM";
    specs.外设["I²S 模式与格式"] = [roles[p.i2sMode],p.i2sFormat,tdm,p.i2sRestriction].filter(Boolean).join(" · ");
    for (const { name } of data.categories.find(g => g.name === "外设").specs) {
      if (name in specs.外设) continue;
      if (!Object.hasOwn(p.peripheralCounts,name)) continue;
      const counts = items.map(x => name === "GPIO" ? x.gpio :
        Object.hasOwn(x.peripheralCounts ?? {}, name) ? x.peripheralCounts[name] : p.peripheralCounts[name]);
      specs.外设[name] = [...new Set(counts.map(n => n ?? 0))].join(" / ");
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
module.exports = {compile, bundle, syncOptions};
