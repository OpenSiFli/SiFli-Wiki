"use strict";
// Extend the existing settings draft. Only edited family fields are sent back,
// so opening a form never rewrites a product or copies private ordering parts.
(() => {
  const clone = structuredClone;
  const choices = pairs => ({items:pairs});
  let serial=0;
  const uid=()=>"extra-"+(++serial);
  function pane(host,{field,check,touch}) {
    const box = (parent,cls="boards") => {
      const el=node("div","",cls);
      parent.append(el);
      return el;
    };
    function input(parent,label,value,set,opts={}) {
      let el;
      if (opts.multi) {
        const wrap=node("label",label);
        el=node("textarea");
        el.value=value??"";
        el.rows=opts.rows||2;
        el.placeholder=opts.hint||"";
        el.required=!opts.optional;
        wrap.append(el);
        parent.append(wrap);
      } else el=field(parent,uid(),label,value,opts);
      el.oninput=()=>{
        set(opts.numeric ? el.value==="" ? null : Number(el.value) : el.value.trim());
        touch();
      };
      return el;
    }
    function flag(parent,item,k,caption) {
      const el=check(parent,uid(),caption,item[k]!==false);
      el.onchange=()=>{item[k]=el.checked;touch();};
    }
    function section(parent,title,open=false) {
      const d=node("details");
      d.open=open;
      d.append(node("summary",title));
      parent.append(d);
      return box(d);
    }
    const root=box(host,"boards chip-extra");
    function actions(parent,items,item,draw,remove) {
      const i=items.indexOf(item);
      for(const n of [-1,1]) {
        const btn=button(n===-1?"↑":"↓",()=>{
          [items[i+n],items[i]]=[item,items[i+n]];
          touch();draw();
        },"small");
        btn.disabled=!items[i+n];
        btn.setAttribute("aria-label", n===-1?"上移":"下移");
        parent.append(btn);
      }
      if(remove) parent.append(button("删除",()=>{
        if (!confirm("将移除这一项，确认保存后生效。继续吗？")) return;
        items.splice(i,1);
        remove();
        touch();draw();
      },"small chip-remove"));
    }
    return {root,box,input,flag,section,actions};
  }
  function series(host,ctx) {
    const {draft,state,touch,field}=ctx;
    const {root,box,input,section,actions,flag}=pane(host,ctx);
    const fields=draft.extra.families;
    const tools=box(root,"row chip-extra-select");
    const sel=field(tools,"family-edit","选择系列",state.products[0].id,choices(state.products.map(p=>[p.id,p.name])));
    for (const [id,caption,style] of [["add","新增系列","primary"],["delete","移除系列","chip-remove"]]) {
      const op=button(caption,undefined,style);
      op.id="chip-"+id+"-series";
      tools.append(op);
    }
    const content=box(root);
    function seriesFields(parent,p) {
      const area=box(parent,"board chip-family-fields");
      const title=box(area,"row");
      title.append(node("h3","自定义系列参数"));
      const add=button("新增参数",()=>{
        const item={key:"x_"+crypto.randomUUID().replaceAll("-","").slice(0,12),
          label:"",en:"",values:{},valuesEn:{},detail:true,compare:true};
        (draft.settings.seriesFields??=[]).push(item);
        touch();
        render(item);
      },"small edit push");
      add.id="chip-add-series-field";
      title.append(add);
      area.append(node("p","参数名称和顺序供所有系列共用。切换系列可分别填写参数值，数量为零请填 0，功能留空表示不支持。删除参数会同时移除所有系列的值。"));
      const list=box(area);
      function render(focus) {
        list.replaceChildren();
        const items=draft.settings.seriesFields??[];
        for (const item of items) {
          const card=box(list,"board chip-family-field");
          const names=box(card,"chip-pair");
          const name=input(names,"参数名称",item.label,v=>item.label=v,{hint:"例如 音频采样率"});
          input(names,"英文名称",item.en,v=>item.en=v,{optional:true,hint:"可选"});
          const values=box(card,"chip-pair");
          for (const [key,label,hint] of [["values","参数值","不支持"],["valuesEn","英文值","可选，默认沿用参数值"]]) {
            input(values,p.name+" "+label,item[key]?.[p.id],v=>{
              if (v) (item[key]??={})[p.id]=v;
              else if (item[key]) delete item[key][p.id];
            },{optional:true,hint});
          }
          const options=box(card,"row");
          flag(options,item,"detail","展示在详情");
          flag(options,item,"compare","对比与导出");
          actions(box(options,"row push"),items,item,()=>render(),()=>{});
          if (item===focus) name.focus();
        }
      }
      render();
    }
    function draw() {
      content.replaceChildren();
      const p=state.products.find(p=>p.id===sel.value);
      const current=()=>({...p,...fields[p.id]});
      const set=(k,v)=>{(fields[p.id]??={})[k]=v;};
      const edit=(to,k,title,opts)=>input(to,title,current()[k],v=>set(k,v),opts);
      content.append(node("p","这些值用于整个系列的筛选、详情和对比。各料号的独立设置优先，型号指南中的历史表格保持原样。"));
      const box1=box(content,"board");
      const top=box(box1,"chip-grid");
      edit(top,"label","系列定位");
      edit(top,"cores","处理器核心数",{numeric:true}).min=1;
      edit(top,"coremark","CoreMark",{numeric:true,optional:true,hint:"—"}).min=1;
      edit(top,"sramKB","SRAM 合计 (KB)",{numeric:true}).min=1;
      edit(box1,"summary","简介");
      const mid=box(content,"board");
      mid.append(node("h3","协议与供电"));
      const grid=box(mid,"chip-grid");
      edit(grid,"btMode","蓝牙模式",choices([["dual","双模"],["le","仅 BLE"]]));
      edit(grid,"btVersion","蓝牙版本",{hint:"例如 6.3"});
      edit(grid,"supplyType","供电方式",choices([["battery","锂电池"],["regulated","稳压"]]));
      edit(grid,"usb","USB 最高速率",choices([["FS","FS 全速"],["HS","HS 高速"]]));
      edit(grid,"usbRole","USB 角色",choices([["both","主机与设备"],["device","仅设备"]]));
      const support=(to,key,title)=>input(to,title,String(current()[key]===true),v=>set(key,v==="true"),
        choices([["true","支持"],["false","不支持"]]));
      support(grid,"epaper","电子纸专用接口");
      const audio=box(content,"board");
      audio.append(node("h3","I²S 与 I²C"));
      const bus=box(audio,"chip-grid");
      edit(bus,"i2sMode","I²S 时钟角色",choices([["master","仅主模式"],["slave","仅从模式"],["both","主、从模式均支持"]]));
      support(bus,"i2sTdm","I²S 时分复用（TDM）");
      support(bus,"i2cAutoTask","I²C 自动任务（AT）");
      const formats=box(audio,"chip-pair");
      edit(formats,"i2sFormat","I²S 收发与位宽",{optional:true,hint:"例如 全双工，PCM 最高 24 位"});
      edit(formats,"i2sRestriction","I²S 限制",{optional:true,hint:"可选"});
      audio.append(node("p","仅在手册明确说明时选择「支持」。主模式提供位时钟 BCLK 和帧时钟 LRCK，从模式接收外部时钟。TDM 将一帧分成多个时隙传送不同声道，与时钟角色分开配置。"),
        node("p","I²C 主设备在自动任务模式下，每次触发完成一次寻址和读写，结束后产生中断或事件。可在 57 系列用户手册中搜索「自动任务」。"));
      const source=state.sources.find(s=>s.id==="index");
      if (source && p.docSection?.zh) {
        const link=node("a","查看 "+p.name+" 用户手册和规格书 ↗");
        link.href=source.url+"#"+p.docSection.zh;
        link.target="_blank";
        link.rel="noopener noreferrer";
        audio.append(link);
      }
      seriesFields(content,p);
      const notes=section(content,"标签与详情备注");
      for (const [k,title] of [["tags","标签"],["notes","备注"]])
        input(notes,title+"（每行一条）",current()[k].join("\n"),v=>set(k,v.split("\n").map(x=>x.trim()).filter(Boolean)),{multi:true,optional:true});
      const links=section(content,"资料章节与开发资源");
      links.append(node("p","填写产品资料汇总页面中 # 后的章节标识。"));
      const anchors=box(links,"chip-pair");
      for (const lang of ["zh","en"])
        input(anchors,lang==="zh"?"中文章节":"英文章节",current().docSection[lang],v=>set("docSection",{...current().docSection,[lang]:v}));
      const resources=box(links);
      const pairs=clone(current().resources);
      function renderLinks() {
        resources.replaceChildren();
        for(const [idx,pair] of pairs.entries()) {
          const row=box(resources,"chip-extra-line");
          for (const i of [0,1]) input(row,i?"HTTPS 链接":"资源名称",pair[i],v=>{pair[i]=v;set("resources",pairs);});
          row.append(button("删除",()=>{pairs.splice(idx,1);set("resources",pairs);touch();renderLinks();},"small chip-remove"));
        }
      }
      renderLinks();
      box(links,"row").append(button("新增开发资源",()=>{pairs.push(["",""]);set("resources",pairs);touch();renderLinks();}));
    }
    sel.onchange=draw;
    draw();
  }

  function specs(host,ctx) {
    const {draft,state,touch,field}=ctx;
    const {root,box,input,section,flag,actions}=pane(host,ctx);
    const {categories,specs}=draft.extra;
    const line=box(root,"row chip-extra-select"), content=box(root);
    let active=categories[0], expanded;
    const getEntry=(g,s)=>specs.find(x=>x.group===g.name && x.name===s.name);
    const inputName=(parent,caption,item,list,update)=>{
      const name=field(parent,uid(),caption,"");
      name.required=false;
      name.placeholder="填写中文名称";
      parent.append(button("新增"+caption,()=>{
        const v=name.value.trim();
        if(!v || list.some(x=>x.name===v)) {
          name.setCustomValidity(v?"名称重复，请更换":"请填写名称");name.reportValidity();return;
        }
        const next={name:v,custom:true,...item};
        list.push(next);update(next);touch();draw();
      },"small"));
      name.oninput=()=>name.setCustomValidity("");
    };
    function display(parent,item) {
      const row=box(parent,"row");
      input(row,"显示名称",item.label,v=>item.label=v,{optional:true,hint:item.name});
      input(row,"英文名称",item.en,v=>item.en=v,{optional:true,hint:"可选"});
      flag(row,item,"detail","展示在详情");
      flag(row,item,"compare","展示在对比");
      return row;
    }
    function remove(group,name) {
      for (let i=specs.length-1;i>=0;i--) if(specs[i].group===group && (!name || specs[i].name===name)) specs.splice(i,1);
    }
    function draw() {
      line.replaceChildren();content.replaceChildren();
      const sel=field(line,"spec-group","扩展参数分类",active.name,choices(categories.map(g=>[g.name,g.name])));
      sel.onchange=()=>{active=categories[sel.selectedIndex];expanded=null;draw();};
      inputName(line,"分类",{specs:[]},categories,g=>{active=g;expanded=null;});
      const first=box(content,"board");
      first.append(node("h3",active.name+" · "+active.specs.length+" 项"));
      actions(display(first,active),categories,active,draw,active.custom && (()=>{remove(active.name);active=categories[0];}));
      const entry=box(first,"row chip-extra-select");
      inputName(entry,"参数",{},active.specs,s=>expanded=s);
      content.append(node("p","取消勾选即可隐藏内置项。规格值可按系列修改，料号已单独设置的值优先。"));
      for (const s of active.specs) {
        const area=section(content,s.name,s===expanded);
        area.parentElement.ontoggle=()=>{if(area.parentElement.open) expanded=s;};
        actions(display(area,s),active.specs,s,draw,s.custom && (()=>remove(active.name,s.name)));
        const grid=box(area,"chip-grid");
        const g=active;
        const generated = g.name==="外设" && state.products.some(p=>Object.hasOwn(p.peripheralCounts,s.name));
        for(const p of state.products) {
          if (!s.custom && (!Object.hasOwn(p.specs[g.name]??{},s.name) || (generated && !["PWM","DCMI"].includes(s.name)))) continue;
          const old=getEntry(g,s)?.values[p.id]??p.specs[g.name]?.[s.name]??"";
          input(grid,p.name,old,v=>{
            if (!getEntry(g,s)) specs.push({group:g.name,name:s.name,values:{}});
            getEntry(g,s).values[p.id]=v;
          },{multi:true,optional:true,hint:generated?"0":s.custom?"不支持":"可留空"});
        }
        if (!grid.children.length) area.append(node("p",generated?"外设数量由外设和料号页维护。":"此项取自系列、料号或存储设置。"));
      }
    }
    draw();
  }

  function docs(host,ctx) {
    const {state,draft,touch}=ctx;
    const {root,box,input,section,actions}=pane(host,ctx);
    const extra=draft.extra, {help,sources}=extra;
    input(root,"选型工具版本",extra.version,v=>extra.version=v,{hint:"例如 2.11"});
    const links=section(root,"资料来源",true);
    function drawLinks() {
      links.replaceChildren();
      for(const src of sources) {
        const card=box(links,"board");
        const top=box(card,"row");
        input(top,"资料名称",src.name,v=>src.name=v);
        actions(top,sources,src,drawLinks,src.id!=="index" && (()=>{}));
        const grid=box(card,"chip-pair");
        input(grid,"中文网址",src.url,v=>src.url=v,{hint:"https://"});
        input(grid,"英文网址",src.enUrl,v=>src.enUrl=v,{optional:src.id!=="index",hint:"默认沿用中文网址"});
        input(card,"适用范围",src.scope,v=>src.scope=v,{optional:true});
      }
      box(links,"row").append(button("新增资料来源",()=>{
        sources.push({id:"s_"+crypto.randomUUID().slice(0,8),name:"",url:"",scope:""});touch();drawLinks();
      }));
    }
    drawLinks();
    const topics=section(root,"帮助说明");
    const explain=(parent,pair)=>{
      const card=box(parent,"board");
      const top=box(card,"row");
      input(top,"标题",pair[0],v=>pair[0]=v);
      input(card,"说明",pair[1],v=>pair[1]=v,{multi:true,rows:3});
      return top;
    };
    for(const pair of Object.values(help.topics)) explain(topics,pair);
    const notes=section(root,"外设与接口说明");
    function drawNotes() {
      notes.replaceChildren();
      for(const pair of help.peripherals)
        actions(explain(notes,pair),help.peripherals,pair,drawNotes,()=>{});
      box(notes,"row").append(button("新增说明",()=>{help.peripherals.push(["",""]);touch();drawNotes();}));
    }
    drawNotes();
    const lang=section(root,"补充英文翻译");
    lang.append(node("p","为新增的系列说明、资料或参数值补充英文翻译。中文原文应与选型工具中显示的文字完全一致。"));
    const pairs = translations.get(draft);
    const rows=box(lang);
    function drawPairs() {
      rows.replaceChildren();
      for(const [idx,pair] of pairs.entries()) {
        const row=box(rows,"chip-extra-line");
        for (const i of [0,1]) input(row,i?"英文译文":"中文原文",pair[i],v=>pair[i]=v,{multi:true});
        row.append(button("删除",()=>{pairs.splice(idx,1);touch();drawPairs();},"small chip-remove"));
      }
    }
    drawPairs();
    box(lang,"row").append(button("新增翻译",()=>{pairs.push(["",""]);touch();drawPairs();}));
  }

  function presentation(host,ctx) {
    const {draft,touch,check}=ctx;
    const {root,box,input,actions}=pane(host,ctx);
    const prefs=draft.extra.presentation;
    const grid=box(root,"chip-grid");
    input(grid,"默认视图",prefs.view,v=>prefs.view=v,choices([["table","料号列表"],["card","系列卡片"]]));
    input(grid,"默认排序",prefs.sort,v=>prefs.sort=v,choices([["series","按系列"],["perf","CoreMark 降序"],["memory","SRAM 降序"]]));
    const groups=["重点参数","全部参数","蓝牙与接口","料号与存储","系列概览",
      ...(draft.peripherals.some(x=>x.compare)?["外设数量"]:[]),
      ...draft.extra.categories.filter(g=>g.compare!==false && g.specs.some(x=>x.compare!==false)).map(g=>g.name),"资料与核对"];
    input(grid,"默认对比分组",groups.includes(prefs.category)?prefs.category:"重点参数",v=>prefs.category=v,choices(groups.map(x=>[x,x])));
    const diff=check(grid,uid(),"默认只看差异",prefs.diffOnly);
    diff.onchange=()=>{prefs.diffOnly=diff.checked;touch();};
    root.append(node("p","默认值用于首次访问，已保存的个人选择或分享条件优先。"));
    const columns=box(root,"board");
    const labels={package:"封装与供电",sram:"SRAM",nor:"NOR Flash",psram:"PSRAM",bluetooth:"蓝牙"};
    function drawColumns() {
      columns.replaceChildren(node("h3","匹配料号列表"),node("p","料号与操作列固定。勾选需要展示的列，用箭头调整顺序。"));
      for (const key of new Set([...prefs.columns,...Object.keys(labels)])) {
        const row=box(columns,"row");
        const selected=prefs.columns.includes(key);
        const el=check(row,uid(),labels[key],selected);
        el.onchange=()=>{
          if (el.checked) prefs.columns.push(key);
          else prefs.columns=prefs.columns.filter(k=>k!==key);
          touch();drawColumns();
        };
        if (selected) actions(box(row,"push row"),prefs.columns,key,drawColumns);
      }
    }
    drawColumns();
    const sections=box(root,"board");
    sections.append(node("h3","详情页区块"),node("p","外设、接口和扩展参数的单项开关由各自的管理页控制。"));
    const options=box(sections,"row");
    const names={counts:"外设数量",facts:"接口模式与速率",notes:"系列备注",resources:"开发资源",parts:"完整料号",specs:"扩展参数"};
    const entries=Object.keys(names).map(k=>check(options,uid(),names[k],prefs.sections.includes(k)));
    options.onchange=()=>{prefs.sections=Object.keys(names).filter((k,i)=>entries[i].checked);touch();};
  }

  const translations=new WeakMap();
  window.chipSettingsExtensions=[
    {key:"series",label:"系列参数",render:series,init(state,draft){
      draft.extra={families:{},categories:clone(state.categories),specs:[],sources:clone(state.sources),presentation:clone(state.presentation),
        version:state.version,help:clone(state.help)};
      translations.set(draft,Object.entries(state.translations));
    }},
    {key:"specs",label:"扩展参数",render:specs},
    {key:"presentation",label:"结果与详情",render:presentation},
    {key:"docs",label:"资料与帮助",render:docs,validate(state,draft){
      const pairs=translations.get(draft);
      if (pairs.some(([k,v])=>!k || !v) || new Set(pairs.map(([k])=>k)).size!==pairs.length)
        throw Error("请填写完整、不重复的中英文翻译。");
      draft.extra.translations=Object.fromEntries(pairs);
    }},
  ];
})();
