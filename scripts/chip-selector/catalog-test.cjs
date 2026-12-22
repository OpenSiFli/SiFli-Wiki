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

test("Both guides and the selector agree on full SF32LB part numbers and ordering sources", () => {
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
  assert.equal(ids({search:"52x"}).length, 5);
  assert.equal(ids({search:"52X"}).length, 6);
  assert.equal(ids({search:"sf32lb57x", voltage:"lithium"}).length, 4);
  assert.equal(ids({search:"SF32LB57X", voltage:"3.3"}).length, 4);
  assert.deepEqual(ids({series:"57", voltage:"3.3"}), []);
  assert.deepEqual(ids({series:"57X", voltage:"lithium"}), []);
  assert.equal(ids({i2sMode:"tdm", i2cMin:4, i2sMin:2, btVersion:"6.3"}).length, 8);
  assert.deepEqual(ids({series:"57X", norMin:32, psramMin:16}), ["SF32LB57GVD776"]);
  assert.deepEqual(ids({series:"57X", memoryUnit:"Mbit", norMin:256, psramMin:128}), ["SF32LB57GVD776"]);
});

test("Use exact 55x parts and 56x packages instead of family maximums", () => {
  assert.deepEqual(ids({series:"55", i2sMin:2}), ["SF32LB557VD3A6"]);
  assert.equal(ids({series:"55", i2cMin:5}).length, 3);
  assert.equal(ids({series:"55", gpioMin:114}).length, 0);
  assert.equal(ids({series:"55", bluetooth:"dual"}).length, 0);
  assert.equal(ids({series:"55", btVersion:"5.2", bluetooth:"ble"}).length, 4);
  assert.equal(ids({series:"56", package:"QFN", display:"RGB"}).length, 0);
  assert.equal(ids({series:"56", search:"RGB"}).length, 2);
  assert.equal(ids({series:"55", search:"MIPI"}).length, 3);
  assert.deepEqual(ids({search:"I²S"}),ids({search:"I2S"}));
  assert.deepEqual(ids({search:"CAN"}),ids({canMin:1}));
});

test("Unknown conditions follow each part and cannot override a failed condition", () => {
  assert.equal(find({display:"QSPI"}).length,33);
  assert.equal(find({display:"QSPI-DDR"}).length,25);
  assert.equal(find({series:"57X",display:"QSPI-DDR"}).length,4);
  assert.equal(find({series:"58",display:"QSPI-DDR"}).length,0);
  assert.equal(find({display:"EPD"}).length,8);
  const candidates = find({display:"EPD", includeUnknown:true});
  assert.equal(candidates.filter(r => r.unknown.includes("display")).length,25);
  assert.equal(find({series:"55",sdadcMin:1}).length,3);
  assert.equal(find({series:"55",sdadcMin:1,includeUnknown:true}).length,4);
  assert.equal(find({series:"55",i2sMin:3,includeUnknown:true}).length,0);
});

test("v2.8 state gets defaults for new filters, the layout and valid selections are preserved", () => {
  const store = createStore(data,config,catalog,{},()=>{});
  const state = store.sanitize({filters:{series:"57X",memoryUnit:"Mbit",norMin:"128"},
    selected:["SF32LB57GVD776","SF32LB57GVD776","removed"],view:"card"});
  assert.equal(state.filters.btVersion,"any");
  assert(!("origin" in state.filters));
  assert.equal(state.filters.norMin,"128");
  assert.deepEqual(state.selected,["SF32LB57GVD776"]);
  assert.equal(state.view,"card");
});

test("All peripheral filters are grouped once and respect the selected part", () => {
  const keys = config.peripheralGroups.flatMap(g => g.items.map(x => x.key));
  assert.deepEqual(keys.sort(),[...config.peripheralKeys].sort());
  assert.equal(keys.length, 31);
  for (const key of keys) {
    const field = key.toLowerCase() + "Min";
    const expected = data.products.flatMap(p => p.orderingParts
      .filter(x => catalog.peripheral(p,key,x) >= 1).map(x => x.number));
    assert.deepEqual(ids({[field]:1}),expected.sort(),key);
  }
  assert.equal(ids({adcchMin:12}).length,8);
  assert.equal(ids({iso7816Min:1}).length,6);
  assert.equal(ids({search:"SWD"}).length,33);
  assert.equal(ids({search:"CAN-FD"}).length,0);
  assert.equal(ids({search:"LIN"}).length,0);
  assert.equal(ids({search:"I3C"}).length,0);
  assert.equal(ids({spiMin:4, uartMin:6, canMin:2}).length,4);
  assert.deepEqual(ids({sdioMin:2,series:"55"}),["SF32LB557VD3A6"]);
});

test("FS and HS count distinct controllers, with legacy speed and role filtering", () => {
  const fs = ids({usbfsMin:1}), hs = ids({usbhsMin:1});
  assert.equal(fs.length,29);
  assert.deepEqual(hs,ids({series:"58"}));
  assert.deepEqual(ids({usbhsMin:1,usbfsMin:1}),[]);
  assert.equal(ids({usbMin:1}).length,33);
  assert.equal(ids({usbMin:2}).length,0);
  assert.deepEqual(ids({usbRole:"device"}),ids({series:"55"}));
  assert.equal(ids({usbRole:"host"}).length,29);
  assert.equal(ids({usbRole:"host", usbfsMin:1}).length,25);
  for (const p of data.products) {
    assert.equal(p.peripheralCounts.USBFS + p.peripheralCounts.USBHS, p.peripheralCounts.USB);
  }
  for(const query of ["USB HS","hs usb","USBHS","USB 2.0 HS"]) assert.deepEqual(ids({search:query}),hs);
  assert.deepEqual(ids({search:"FS USB"}),fs);
  const store = createStore(data,config,catalog,{},()=>{});
  assert.deepEqual(ids(store.sanitize({filters:{usb:"HS"}}).filters),hs);
  assert.deepEqual(ids(store.sanitize({filters:{usb:"FS"}}).filters),ids({}));
});

test("Family sources use the Wiki index and the bilingual guides retain their datasheet column", () => {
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
    const rows = guide.split(/\r?\n/).filter(line => /^\| SF32LB\w{3} \| /.test(line));
    assert.equal(rows.length, 9);
    for (const row of rows) {
      const cells = row.slice(2,-2).split(" | ");
      assert.equal(cells.length, 10);
      assert.match(cells[9], /^\[DS\d{4} V[\d.]+\]\(https:\/\/downloads\.sifli\.com\/.+\.pdf#page=\d+\)$/);
    }
    assert.doesNotMatch(guide, /草稿|\bdraft\b/i);
  }
  assert.doesNotMatch(JSON.stringify(data), /(?:DS|UM)\d{4}|\.pdf\b|#page=|\bV\d+\.\d+\.\d+/i);
});
