"use strict";
const assert = require("node:assert/strict");
const {test} = require("node:test");
const {readFileSync} = require("node:fs");
const {resolve} = require("node:path");
const {plan} = require("./manage.cjs");
const {compile} = require("./build.cjs");
const guide = lang => readFileSync(resolve(__dirname,"../../source",lang,"silicon/芯片型号指南.md"),"utf8");
const init = {catalog:require("./catalog.json"),private:{},zh:guide("zh_CN"),en:guide("en")};
const find = (state,id) => state.catalog.products.find(p => p.id===id);
function apply(state, operation) {
  const out = plan(structuredClone({...state,operation}));
  return {...out,catalog:JSON.parse(out.catalog),private:JSON.parse(out.private)};
}
function add(series="59") {
  const template = "57";
  const name = "SF32LB"+series.slice(0,2);
  const number = name+(series.endsWith("X")?"A":"3")+"TEST6";
  const family = {label:"验证",summary:"系列说明",docSection:{zh:"sample-cn",en:"sample-en"}};
  const part = {...find(init,template).orderingParts[0],number,wiki:false};
  return {action:"addSeries",template,series,family,part};
}
const remove = (state,series) => ({action:"deleteSeries",series,confirmName:find(state,series).name});
const choices = (state,key) => state.catalog.settings.filters.find(f=>f.key===key).options;

test("A new family inherits specification defaults and only its own first public part", () => {
  const baseline = structuredClone(init);
  const source = find(baseline,"57");
  source.notes = ["独有说明"];
  const privatePart = {...source.orderingParts[0],number:"SF32LB573TESTP",wiki:true};
  baseline.private["57"] = [privatePart];
  for (const series of ["59","59X","61"]) {
    const op = add(series);
    const saved = apply(baseline,op);
    const p = find(saved,series);
    assert.equal(p.name,"SF32LB"+series.slice(0,2)+(series.endsWith("X")?"X":"x"));
    assert.deepEqual(p.orderingParts.map(x=>x.number),[op.part.number]);
    assert.equal(p.orderingParts[0].wiki,undefined);
    assert.deepEqual(p.peripheralCounts,source.peripheralCounts);
    assert.deepEqual(p.specs,source.specs);
    assert.deepEqual(p.docSection,op.family.docSection);
    assert.deepEqual([p.tags,p.notes,p.resources],[[],[],[]]);
    assert.deepEqual(saved.private,baseline.private);
    assert(!saved.html.includes(privatePart.number));
    assert(saved.html.includes(op.part.number));
    assert(choices(saved,"series").some(x=>x.value===series && x.auto && x.enabled));
    assert.deepEqual(saved.catalog.products.slice(0,-1),baseline.catalog.products);
    const second = {...op.part,number:op.part.number+"B"};
    const added = apply(saved,{action:"add",series,part:second});
    const edited = apply(added,{action:"edit",series,number:second.number,part:{...second,gpio:8}});
    const removed = apply(edited,{action:"delete",series,number:second.number});
    const deleted = apply(removed,remove(removed,series));
    for (const step of [saved,added,edited,removed,deleted]) {
      assert.equal(step.zh,init.zh);
      assert.equal(step.en,init.en);
    }
    assert(!find(deleted,series));
    assert(!deleted.html.includes(op.part.number));
    assert(!choices(deleted,"series").some(x=>x.value===series));
  }
});

test("Family removal cleans filter, fact and custom field references without altering historical tables", () => {
  const start = structuredClone(init);
  const p = find(start,"52X");
  const keep = find(start,"52");
  const n = keep.orderingParts[0].number;
  start.catalog.settings.facts[0].values = {52:"keep","52X":"remove"};
  start.catalog.settings.seriesFields = [{key:"test",label:"测试",
    values:{52:"keep","52X":"remove"},valuesEn:{52:"retained","52X":"retired"}}];
  choices(start,"display").push({value:"x_sample",label:"示例",enabled:false,parts:[n,...p.orderingParts.map(x=>x.number)]});
  const removed = apply(start,remove(start,p.id));
  assert.deepEqual(choices(removed,"display").at(-1).parts,[n]);
  assert.deepEqual(removed.catalog.settings.facts[0].values,{52:"keep"});
  assert.deepEqual(removed.catalog.settings.seriesFields[0].values,{52:"keep"});
  assert.deepEqual(removed.catalog.settings.seriesFields[0].valuesEn,{52:"retained"});
  assert(!choices(removed,"series").some(c=>c.value===p.id));
  assert.equal(removed.zh,start.zh);
  assert.equal(removed.en,start.en);
  for (const part of p.orderingParts) assert(!removed.html.includes(part.number));
  const edited = apply(removed,{action:"edit",series:keep.id,number:n,part:{...keep.orderingParts[0],gpio:29}});
  assert.notEqual(edited.zh,start.zh);
  assert.notEqual(edited.en,start.en);
  const restored = apply(removed,{...add(p.id),template:"52",part:p.orderingParts[0]});
  const next = apply(restored,{action:"edit",series:p.id,number:p.orderingParts[0].number,part:{...p.orderingParts[0],gpio:31}});
  assert.equal(next.zh,start.zh);
  assert.equal(next.en,start.en);
});

test("Removing one supply keeps the other supply's guide validation in force", () => {
  for (const [id,other] of [["52","52X"],["52X","52"],["57","57X"],["57X","57"]]) {
    const saved = apply(init,remove(init,id));
    const short = find(init,other).orderingParts[0].number.slice(6);
    for (const lang of ["zh","en"]) {
      const stale = {...saved,[lang]:saved[lang].replace(short,short+"TEST")};
      assert.throws(()=>apply(stale,{...add(),template:other,part:{...find(init,other).orderingParts[0],number:"SF32LB593TEST6"}}),
        /型号指南/);
    }
  }
});

test("Family operations reject incomplete, duplicate, private, stale and destructive input", () => {
  const draft = add();
  for (const patch of [
    {series:"57"},{series:"5"},{series:"59x"},{template:"missing"},{family:{}},
    {family:{...draft.family,label:""}},{family:{...draft.family,orderingParts:[]}},
    {family:{...draft.family,docSection:{zh:"sample-cn"}}},
    {part:{...draft.part,wiki:true}},{part:{...draft.part,slots:[]}},
    {part:{...draft.part,number:"SF32LB581TEST6"}},
  ]) assert.throws(()=>apply(init,{...draft,...patch}));
  const saved = apply(init,draft);
  assert.throws(()=>apply(saved,{...add("59X"),part:draft.part}),/已存在/);
  const internal = {...draft.part,number:draft.part.number+"W",wiki:true};
  const withLocal = apply(saved,{action:"add",series:draft.series,part:internal});
  assert.throws(()=>apply(withLocal,remove(withLocal,draft.series)),/仅工作台|内部料号/);
  assert.throws(()=>apply(saved,{...remove(saved,draft.series),confirmName:""}),/确认/);
  const bad = {...init,en:init.en.replace("523LUB6","529TEST6")};
  assert.throws(()=>apply(bad,remove(bad,"52")),/型号指南/);
  let state = init;
  for (const p of init.catalog.products.slice(1)) state = apply(state,remove(state,p.id));
  assert.equal(compile(state.catalog).products.length,1);
  assert.throws(()=>apply(state,remove(state,state.catalog.products[0].id)),/保留|最后/);
});
