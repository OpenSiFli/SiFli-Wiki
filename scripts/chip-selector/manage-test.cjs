"use strict";
const assert = require("node:assert/strict");
const {test} = require("node:test");
const {readFileSync} = require("node:fs");
const {resolve} = require("node:path");
const {plan,readPart} = require("./manage.cjs");
const {bundle} = require("./build.cjs");
const source = require("./catalog.json");
const guide = lang => readFileSync(resolve(__dirname, "../../source", lang, "silicon/芯片型号指南.md"), "utf8");
const init = {catalog:source, private:{}, zh:guide("zh_CN"), en:guide("en")};

function apply(state, operation) {
  const x = plan({...structuredClone(state), operation});
  return {catalog:JSON.parse(x.catalog), private:JSON.parse(x.private), zh:x.zh, en:x.en, html:x.html};
}

test("Every existing model survives form normalization without a field or unit change", () => {
  for (const p of source.products) for (const part of p.orderingParts)
    assert.deepEqual(readPart(p,part,part),part);
});

test("An internal record never reaches the public catalog, bundle or bilingual guides", () => {
  for (const p of source.products) {
    const series = p.id;
    const number = p.orderingParts[0].number + "TEST";
    const part = {...p.orderingParts[0], number, wiki:true};
    const added = apply(init, {action:"add", series, part});
    assert.equal(added.private[series][0].number, number);
    assert.deepEqual(added.catalog,source);
    assert.equal(added.html, bundle(source));
    assert.equal(added.zh,init.zh);
    assert.equal(added.en,init.en);
    const edit = {action:"edit", series, number};
    const visible = apply(added,{...edit,part:{...part,wiki:false,peripheralCounts:{I2C:0,SPI:null}}});
    const saved = visible.catalog.products.find(p=>p.id===series).orderingParts.find(x=>x.number===number);
    assert.deepEqual(saved.peripheralCounts,{I2C:0,SPI:0});
    for (const key of ["zh","en","html"]) assert(visible[key].includes(number));
    assert(!JSON.stringify(visible.private).includes(number));
    const hidden = apply(visible,{...edit,part});
    for (const key of ["zh","en","html"]) assert(!hidden[key].includes(number));
    const removed = apply(hidden, {action:"delete",series,number});
    assert.deepEqual(removed.private,{});
    assert.equal(removed.zh,init.zh);
    assert.equal(removed.en,init.en);
  }
});

test("Both guides contain the same recommended models in the same order", () => {
  const names = text => text.split(/\r?\n/).filter(row => /^Part #\s*\|/.test(row))
    .map(row => row.split("|").slice(1).map(n => n.trim()));
  assert.deepEqual(names(init.en), names(init.zh));
});

test("An edit changes only its column and a guide-only part can be added without duplication", () => {
  const p = source.products.find(f => f.id === "52");
  const part = p.orderingParts[0];
  const number = "SF32LB520U36";
  const header = text => text.split(/\r?\n/).find(s => /^Part #.*520U36/.test(s));
  const edit = {action:"edit",series:p.id,number:part.number,part:{...part, gpio:part.gpio + 1}};
  const edited = apply(init,edit);
  assert(!edited.html.includes(number));
  // Build a legacy guide fixture from public columns without requiring retired models in the live guide.
  const legacy = apply(edited,{action:"add",series:p.id,part:{...part,number}});
  const archived = {...edited,zh:legacy.zh,en:legacy.en};
  assert.throws(() => apply(archived,{action:"add",series:p.id,part:{...part,number,wiki:true}}),/内部料号/);
  const added = apply(archived,{action:"add",series:p.id,part:{...part,number}});
  for (const lang of ["zh","en"]) {
    const original = init[lang].split(/\r?\n/);
    const changed = edited[lang].split(/\r?\n/).filter((row,i) => row !== original[i]);
    assert.equal(changed.length,1);
    assert.match(changed[0], /GPIOs\s*\|/);
    const row = original.find(s => /^Part #/.test(s) && s.includes(part.number.slice(6)));
    const col = row.split("|").findIndex(x => x.trim() === part.number.slice(6));
    assert(col > 0);
    const cells = s => s.split("|").map(x => x.trim());
    const expected = cells(original[edited[lang].split(/\r?\n/).indexOf(changed[0])]);
    assert.equal(expected[col],String(part.gpio));
    expected[col] = String(part.gpio+1);
    assert.deepEqual(cells(changed[0]),expected);
    assert(edited[lang].includes(row));
    assert.equal(header(added[lang]).match(/520U36/g).length,1);
    const bad = init[lang].replace(row,row.replace("525UC6",part.number.slice(6)));
    assert.throws(() => apply({...init,[lang]:bad},edit), /型号指南/);
  }
});

test("Both guides update 570 and handle deletion and re-adding of a public part", () => {
  const p = source.products.find(f => f.id === "57");
  const bga = p.orderingParts.find(x => x.number.endsWith("570VN7N6"));
  const op = {action:"edit",series:p.id,number:bga.number,part:{...bga,gpio:57}};
  const edited = apply(init,op);
  const part = p.orderingParts.find(x => x !== bga);
  const deleted = apply(edited,{action:"delete",series:p.id,number:part.number});
  const restored = apply(deleted,{action:"add",series:p.id,part});
  for (const lang of ["zh","en"]) {
    assert.notEqual(edited[lang],init[lang]);
    const gpio = edited[lang].split(/\r?\n/).find(row => row.includes("of GPIOs"));
    assert.equal(gpio.split("|")[1].trim(),"57");
    assert(!deleted[lang].includes(part.number.slice(6)));
    assert.equal(restored[lang].split(part.number).length,2);
    assert(restored[lang].includes("(chip-selector.md)"));
  }
});

test("Reject duplicate parts, stale tables, invalid counts, storage and voltage", () => {
  const p = source.products.find(f => f.id === "57");
  const part = p.orderingParts[0];
  const op = {action:"edit",series:p.id,number:part.number};
  assert.throws(() => apply(init,{action:"add",series:p.id,part}), /已存在/);
  assert.throws(() => apply({...init,en:init.en.replace(part.number.slice(6),"gone")}, {...op,part:{...part,gpio:42}}), /型号指南/);
  for (const patch of [{voltage:[4,3]}, {gpio:-1}, {slots:[]}, {peripheralCounts:{UART:-1}}, {number:"SF32LB57XTEST"}])
    assert.throws(() => apply(init,{...op,part:{...part,...patch}}));
  const invalid = structuredClone(source);
  invalid.products[0].orderingParts[0].wiki = true;
  assert.throws(() => bundle(invalid), /内部料号/);
});

test("Stale storage, supply, dimensions and missing 570 are rejected", () => {
  const {verifyGuide} = require("./guides.cjs");
  for (const lang of ["zh","en"]) {
    const text = init[lang];
    const reject = guide => assert.throws(() => verifyGuide(guide,source,lang==="en"),/型号指南/);
    reject(text.replace(/^(MPI5 Boot SiP\s*\|\s*512KB NOR\s*\|\s*)512KB NOR/m,(_,prefix) => prefix+"1MB NOR"));
    reject(text.replace("1.7~3.6V","1.71~3.63V"));
    reject(text.replace("5.4x4.4x0.98","5.4x4.4x1.03"));
    reject(text.replace("1.8V/3.3V","3.3V"));
    reject(text.replace(/^(LCPU GPIOs\s*\|\s*)60/m,(_,prefix) => prefix+"66"));
    reject(text.replace(/^GPO\s*\|\s*6/m,"GPO | 0"));
    reject(text.replace(/^Part #[^\n]*570VN7N6[^\r\n]*(?:\r?\n[^\n]*\|[^\n]*)+/m, table =>
      table.split("\n").map(line => line.replace(/\|[^|]+\|/,"|")).join("\n")));
  }
});

test("Editor-added outer pipes do not shift guide columns", () => {
  const p = source.products.find(f => f.id === "57");
  const part = p.orderingParts.find(x => x.number.endsWith("570VN7N6"));
  const zh = init.zh.replace(/^Part #[^\n]*570VN7N6[^\r\n]*(?:\r?\n[^\n]*\|[^\n]*)+/m,
    table => table.replace(/^([^\r\n]+)/gm,"| $1 |"));
  const edited = apply({...init,zh},{action:"edit",series:p.id,number:part.number,part:{...part,gpo:5}});
  assert.match(edited.zh,/^\| GPO\s*\|\s*5\s*\|.*\|$/m);
  assert.match(edited.en,/^GPO\s*\|\s*5\s*\|/m);
});

test("A series display change keeps per-device overrides in both guides", () => {
  const values = {"55":"SPI / JDI","56":"SPI / DSPI"};
  const next = apply(init, {
    action:"configure",settings:source.settings,peripherals:source.peripherals,
    counts:Object.fromEntries(source.products.map(p => [p.id,p.peripheralCounts])),
    extra:{specs:[{group:"图形",name:"显示接口",values}]},
  });
  for (const lang of ["zh","en"]) {
    const rows = next[lang].split(/\r?\n/).filter(s => /^Display Interface\s*\|/.test(s));
    assert.equal(rows.length,2);
    for (const row of rows) {
      const [,override,...others] = row.split("|").map(x => x.trim());
      const id = override === "SPI / DSPI / QSPI-DDR" ? "56" : "55";
      const product = source.products.find(p => p.id === id);
      assert.equal(override,product.orderingParts.find(x => x.display).display);
      assert.deepEqual(others,product.orderingParts.filter(x => !x.display).map(() => values[id]));
    }
  }
});

test("Re-adding a known 57 or 58 device keeps the documented guide-only rows", () => {
  for (const series of ["57","57X","58"]) {
    const parts = source.products.find(p => p.id === series).orderingParts;
    const part = series === "58" ? parts.at(-1) : parts.find(x => x.package === "BGA112");
    const deleted = apply(init,{action:"delete",series,number:part.number});
    const restored = apply(deleted,{action:"add",series,part});
    for (const lang of ["zh","en"]) {
      const table = restored[lang].split(/\r?\n\r?\n/).find(t => t.includes(part.number));
      const cells = table.split(/\r?\n/).map(line => line.split("|").at(-1).trim());
      assert(!cells.includes("—"));
      if (series === "58") assert.deepEqual(cells.slice(5,9),["154","94","60","6"]);
      else assert.equal(cells.at(-2),"1.8V/3.3V");
    }
  }
});
