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

test("Editing a part preserves guide-only rows and datasheets without adding parts to the selector", () => {
  const p = source.products.find(f => f.id === "52");
  const part = p.orderingParts[0];
  const number = "SF32LB520U36";
  const row = text => text.split(/\r?\n/).filter(s => s.startsWith("| " + number + " | "));
  const edit = {action:"edit",series:p.id,number:part.number,part:{...part, gpio:part.gpio + 1}};
  const edited = apply(init,edit);
  assert(!edited.html.includes(number));
  const added = apply(edited,{action:"add",series:p.id,part:{...part,number}});
  for (const lang of ["zh","en"]) {
    assert.equal(row(init[lang]).length,1);
    assert.deepEqual(row(edited[lang]),row(init[lang]));
    assert.equal(row(added[lang]).length,1);
    const refs = text => text.match(/\[DS[^\n]+/g);
    assert.deepEqual(refs(edited[lang]),refs(init[lang]));
    assert.throws(() => apply({...init,[lang]:init[lang] + "\n" + row(init[lang])[0]},edit), /型号指南/);
  }
});

test("Reject duplicate parts, stale tables, invalid counts, storage and voltage", () => {
  const p = source.products.find(f => f.id === "57");
  const part = p.orderingParts[0];
  const op = {action:"edit",series:p.id,number:part.number};
  assert.throws(() => apply(init,{action:"add",series:p.id,part}), /已存在/);
  assert.throws(() => apply({...init,en:init.en.replace(part.number,"gone")}, {...op,part:{...part,gpio:42}}));
  for (const patch of [{voltage:[4,3]}, {gpio:-1}, {slots:[]}, {peripheralCounts:{UART:-1}}, {number:"SF32LB57XTEST"}])
    assert.throws(() => apply(init,{...op,part:{...part,...patch}}));
  const invalid = structuredClone(source);
  invalid.products[0].orderingParts[0].wiki = true;
  assert.throws(() => bundle(invalid), /内部料号/);
});
