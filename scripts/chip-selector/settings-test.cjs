"use strict";
// All previews, including private and test-only numbers, run on in-memory copies.
const assert = require("node:assert/strict");
const {test} = require("node:test");
const {readFileSync} = require("node:fs");
const {resolve} = require("node:path");
const {plan} = require("./manage.cjs");
const {compile,bundle} = require("./build.cjs");
const {createConfig} = require("./modules/config");
const {createCatalog} = require("./modules/catalog");
const {createStore} = require("./modules/store");
const guide = lang => readFileSync(resolve(__dirname, "../../source", lang, "silicon/芯片型号指南.md"), "utf8");
const init = {catalog:require("./catalog.json"),private:{},zh:guide("zh_CN"),en:guide("en")};
function draft({catalog}) {
  return structuredClone({
    action:"configure",settings:catalog.settings,peripherals:catalog.peripherals,
    counts:Object.fromEntries(catalog.products.map(p => [p.id,p.peripheralCounts])),
  });
}
function apply(state,operation) {
  const next = plan(structuredClone({...state,operation}));
  return {...next,catalog:JSON.parse(next.catalog),private:JSON.parse(next.private)};
}
function runtime({catalog}) {
  const data = compile(catalog), config = createConfig(data);
  const api = createCatalog(data,config,() => ({sort:"series",filters:config.defaultFilters}));
  const store = createStore(data,config,api,{},()=>{});
  const sanitize = filters => store.sanitize({filters}).filters;
  const matches = filters => api.results(sanitize(filters)).flatMap(f => f.matches.map(m => m.part.number));
  return {config,matches,sanitize};
}
const custom = n => ({key:"x_usage",label:"应用",en:"Use",enabled:true,
  options:[{value:"x_group",label:"应用一",en:"Use A",enabled:true,parts:[n]}]});

test("Custom choices, numeric rules, detail facts and independent peripheral visibility round-trip", () => {
  const p = init.catalog.products[0], number = p.orderingParts[0].number;
  const op = draft(init);
  const {filters,groups,facts} = op.settings;
  filters.push(custom(number));
  filters.find(f => f.key === "coremark").options.push({value:"901",label:"至少 901",en:"",enabled:true});
  groups.push({key:"g_test",label:"外设测试",en:"Test",quick:false});
  facts.push({key:"x_demo",label:"测试说明",en:"Notice",enabled:true,values:{[p.id]:"示例"}});
  op.peripherals.push({key:"TEST_BUS",label:"示例外设",note:"数量",en:"Test bus",noteEn:"Count",
    group:"g_test",filter:true,detail:false,compare:true});
  op.counts[p.id].TEST_BUS = 2;
  const state = apply(init,op);
  assert.equal(state.zh,init.zh);
  assert.equal(state.en,init.en);
  assert.equal(state.html,bundle(state.catalog));
  assert(state.changes.some(x => x.after === "示例"));
  const first = runtime(state);
  assert.deepEqual(first.matches({x_usage:"x_group"}),[number]);
  assert.deepEqual(first.matches({test_busMin:2}),p.orderingParts.map(part=>part.number));
  assert(first.config.compareCounts.some(x => x.key === "TEST_BUS"));
  assert(!first.config.detailGroups.some(g=>g.key === "g_test"));
  assert(first.config.allowed.coremark.includes("901"));
  assert.equal(state.catalog.products[1].peripheralCounts.TEST_BUS,null);
  const hide = draft(state);
  Object.assign(hide.peripherals.at(-1),{filter:false,detail:true,compare:false});
  hide.settings.filters.pop();
  hide.settings.filters.find(f => f.key === "coremark").options.pop();
  hide.settings.facts.pop();
  const second = runtime(apply(state,hide));
  const saved = second.sanitize({x_usage:"x_group",coremark:"901",test_busMin:"2"});
  assert.equal(saved.coremark,"0");
  assert(!("test_busMin" in saved || "x_usage" in saved));
  assert(!second.config.compareCounts.some(x => x.key === "TEST_BUS"));
  assert(second.config.detailGroups.some(g=>g.key === "g_test"));
});

test("Deleting a definition preserves measurements including overrides on public and private parts", () => {
  const p = init.catalog.products[0], part = p.orderingParts[0];
  const series = p.id;
  const internal = {...part,number:part.number+"TMP",wiki:true,peripheralCounts:{SPI:4}};
  const override = {...part,peripheralCounts:{SPI:0}};
  let state = apply(init,{action:"add",series,part:internal});
  state = apply(state,{action:"edit",series,number:part.number,part:override});
  const remove = draft(state);
  remove.peripherals = [];
  remove.settings.groups = [];
  state = apply(state,remove);
  assert(!runtime(state).config.peripheralKeys.length);
  for (const x of [internal,override]) {
    const edit = {...x,gpio:x.gpio + 1};
    delete edit.peripheralCounts;
    state = apply(state,{action:"edit",series,number:x.number,part:edit});
  }
  assert.equal(state.private[series][0].peripheralCounts.SPI,4);
  assert.equal(state.catalog.products[0].orderingParts[0].peripheralCounts.SPI,0);
  assert(!state.html.includes(internal.number));
  const back = draft(state);
  back.peripherals = init.catalog.peripherals;
  back.settings.groups = init.catalog.settings.groups;
  state = apply(state,back);
  assert(!runtime(state).matches({spiMin:1}).includes(part.number));
  assert.equal(state.catalog.products[0].peripheralCounts.SPI,p.peripheralCounts.SPI);
  const privateLabel = draft(state);
  privateLabel.peripherals[0].note = internal.number.slice(6).toLowerCase();
  assert.throws(() => apply(state,privateLabel),/内部料号/);
});

test("Family edits refresh generated choices and preserve edits on other automatic values", () => {
  const op = draft(init);
  op.settings.filters.find(f => f.key === "btVersion").enabled = true;
  const versions = o => o.settings.filters.find(f => f.key === "btVersion").options;
  const option = versions(op)[0];
  option.enabled = false;
  option.label = "保留的标题";
  const saved = apply(init,op);
  const update = draft(saved);
  const p = init.catalog.products[0];
  update.extra = {families:{[p.id]:{btVersion:"99.9"}}};
  const next = apply(saved,update);
  const choices = versions(next.catalog);
  assert.deepEqual(choices[0],option);
  assert(choices.some(o => o.auto && o.value === "99.9"));
  assert(next.changes.some(c => c.field.includes("自动选项")));
  assert.deepEqual(runtime(next).matches({btVersion:"99.9"}),p.orderingParts.map(x => x.number));
  assert.equal(runtime(next).sanitize({btVersion:option.value}).btVersion,"any");
  assert.equal(next.zh,init.zh);
  assert.equal(next.en,init.en);
});

test("Disabled native controls and deleted USB counts do not constrain old saved filters", () => {
  const op = draft(init);
  for (const f of op.settings.filters) f.enabled = false;
  op.peripherals = op.peripherals.filter(p => !p.key.startsWith("USB"));
  const {sanitize,matches} = runtime(apply(init,op));
  const stale = {usb:"HS",usbhsMin:2,usbRole:"host",search:"stale",coremark:2000,includeUnknown:true};
  assert.deepEqual(sanitize(stale),sanitize({}));
  assert.deepEqual(matches(stale),matches({}));
});

test("Renaming, making private and deleting a part updates membership even for disabled options", () => {
  const p = init.catalog.products[0], part = p.orderingParts[0], series = p.id;
  const added = {...part,number:part.number+"TMP"};
  const published = apply(init,{action:"add",series,part:added});
  const op = draft(published);
  const filter = custom(added.number);
  filter.enabled = false;
  op.settings.filters.push(filter);
  const configured = apply(published,op);
  const renamed = {...part,number:part.number+"TMP2"};
  const changed = apply(configured,{action:"edit",series,number:added.number,part:renamed});
  assert.deepEqual(changed.catalog.settings.filters.at(-1).options[0].parts,[renamed.number]);
  for (const action of ["delete","edit"]) {
    const state = apply(changed,{action,series,number:renamed.number,part:{...renamed,wiki:true}});
    assert.deepEqual(state.catalog.settings.filters.at(-1).options[0].parts,[]);
    assert(!state.html.includes(renamed.number));
    if (action === "edit") {
      const invalid = draft(state);
      invalid.settings.filters.at(-1).options[0].parts = [renamed.number];
      assert.throws(() => apply(state,invalid), /公开料号/);
    }
  }
});

test("Family fields round-trip with independent languages, visibility and safe removal", () => {
  const op = draft(init);
  const attr = {key:"x_mics",label:"麦克风阵列",en:"Mic array",values:{"57":"四路","58":"双路"},
    valuesEn:{"57":"Four channels"},detail:true,compare:false};
  op.settings.seriesFields = [attr];
  const saved = apply(init,op);
  assert.equal(saved.zh,init.zh);
  assert.equal(saved.en,init.en);
  const cfg = runtime(saved).config;
  assert.equal(cfg.compareSeries.length,0);
  assert.equal(cfg.seriesValue(cfg.detailSeries[0],{id:"57"}),"四路");
  assert.equal(cfg.seriesValue(attr,{id:"52"}),null);
  const edit = draft(saved);
  Object.assign(edit.settings.seriesFields[0],{label:"阵列声道数",detail:false,compare:true});
  edit.settings.seriesFields[0].valuesEn["57"]="Four inputs";
  const next=apply(saved,edit);
  assert(next.changes.some(c=>c.before==="Four channels" && c.after==="Four inputs"));
  const en=createConfig(compile(next.catalog),{language:"en",t:s=>s});
  assert.equal(en.detailSeries.length,0);
  assert.equal(en.seriesValue(en.compareSeries[0],{seriesId:"57",id:"part"}),"Four inputs");
  const remove=draft(next);
  remove.settings.seriesFields=[];
  const after=apply(next,remove);
  assert(!after.html.includes("Four inputs"));
  assert(after.changes.some(c=>c.before==="四路"));
  for (const bad of [{label:"蓝牙版本"},{values:{unknown:"value"}},{valuesEn:{"52":"missing"}},
    {key:"bad"},{detail:"yes"},{values:{"57":"<b>"}}]) {
    const invalid=draft(init);
    invalid.settings.seriesFields=[{...attr,...bad}];
    assert.throws(()=>apply(init,invalid),assert.AssertionError);
  }
});

test("A family can configure clock role, TDM, audio format and AT independently", () => {
  const op=draft(init);
  op.extra={families:{"57":{i2sMode:"master",i2sTdm:false,i2cAutoTask:null,i2sFormat:"PCM 16-bit"}}};
  const saved=apply(init,op);
  const compiled=compile(saved.catalog).products;
  const io=compiled.find(p=>p.id==="57").specs.外设;
  assert.match(io["I²S 模式与格式"],/仅主模式.*PCM 16-bit.*不支持 TDM/);
  assert(!io["I²C 模式与速率"].includes("自动任务"));
  assert.match(compiled.find(p=>p.id==="57X").specs.外设["I²C 模式与速率"],/支持自动任务/);
  assert(saved.changes.some(c=>c.field.includes("TDM") && c.after==="不支持"));
  for(const bad of [{i2sMode:"tdm"},{i2sTdm:"true"},{i2cAutoTask:1}]) {
    op.extra.families["57"]=bad;
    assert.throws(()=>apply(init,op),/系列参数/);
  }
});

test("Malformed and conflicting drafts fail before bundling", () => {
  assert.throws(() => apply(init,draft(init)),/内容未变化/);
  for (const mutate of [
    o => o.peripherals.push(o.peripherals[0]),
    o => o.peripherals[0].key = "PSRAM",
    o => o.peripherals[0].group = "unknown",
    o => o.peripherals[0].detail = 1,
    o => o.peripherals[0].note = "<script>",
    o => o.peripherals[0].extra = "unexpected",
    o => o.settings.groups[1].quick = true,
    o => o.settings.filters.shift(),
    o => o.settings.filters[0].options.shift(),
    o => o.settings.filters.push({...custom("fake"),options:[]}),
    o => o.settings.filters.push(custom("notPublic")),
    o => o.settings.filters[0].options.push(o.settings.filters[0].options[0]),
    o => o.settings.facts[0].enabled = "true",
    o => o.settings.steps.norMin = 0,
    o => o.settings.maxCompare = 1,
    o => o.counts["52"].USBFS = 3,
    o => o.counts["52"].SPI = -1,
    o => o.counts["52"].UART = 1.5,
  ]) {
    const op = draft(init);
    mutate(op);
    assert.throws(() => apply(init,op),assert.AssertionError, String(mutate));
  }
});
