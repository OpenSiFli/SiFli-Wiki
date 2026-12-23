"use strict";
// Whole-family operations apply to the selector. The curated guide remains intact.
const assert = require("node:assert/strict");
const {applyExtra} = require("./extra.cjs");
const {verifyGuide} = require("./guides.cjs");
const {syncChoices,syncPartReferences} = require("./settings.cjs");

function addSeries(catalog,hidden,op,changes,readPart,changesFor) {
  const {template,series:id,family,part} = op;
  assert(typeof id === "string" && /^\d{2}X?$/.test(id),"系列代号请填写两位数字，可在末尾加大写 X。");
  assert(!catalog.products.some(p => p.id===id),"系列已存在，请更换系列代号。");
  const source = catalog.products.find(p => p.id===template);
  assert(source,"请重新选择模板系列。");
  assert(family && ["label","summary","docSection"].every(k => Object.hasOwn(family,k)),
    "请填写系列定位、简介和中英文资料章节。");
  assert(part && !part.wiki,"新增系列需要一个已核实的公开料号。");

  const name = "SF32LB" + (id.endsWith("X") ? id : id+"x");
  const p = {...structuredClone(source), id, name, selectorOnly:true, resources:[], tags:[], notes:[]};
  // readPart needs the template's slot layout but no values from an existing part.
  const first = readPart(p,part);
  const parts = [...catalog.products.flatMap(x => x.orderingParts),...Object.values(hidden).flat()];
  assert(!parts.some(x => x.number===first.number),"该料号已存在。");
  p.orderingParts = [first];
  for (const k of ["label","summary","docSection"]) delete p[k];
  catalog.products.push(p);
  changes.push({field:"新增选型系列",before:"—",after:name},
    {field:"规格与外设数量模板",before:"—",after:source.name});
  applyExtra(catalog,{families:{[id]:family}},changes);
  changes.push(...changesFor(null,first));
  return "新增系列 " + name + " · 公开料号 " + first.number;
}

function deleteSeries(catalog,hidden,zh,en,op,changes) {
  const id = op.series;
  const p = catalog.products.find(x => x.id===id);
  assert(p,"原系列不存在，请刷新。");
  assert(op.confirmName===p.name,"请准确输入系列全称以确认删除。");
  assert(catalog.products.length>1,"选型工具至少保留一个系列。");
  assert(!hidden[id]?.length,"此系列仍有仅工作台可见的料号，请先在料号页处理。");
  if (!p.selectorOnly) {
    // Validate before detaching, so removal cannot conceal a stale guide.
    verifyGuide(zh,catalog,false,hidden);
    verifyGuide(en,catalog,true,hidden);
    (catalog.detachedGuideSeries ??= []).push(id);
  }
  changes.push({field:"移除选型系列",before:p.name,after:"—"});
  for (const part of p.orderingParts) {
    changes.push({field:"移除公开料号",before:part.number,after:"—"});
    syncPartReferences(catalog,part,null,changes);
  }
  const {facts,seriesFields=[]} = catalog.settings;
  for (const field of [...facts,...seriesFields]) {
    for (const key of ["values","valuesEn"]) {
      if (!Object.hasOwn(field[key] ?? {},id)) continue;
      const label = field.label + (key==="valuesEn" ? "（英文）" : "");
      changes.push({field:p.name+" · "+label,before:String(field[key][id]),after:"—"});
      delete field[key][id];
    }
  }
  delete hidden[id];
  catalog.products.splice(catalog.products.indexOf(p),1);
  return "移除系列 " + p.name + " · " + p.orderingParts.length + " 个公开料号";
}

function changeSeries(catalog,hidden,zh,en,op,readPart,changesFor) {
  const changes = [];
  const summary = op.action==="addSeries"
    ? addSeries(catalog,hidden,op,changes,readPart,changesFor)
    : deleteSeries(catalog,hidden,zh,en,op,changes);
  syncChoices(catalog,changes);
  return {zh,en,summary,changes,publicChange:true};
}
module.exports = {changeSeries};
