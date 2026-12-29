// Check the production catalog, including source attribution and family/part overrides.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { compile } = require("./build.cjs");
const { createConfig } = require("./modules/config");
const { createCatalog } = require("./modules/catalog");
const { createStore } = require("./modules/store");

const data = compile();
const config = createConfig(data);
const catalog = createCatalog(data, config, () => ({ sort: "series", filters: config.defaultFilters }));
const find = filters => catalog.results({ ...config.defaultFilters, ...filters }).flatMap(r => r.matches);
const ids = filters => find(filters).map(r => r.part.number).sort();
const numbers = (...families) => data.products.filter(p => !families.length || families.includes(p.id))
  .flatMap(p => p.orderingParts.map(x => x.number)).sort();

// Exercise optional filters independently of the current workbench visibility settings.
function withOptionalFilters(sample = structuredClone(data)) {
  for (const filter of sample.settings.filters) {
    if (["usbRole","i2sMode","i2sTdm","btVersion","bluetooth"].includes(filter.key)) {
      filter.enabled = true;
      for (const option of filter.options) option.enabled = true;
    }
  }
  sample.peripherals.find(p => p.key === "ISO7816").filter = true;
  const cfg = createConfig(sample);
  const api = createCatalog(sample, cfg, () => ({sort:"series", filters:cfg.defaultFilters}));
  const store = createStore(sample, cfg, api, {}, () => {});
  return {store, ids:filters => api.results(store.sanitize({filters}).filters)
    .flatMap(r => r.matches.map(m => m.part.number)).sort()};
}

test("The public selector and both guides agree on shared part numbers", () => {
  const all = ids({});
  const source = require("./catalog.json");
  const {verifyGuide} = require("./guides.cjs");
  const parts = source.products.flatMap(p => p.orderingParts);
  assert(parts.every(x => !x.wiki));
  assert.deepEqual(all,parts.map(x => x.number).sort());
  for (const lang of ["zh_CN", "en"]) {
    const guide = readFileSync(resolve(__dirname, "../../source", lang, "silicon/芯片型号指南.md"), "utf8");
    verifyGuide(guide, source, lang === "en");
  }
});

test("57 supply, storage, interface counts and case-sensitive family suffix", () => {
  assert.equal(ids({search:"57"}).length, 8);
  assert.equal(ids({search:"57x"}).length, 4);
  assert.equal(ids({search:"57X"}).length, 4);
  assert.equal(ids({search:"55X"}).length, 4);
  assert.deepEqual(ids({search:"52x"}), numbers("52"));
  assert.deepEqual(ids({search:"52X"}), numbers("52X"));
  assert.equal(ids({search:"sf32lb57x", voltage:"lithium"}).length, 4);
  assert.equal(ids({search:"SF32LB57X", voltage:"3.3"}).length, 4);
  assert.deepEqual(ids({series:"57", voltage:"3.3"}), []);
  assert.deepEqual(ids({series:"57X", voltage:"lithium"}), []);
  const optional = withOptionalFilters();
  assert.deepEqual(optional.ids({i2sTdm:"yes", i2cMin:4, i2sMin:2, btVersion:"6.3"}), numbers("57","57X"));
  assert.deepEqual(optional.ids({btVersion:"5.2", bluetooth:"ble"}), numbers("55"));
  assert.deepEqual(ids({series:"57X", norMin:32, psramMin:16}), ["SF32LB57GVD776"]);
  assert.deepEqual(ids({series:"57X", memoryUnit:"Mbit", norMin:256, psramMin:128}), ["SF32LB57GVD776"]);
});

test("I²S clock roles and TDM are independent and old shares require explicit support", () => {
  const optional = withOptionalFilters();
  const old = optional.store.sanitize({filters:{i2sMode:"tdm"}}).filters;
  assert.equal(old.i2sMode,"any");
  assert.equal(old.i2sTdm,"yes");
  assert.deepEqual(optional.ids(old),numbers("57","57X"));
  assert.deepEqual(optional.ids({i2sMode:"slave",i2sTdm:"yes"}),numbers("57","57X"));
  const sample = structuredClone(require("./catalog.json"));
  const family = sample.products.find(p => p.id === "57");
  family.i2sMode = "slave";
  const other = sample.products.find(p => p.id === "57X");
  other.i2sMode = "master";
  const missing = sample.products.find(p => p.id === "52");
  missing.i2sTdm = null;
  const disabled = sample.products.find(p => p.id === "52X");
  disabled.i2sTdm = false;
  sample.settings.filters.push({key:"includeUnknown",enabled:true});
  const compiled = compile(sample);
  assert(!compiled.settings.filters.some(f=>f.key==="includeUnknown"));
  const {ids:matches,store} = withOptionalFilters(compiled);
  assert(!Object.hasOwn(store.sanitize({filters:{includeUnknown:true}}).filters,"includeUnknown"));
  assert.deepEqual(matches({i2sMode:"slave",i2sTdm:"yes"}),numbers("57"));
  assert.deepEqual(matches({i2sMode:"master",i2sTdm:"yes"}),numbers("57X"));
  assert.deepEqual(matches({series:"52",i2sTdm:"yes"}),[]);
  assert.deepEqual(matches({series:"52",i2sTdm:"yes",includeUnknown:true}),[]);
  assert.deepEqual(matches({series:"52X",i2sTdm:"yes",includeUnknown:true}),[]);
  for (const search of ["TDM","I²S TDM","时分复用","支持 TDM"])
    assert.deepEqual(matches({search}),numbers("57","57X"));
  const details = id => compiled.products.find(p => p.id === id).specs.外设["I²S 模式与格式"];
  assert.match(details("57"),/仅从模式.*全双工.*支持 TDM/);
  assert.match(details("57X"),/仅主模式.*全双工.*支持 TDM/);
  assert.match(details("52X"),/不支持 TDM/);
  assert.match(details("52"),/不支持 TDM/);
});

test("I²C automatic tasks require explicit support even for legacy catalogs", () => {
  const sample = structuredClone(require("./catalog.json"));
  const set = (id, value) => {sample.products.find(p=>p.id===id).i2cAutoTask=value;};
  set("52",null);
  set("52X",false);
  const compiled = compile(sample);
  const details = id => compiled.products.find(p=>p.id===id).specs.外设["I²C 模式与速率"];
  assert.match(details("52"),/不支持自动任务模式/);
  assert.match(details("52X"),/不支持自动任务模式/);
  for (const id of ["57","57X"]) assert.match(details(id),/，支持自动任务模式/);
  const {ids:matches} = withOptionalFilters(compiled);
  for (const search of ["AT","I²C AT","I2C 自动任务","自动任务模式","支持自动任务"])
    assert.deepEqual(matches({search,includeUnknown:true}),numbers("57","57X"));
  assert.deepEqual(matches({search:"I²C AT",series:"52X"}),[]);
  assert.deepEqual(matches({search:"自动任务",series:"57X"}),numbers("57X"));
});

test("Counts are nonnegative, legacy null means zero and omitted overrides inherit", () => {
  for (const p of require("./catalog.json").products) {
    for (const attr of ["epaper","i2sTdm","i2cAutoTask"]) assert.equal(typeof p[attr],"boolean");
    for (const part of p.orderingParts) {
      for (const [key,n] of Object.entries({...p.peripheralCounts,...part.peripheralCounts,GPIO:part.gpio,GPO:part.gpo}))
        assert(Number.isInteger(n) && n>=0,part.number+" "+key);
    }
  }
  const sample=structuredClone(require("./catalog.json"));
  const p=sample.products.find(p=>p.id==="57");
  p.peripheralCounts.SPI=null;
  p.epaper=null;
  const [first,second]=p.orderingParts;
  first.gpo=null;
  first.peripheralCounts={I2C:null,I2S:null};
  const compiled=compile(sample);
  const family=compiled.products.find(p=>p.id==="57");
  assert.equal(family.peripheralCounts.SPI,0);
  assert.equal(family.epaper,false);
  assert.equal(family.orderingParts[0].gpo,0);
  assert.equal(catalog.peripheral(family,"I2C",family.orderingParts[0]),0);
  assert.equal(catalog.peripheral(family,"I2C",family.orderingParts[1]),p.peripheralCounts.I2C);
  const {createComparison}=require("./modules/comparison");
  const {comparisonRaw}=createComparison({catalog,config,formatters:require("./modules/format").createFormat()});
  const part={...family,part:family.orderingParts[0]};
  for(const name of ["I²C 模式与速率","I²S 模式与格式","SPI 时钟","SPI 数据宽度"])
    assert.equal(comparisonRaw(part,"外设",name),"不支持");
  const {ids:matches}=withOptionalFilters(compiled);
  for (const filter of [{i2cMin:1},{i2sTdm:"yes"},{i2sMode:"master"},{search:"TDM"},{search:"AT"}]) {
    const selected=matches({series:"57",includeUnknown:true,...filter});
    assert(!selected.includes(first.number));
    assert(selected.includes(second.number));
  }
});

test("Two-digit family search handles a new x or X variant and leaves unrelated numbers searchable", () => {
  const sample = structuredClone(data);
  const variant = (id, family) => {
    const p = sample.products.find(p=>p.id===id);
    p.name = "SF32LB" + family;
    p.id = family.replace(/x$/,"");
    p.tags.push("98");
  };
  variant("52","61x");
  variant("52X","61X");
  variant("55","62X");
  variant("56","63x");
  const {ids:matches} = withOptionalFilters(sample);
  for (const search of ["61","SF32LB61"]) assert.deepEqual(matches({search}),numbers("52","52X"));
  assert.deepEqual(matches({search:"61X"}),numbers("52X"));
  assert.deepEqual(matches({search:"sf32lb61x"}),numbers("52"));
  assert.deepEqual(matches({search:"62x"}),numbers("55"));
  assert.deepEqual(matches({search:"63X"}),numbers("56"));
  assert(matches({search:"98"}).includes(numbers("56")[0]));
});

test("Use exact 55x parts and 56x packages instead of family maximums", () => {
  assert.deepEqual(ids({series:"55", i2sMin:2}), ["SF32LB557VD3A6"]);
  assert.equal(ids({series:"55", i2cMin:5}).length, 3);
  assert.equal(ids({series:"55", gpioMin:114}).length, 0);
  assert.equal(ids({series:"55", bluetooth:"dual"}).length, 0);
  assert.equal(ids({series:"56", package:"QFN", display:"RGB"}).length, 0);
  assert.equal(ids({series:"56", search:"RGB"}).length, 2);
  assert.equal(ids({series:"55", search:"MIPI"}).length, 3);
  assert.deepEqual(ids({search:"I²S"}),ids({search:"I2S"}));
  assert.deepEqual(ids({search:"CAN"}),ids({canMin:1}));
});

test("Unlisted displays and peripheral counts never satisfy a request", () => {
  assert.deepEqual(ids({display:"QSPI"}),numbers());
  assert.deepEqual(ids({display:"QSPI-DDR"}),numbers("52","52X","56","57","57X"));
  assert.equal(find({series:"57X",display:"QSPI-DDR"}).length,4);
  assert.equal(find({series:"58",display:"QSPI-DDR"}).length,0);
  assert.equal(find({display:"EPD"}).length,8);
  assert.deepEqual(ids({display:"EPD",includeUnknown:true}),numbers("57","57X"));
  assert.equal(find({series:"55",sdadcMin:1}).length,3);
  assert.equal(find({series:"55",sdadcMin:1,includeUnknown:true}).length,3);
  assert.equal(find({series:"55",i2sMin:3,includeUnknown:true}).length,0);
});

test("v2.8 state gets defaults for new filters, the layout and valid selections are preserved", () => {
  const store = createStore(data,config,catalog,{},()=>{});
  const state = store.sanitize({filters:{series:"57X",memoryUnit:"Mbit",norMin:"128"},
    selected:["SF32LB57GVD776","SF32LB57GVD776","removed"],view:"card"});
  assert.equal(withOptionalFilters().store.sanitize({filters:{}}).filters.btVersion,"any");
  const saved = {usbRole:"device", i2sMode:"tdm", btVersion:"5.2", bluetooth:"ble", iso7816Min:1};
  const restored = store.sanitize({filters:saved}).filters;
  for (const key of Object.keys(saved)) {
    if (!config.filterKeys.includes(key)) assert(!Object.hasOwn(restored,key),key);
    else if (config.options.has(key) && !config.options.get(key).has(saved[key]))
      assert.equal(restored[key],config.defaultFilters[key],key);
  }
  assert(!("origin" in state.filters));
  assert.equal(state.filters.norMin,"128");
  assert.deepEqual(state.selected,["SF32LB57GVD776"]);
  assert.equal(state.view,"card");
});

test("All peripheral filters are grouped once and respect the selected part", () => {
  const keys = config.peripheralGroups.flatMap(g => g.items.map(x => x.key));
  assert.deepEqual(keys.sort(),data.peripherals.filter(x=>x.filter).map(x=>x.key).sort());
  assert.equal(keys.length, new Set(keys).size);
  for (const key of keys) {
    const field = key.toLowerCase() + "Min";
    const expected = data.products.flatMap(p => p.orderingParts
      .filter(x => catalog.peripheral(p,key === "USBFS" ? "USB" : key,x) >= 1).map(x => x.number));
    assert.deepEqual(ids({[field]:1}),expected.sort(),key);
  }
  // ADC channel counts remain in the data even when the filter is not offered.
  const sample = structuredClone(data);
  if (!sample.peripherals.some(x => x.key === "ADCCH"))
    sample.peripherals.push({...sample.peripherals.find(x => x.key === "ADC"),key:"ADCCH",label:"ADC 通道"});
  sample.peripherals.find(x => x.key === "ADCCH").filter = true;
  assert.deepEqual(withOptionalFilters(sample).ids({adcchMin:12}),numbers("57","57X"));
  assert.deepEqual(withOptionalFilters().ids({iso7816Min:1}),numbers("56"));
  assert.deepEqual(ids({search:"SWD"}),numbers());
  assert.equal(ids({search:"CAN-FD"}).length,0);
  assert.equal(ids({search:"LIN"}).length,0);
  assert.equal(ids({search:"I3C"}).length,0);
  assert.deepEqual(ids({spiMin:4, uartMin:6, canMin:2}),numbers("58"));
  assert.deepEqual(ids({sdioMin:2,series:"55"}),["SF32LB557VD3A6"]);
});

test("HS satisfies FS but a single controller cannot meet two simultaneous requirements", () => {
  const fs = ids({usbfsMin:1}), hs = ids({usbhsMin:1});
  assert.deepEqual(fs,numbers());
  assert.deepEqual(ids({series:"58",usbfsMin:"1",usbhsMin:"0"}),numbers("58"));
  assert.deepEqual(hs,ids({series:"58"}));
  assert.deepEqual(ids({usbhsMin:1,usbfsMin:1}),[]);
  assert.deepEqual(ids({usbfsMin:2}),[]);
  assert.deepEqual(ids({usbMin:1}),numbers());
  assert.equal(ids({usbMin:2}).length,0);
  const optional = withOptionalFilters();
  assert.deepEqual(optional.ids({usbRole:"device"}),ids({series:"55"}));
  assert.deepEqual(optional.ids({usbRole:"host"}),numbers("52","52X","56","57","57X","58"));
  assert.deepEqual(optional.ids({usbRole:"host", usbfsMin:1}),numbers("52","52X","56","57","57X","58"));
  for (const p of data.products) {
    assert.equal(p.peripheralCounts.USBFS + p.peripheralCounts.USBHS, p.peripheralCounts.USB);
  }
  for(const query of ["USB HS","hs usb","USBHS","USB 2.0 HS"]) assert.deepEqual(ids({search:query}),hs);
  for(const query of ["USB FS","fs usb","USBFS","USB 2.0 FS"]) assert.deepEqual(ids({search:query}),fs);
  const store = createStore(data,config,catalog,{},()=>{});
  assert.deepEqual(ids(store.sanitize({filters:{usb:"HS"}}).filters),hs);
  assert.deepEqual(ids(store.sanitize({filters:{usb:"FS"}}).filters),fs);
  assert.equal(store.sanitize({filters:{usb:"FS"}}).filters.usbfsMin,"1");
  assert.deepEqual(ids(store.sanitize({filters:{usb:"FS",usbhsMin:1}}).filters),hs);
});

test("FS can use spare HS controllers even with the HS and total filters hidden", () => {
  const sample = structuredClone(require("./catalog.json"));
  const family = sample.products.find(p => p.id === "58");
  family.peripheralCounts.USB = 2;
  function matches(filters) {
    const data = compile(sample), cfg = createConfig(data);
    const api = createCatalog(data,cfg,() => ({sort:"series"}));
    const store = createStore(data,cfg,api,{},()=>{});
    return api.results(store.sanitize({filters:{series:"58",...filters}}).filters)
      .flatMap(row => row.matches.map(m => m.part.number)).sort();
  }
  assert.deepEqual(matches({usbfsMin:"1",usbhsMin:"1"}),numbers("58"));
  assert.deepEqual(matches({usbfsMin:"2",usbhsMin:"1"}),[]);
  for (const item of sample.peripherals) if (["USB","USBHS"].includes(item.key)) item.filter = false;
  assert.deepEqual(matches({usbfsMin:"2",usbhsMin:"1"}),numbers("58"));
  family.peripheralCounts.USB = 0;
  assert.deepEqual(matches({usbfsMin:1}),[]);
  family.peripheralCounts.USB = null;
  assert.deepEqual(matches({usbfsMin:1}),[]);
  assert.deepEqual(matches({usbfsMin:1,includeUnknown:true}),[]);
  assert.deepEqual(withOptionalFilters(compile(sample)).ids({series:"58",usbRole:"host"}),[]);
});

test("Family sources use the Wiki index and both guides retain the numbering rules and live comparison link", () => {
  for (const lang of ["zh","en"]) {
    const anchors = new Set();
    for (const p of data.products) {
      const url = new URL(p.docs[lang]);
      assert.equal(url.origin, "https://wiki.sifli.com");
      assert.equal(url.pathname, (lang === "en" ? "/en" : "") + "/docs/product-index.html");
      assert(url.hash.startsWith("#" + p.name.toLowerCase()));
      assert(!anchors.has(url.hash));
      anchors.add(url.hash);
    }
    const guide = readFileSync(resolve(__dirname, "../../source", lang === "en" ? "en" : "zh_CN", "silicon/芯片型号指南.md"), "utf8");
    assert.match(guide, /^## .*SF32LB5xyZxYx6/m);
    assert.equal(guide.match(/^[ \t]*\|?\s*Part #\s*\|/gm).length,6);
    assert.match(guide, /## (?:芯片型号对比表|Chip Model Comparison Table)\s+[^\n]*\(chip-selector\.md\)/);
    assert.doesNotMatch(guide, /<img src="silicon\.png"/);
    assert.doesNotMatch(guide, /接口与蓝牙版本说明|Interfaces and Bluetooth versions|草稿|\bdraft\b/i);
  }
  assert.doesNotMatch(JSON.stringify(data), /(?:DS|UM)\d{4}|\.pdf\b|#page=|\bV\d+\.\d+\.\d+/i);
});

test("The recommended 523L and 557 variants match the ordering tables", () => {
  const get = series => data.products.find(p => p.id === series).orderingParts;
  const entry = get("52").find(x => x.number === "SF32LB523LUB6");
  assert.equal(entry.package,"QFN68L");
  assert.equal(entry.psramMbit,32);
  const bga = get("55").find(x => x.number === "SF32LB557VD3A6");
  assert.equal(bga.package,"BGA169");
  assert.deepEqual([bga.hcpuGpio,bga.gpio-bga.hcpuGpio,bga.gpio],[71,42,113]);
  assert.deepEqual([bga.psramMbit,bga.norFlashMbit],[144,8]);
  for (const lang of ["zh_CN","en"]) {
    const path = file => readFileSync(resolve(__dirname,"../../source",lang,file),"utf8");
    assert(path("hardware/SF32LB55x-HW-Application.md").includes(bga.number));
    assert.match(path("diagrams/sf32lb55x.svg"),/113 (?:个 )?GPIO/);
  }
});
