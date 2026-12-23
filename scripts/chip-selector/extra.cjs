"use strict";
// The admin receives a patch for the active family, never a replacement product
// object. Ordering parts and counts have their own validation and edit flows.
const assert = require("node:assert/strict");
const {isDeepStrictEqual:equal} = require("node:util");
const object = x => x && typeof x === "object" && !Array.isArray(x);
function only(x,keys) {
  assert(object(x) && Object.keys(x).every(k => keys.includes(k)), "配置字段不匹配，请刷新工作台。");
}
function text(v, label, limit=240, optional=false) {
  assert(typeof v === "string" && v.length <= limit && (optional || v.trim()) &&
    !/[<>\x00-\x09\x0b-\x1f]/.test(v), label + " 请填写 " + limit + " 字以内的纯文本。");
  return v.trim();
}
function identifier(v) {
  text(v,"名称",60);
  assert(v === v.trim() && !v.includes("\n") && !Object.hasOwn(Object.prototype,v) &&
    !["prototype","产品资料"].includes(v), "请换一个有效名称 " + v);
}
function link(v) {
  let url;
  try { url=new URL(v); } catch {}
  assert(url && /^https:\/\/\S+$/i.test(text(v,"网址",1500)) &&
    !url.username && !url.password, "请填写有效的 HTTPS 网址。");
}
function list(xs, key, max=100) {
  assert(Array.isArray(xs) && xs.length <= max,"请核对配置列表长度。");
  const ids = xs.map(x => x?.[key]);
  ids.forEach(identifier);
  assert(new Set(ids).size === ids.length, "名称或标识重复，请先修改。");
}
function pair(a,url=false) {
  assert(Array.isArray(a) && a.length === 2, "请填写标题和内容。");
  text(a[0],"标题",120);
  if (url) link(a[1]); else text(a[1],"说明",1200);
}
function familyField(k,v) {
  const enums = {supplyType:["battery","regulated"], usb:["FS","HS"],usbRole:["both","device"],
    btMode:["dual","le"], i2sMode:["master","slave","both"],i2sTdm:[true,false],
    epaper:[true,false],i2cAutoTask:[true,false]};
  if (Object.hasOwn(enums,k)) assert(enums[k].includes(v),"请核对系列参数 " + k);
  else if (["sramKB","cores","coremark"].includes(k))
    assert((k === "coremark" && v === null) || (Number.isSafeInteger(v) && v > 0), k + " 应为正整数。");
  else if (k === "btVersion") assert(typeof v === "string" && /^\d{1,2}\.\d{1,2}$/.test(v),"请按 6.3 格式填写蓝牙版本。");
  else if (k === "docSection") {
    only(v,["zh","en"]);
    for (const lang of ["zh","en"]) assert(typeof v[lang] === "string" && /^[\w-]+$/.test(v[lang]), "请填写资料汇总页的章节锚点。");
  } else if (["tags","notes","resources"].includes(k)) {
    assert(Array.isArray(v) && v.length <= 80, "系列内容条目过多。");
    for (const entry of v) k === "resources" ? pair(entry,true) : text(entry,"系列内容",600);
  } else text(v,"系列参数",500,["i2sFormat","i2sRestriction"].includes(k));
}
function applyExtra(data,extra,changes) {
  only(extra,["families","categories","specs","sources","version","help","translations","presentation"]);
  const change = (field,before,after) => {
    if (equal(before,after)) return;
    const show = v => v == null ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v);
    changes.push({field,before:show(before),after:show(after)});
  };
  const family = id => {
    const p = data.products.find(p => p.id === id);
    assert(p,"系列不存在，请刷新。");
    return p;
  };
  const names = {label:"定位",summary:"简介",usb:"USB 速率",cores:"核心数",coremark:"CoreMark",sramKB:"SRAM (KB)",
    epaper:"电子纸接口",tags:"标签",notes:"备注",resources:"开发资源",btVersion:"蓝牙版本",btMode:"蓝牙模式",
    i2sMode:"I²S 时钟角色",i2sTdm:"I²S 时分复用（TDM）",i2sFormat:"I²S 收发与位宽",i2sRestriction:"I²S 限制",
    i2cAutoTask:"I²C 自动任务（AT）",supplyType:"供电",usbRole:"USB 角色",docSection:"资料章节"};
  for (const [id,patch] of Object.entries(extra.families ?? {})) {
    const p = family(id);
    only(patch,Object.keys(names));
    for (const [k,value] of Object.entries(patch)) {
      const capability = ["i2cAutoTask","i2sTdm","epaper"].includes(k);
      const v = capability && value === null ? false : value;
      familyField(k,v);
      if (k==="resources") {
        for (let i=0; i<Math.max(p.resources.length,v.length); i++)
          change(p.name+" · 开发资源 "+(i+1),p.resources[i]?.join(" · "),v[i]?.join(" · "));
      } else if (capability) {
        const support=x=>x===true?"支持":"不支持";
        change(p.name+" · "+names[k],support(p[k]),support(v));
      } else if (k==="i2sMode") {
        const roles={master:"仅主模式",slave:"仅从模式",both:"主、从模式均支持"};
        change(p.name+" · "+names[k],roles[p[k]],roles[v]);
      } else change(p.name+" · "+names[k],p[k],v);
      p[k]=v;
      if(k==="usb") p.specs.外设.USB="USB 2.0 "+v;
    }
  }
  if (extra.version !== undefined) {
    assert(typeof extra.version === "string" && /^\d{1,4}(?:\.\d{1,4}){1,2}$/.test(extra.version),"请按 2.11 格式填写工具版本。");
    change("工具版本",data.version,extra.version);
    data.version=extra.version;
  }
  if (extra.categories) {
    const reserved = ["重点参数","全部参数","蓝牙与接口","料号与存储","系列概览","外设数量","资料与核对"];
    function validate(items,old,parent="") {
      list(items,"name");
      const prev = new Map(old.map(item=>[item.name,item]));
      const changedOrder = items.map(item=>item.name);
      change((parent || "扩展参数")+" · 顺序",[...prev.keys()].join("、"),changedOrder.join("、"));
      for (const item of items) {
        const key=item.name, before=prev.get(key);
        const title=parent ? parent+" · "+key : key;
        only(item,["name","label","en","custom","detail","compare",...(!parent?["specs"]:[])]);
        if (item.label) identifier(item.label);
        assert((before ? before.custom : true) === item.custom,"内置参数标识不可修改。");
        if (!parent) assert(!reserved.includes(key),"分类名称已被占用。");
        if (parent === "外设" && item.custom)
          assert(!data.products.some(p => Object.hasOwn(p.peripheralCounts,key)),"外设数量请在外设页管理。");
        if (item.en !== undefined) text(item.en,"英文名",100,true);
        for (const attr of ["detail","compare"]) if (Object.hasOwn(item,attr)) assert(typeof item[attr] === "boolean","请核对显示范围。");
        if (!parent) validate(item.specs,before?.specs ?? [],key);
        const info = x => x && [x.label||x.name,x.en||"",x.detail===false?"详情隐藏":"详情显示",x.compare===false?"对比隐藏":"对比显示"].filter(Boolean).join(" · ");
        change(title,info(before),info(item));
        prev.delete(key);
      }
      for (const [name,removed] of prev) {
        assert(removed.custom,"内置参数请取消勾选展示位置。");
        for (const p of data.products) {
          const container=parent ? p.specs[parent] : p.specs;
          if (container && Object.hasOwn(container,name)) {
            change([p.name,parent,name].filter(Boolean).join(" · "),container[name],null);
            delete container[name];
          }
        }
      }
    }
    validate(extra.categories,data.categories);
    data.categories=extra.categories;
  }
  if (extra.presentation) {
    const presentation=extra.presentation;
    const titles={columns:"匹配列表列顺序",sections:"详情区块",sort:"默认排序",view:"默认视图",category:"默认对比分组",diffOnly:"默认只看差异"};
    only(presentation,Object.keys(titles));
    const {columns,sections,sort,view,diffOnly,category}=presentation;
    for(const [items,allowed] of [
      [columns,["package","sram","nor","psram","bluetooth"]],
      [sections,["counts","facts","notes","resources","parts","specs"]],
    ]) assert(Array.isArray(items) && items.every(k=>allowed.includes(k)) &&
      new Set(items).size === items.length,"列表列或详情区块无效。");
    assert(["series","perf","memory"].includes(sort) && ["card","table"].includes(view) &&
      typeof diffOnly==="boolean","请核对结果列表默认值。");
    const groups=require("./modules/config").createConfig(data).comparisonGroups;
    if(!groups.includes(category) && data.presentation.category===category) presentation.category="重点参数";
    assert(groups.includes(presentation.category),"请重新选择默认对比分组。");
    for(const [key,caption] of Object.entries(titles)) change(caption,data.presentation[key],presentation[key]);
    data.presentation=presentation;
  }
  if (extra.specs) {
    assert(Array.isArray(extra.specs),"扩展参数格式不匹配。");
    for (const entry of extra.specs) {
      only(entry,["group","name","values"]);
      const {group,name,values}=entry;
      const spec=data.categories.find(g=>g.name===group)?.specs.find(s=>s.name===name);
      assert(spec && object(values),"扩展字段不存在。");
      for(const [id,value] of Object.entries(values)) {
        const p=family(id);
        assert(spec.custom || Object.hasOwn(p.specs[group]??{},name),"自动生成的字段请在对应设置中修改。");
        const v=text(value,"扩展参数",1000,true);
        const count=group==="外设" && ["PWM","DCMI"].includes(name);
        const measurement=["功耗","蓝牙","存储"].includes(group) ||
          ["供电电压","推屏帧率","UART 波特率","SPI 时钟","SPI 数据宽度","SDMMC 时钟","通用 ADC 分辨率"].includes(name);
        const fallback=count?"0":measurement?"—":"不支持";
        const target=p.specs[group]??={};
        const next=v || (spec.custom ? undefined : fallback);
        change([p.name,group,name].join(" · "),target[name],next);
        if (next === undefined) delete target[name];
        else target[name]=next;
      }
    }
  }
  if (extra.sources) {
    list(extra.sources,"id");
    assert(extra.sources.some(s=>s.id==="index" && s.enUrl),"请保留中英文产品资料汇总链接。");
    for (const s of extra.sources) {
      only(s,["id","name","scope","url","enUrl"]);
      text(s.name,"资料名"); text(s.scope,"适用范围",800,true); link(s.url);
      if (s.enUrl) link(s.enUrl);
      if(s.id==="index") assert(!s.url.includes("#") && !s.enUrl.includes("#"),"资料汇总地址不含章节锚点。");
    }
    for (let i=0; i<Math.max(data.sources.length,extra.sources.length);i++) {
      const src=data.sources[i], next=extra.sources[i];
      for (const [k,label] of [["name","名称"],["scope","适用范围"],["url","网址"],["enUrl","英文网址"]])
        change("资料 "+(i+1)+" · "+label,src?.[k],next?.[k]);
    }
    data.sources=extra.sources;
  }
  if (extra.help) {
    const {topics,peripherals}=extra.help;
    only(extra.help,["topics","peripherals"]);
    only(topics,Object.keys(data.help.topics));
    for (const key of Object.keys(data.help.topics)) {
      pair(topics[key]);
      change(data.help.topics[key][0],data.help.topics[key],topics[key]);
    }
    assert(Array.isArray(peripherals) && peripherals.length<=100,"请核对帮助条目。");
    peripherals.forEach(item=>pair(item));
    for (let i=0;i<Math.max(data.help.peripherals.length,peripherals.length);i++)
      change("外设说明 "+(i+1),data.help.peripherals[i]?.join(" · "),peripherals[i]?.join(" · "));
    data.help=extra.help;
  }
  if (extra.translations) {
    assert(object(extra.translations),"翻译格式错误。");
    for (const [zh,en] of Object.entries(extra.translations)) {
      text(zh,"中文原文",1200); text(en,"英文翻译",2000);
      assert(!Object.hasOwn(Object.prototype,zh),"原文无效。");
    }
    for (const k of new Set([...Object.keys(data.translations??{}),...Object.keys(extra.translations)]))
      change("补充翻译 · "+k,data.translations?.[k],extra.translations[k]);
    if (data.translations || Object.keys(extra.translations).length) data.translations=extra.translations;
  }
}
module.exports={applyExtra};
