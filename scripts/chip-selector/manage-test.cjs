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

test("Guide columns handle deletion, re-adding and parts outside the historical recommendation list", () => {
  const p = source.products.find(f => f.id === "57");
  const absent = p.orderingParts.find(x => x.number.endsWith("570VN7N6"));
  const op = {action:"edit",series:p.id,number:absent.number,part:{...absent,gpio:57}};
  const edited = apply(init,op);
  const part = p.orderingParts[0];
  const deleted = apply(edited,{action:"delete",series:p.id,number:part.number});
  const restored = apply(deleted,{action:"add",series:p.id,part});
  for (const lang of ["zh","en"]) {
    assert.equal(edited[lang],init[lang]);
    assert(!deleted[lang].includes(part.number.slice(6)));
    assert.equal(restored[lang].split(part.number).length,2);
    assert(restored[lang].includes('src="silicon.png"'));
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
