"use strict";
const $ = id => document.getElementById(id);
const ranks = ["最高","高","中","低"];
const levels = ["待核实","源码核实","资料交叉核实","函数复现","本机复现","线上复现","待硬件确认","待联网复核","复核通过","无法复现"];
const states = ["未修复","已修复","待核实","无需修复"];
const fields = {severity:ranks,verification:levels,status:states};
const chosen = new Map(), pending = new Map();
let rows=[], current=[], active="", rank="", notes=false, original, token;
let saving, timer, switching=false;
const el=(tag,t="",cls="")=>{
  const x=document.createElement(tag);
  x.textContent=t;
  x.className=cls;
  return x;
};
const button=(t,fn,cls="")=>{
  const b=el("button",t,cls);
  b.type="button";
  b.onclick=fn;
  return b;
};
const link=(t,h,cls="")=>{
  const a=el("a",t,cls);
  a.href=h;
  a.target="_blank";
  a.rel="noopener noreferrer";
  return a;
};
const item=(e,values,label)=>{
  if(label)e.add(new Option(label,""));
  values.forEach(v=>e.add(new Option(v,v)));
};
function notice(t,bad=false){
  $("message").textContent=t;
  $("message").classList.toggle("warning",bad);
}
function clean(r){
  if(!r||typeof r.note!=="string"||!Object.keys(fields).every(k=>fields[k].includes(r[k])))throw Error("记录格式不匹配");
  return {note:r.note,verification:r.verification,severity:r.severity,status:r.status};
}
const updated=r=>({...r,...chosen.get(r.id)});
async function request(path, payload){
  const response=await fetch("/api/"+path,payload===undefined?{}:{
    method:"POST",headers:{"Content-Type":"application/json","X-Wiki-Token":token},
    body:JSON.stringify(payload)
  });
  const data=await response.json();
  if(!response.ok)throw Error(data.error||"读取清单失败。");
  return data;
}
desk.select("reviews");
desk.connect(request, error);
desk.nav.addEventListener("click", async event => {
  const link = event.target.closest("a[data-module]");
  if(!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
  if(link.dataset.module === "reviews"){event.preventDefault();window.scrollTo(0,0);return;}
  if(!pending.size)return;
  event.preventDefault();
  if(await flush())location.assign(link.href);
});
function update(r,delay=0){
  const entry=clean(r);
  chosen.set(r.id,entry);
  pending.set(r.id,entry);
  notice("正在保存…");
  clearTimeout(timer);
  timer=setTimeout(flush,delay);
}
async function flush(){
  clearTimeout(timer);
  if(saving)return saving;
  if(!pending.size)return true;
  saving=(async()=>{
    try{
      while(pending.size){
        const sent=new Map(pending);
        const saved=await request("review-save",{
          id:original.id,revision:original.revision,changes:Object.fromEntries(sent)
        });
        original.revision=saved.revision;
        for(const [k,v] of sent)if(pending.get(k)===v)pending.delete(k);
      }
      $("retry").hidden=true;
      notice("已保存至本机工作台");
      return true;
    }catch(e){
      notice("未保存。"+e.message,true);
      $("retry").hidden=false;
      return false;
    }finally{saving=null}
  })();
  return saving;
}
$("retry").onclick=flush;
window.addEventListener("beforeunload",ev=>{
  if(pending.size){
    ev.preventDefault();
    ev.returnValue="";
  }
});
document.addEventListener("visibilitychange",()=>{if(document.hidden)flush()});
function sourcePage(loc){
  if(loc.page)return loc.page;
  if(loc.file.startsWith("source/_static/demo/"))return "demo/index.html";
  if(loc.file==="source/_static/data/tool-versions.json")return "tools/index.html";
  if(loc.file==="lcd_frequency.html"||loc.file==="lcd_frequency.en.html")
    return (loc.file.includes(".en.")?"en/":"")+"tools/"+encodeURIComponent("屏幕调试")+"/lcd_frequency.html";
  if(/^source\/(zh_CN|en)\/conf\.py$/.test(loc.file))return loc.file.startsWith("source/en/")?"en/index.html":"index.html";
  return "";
}
function target(r,loc,local=false){
  const path=sourcePage(loc);
  if(!path)return "";
  const u=new URL("/"+path,local?"http://127.0.0.1:8000":"https://wiki.sifli.com");
  if(path==="demo/index.html"&&r.url.startsWith("http://127.0.0.1:8000/demo/index.html?"))
    u.search=new URL(r.url).search;
  // Prefer text fragments for named links. The rest of the page stays available if the text changed.
  const label=loc.excerpt.match(/\[([^\]\n]{2,75})\]\(/)?.[1]||
    loc.excerpt.match(/\x60([^\x60<>]{2,70})\s+</)?.[1];
  const prefix=loc.excerpt.match(/^\*\s+([^（(\x60]+)\s*[（(]\x60/)?.[1]?.trim();
  if(label&&!label.includes("*")){
    const fragment=s=>encodeURIComponent(s.trim()).replace(/-/g,"%2D");
    u.hash=":~:text="+(prefix?fragment(prefix)+",":"")+fragment(label);
  }
  return u.href;
}
function firstSource(r){
  return r.locations.find(l=>sourcePage(l));
}
function pageManager(loc){
  return "/#page="+encodeURIComponent(loc.file.slice(7))+"&line="+parseInt(loc.lines,10);
}
function reset(){
  rank="";notes=false;
  for(const k of ["q","cat","verify","state"])$(k).value="";
  render();
}
async function loadReport(id,initial=""){
  if(switching)return;
  switching=true;
  $("report").disabled=$("import").disabled=$("content").inert=true;
  try{
    if(!await flush())return;
    const doc=await request("reviews/"+id);
    original=doc;
    rows=doc.issues;
    chosen.clear();
    for(const [k,v] of Object.entries(doc.changes))chosen.set(k,clean(v));
    active=initial;
    $("cat").replaceChildren();
    item($("cat"),[...new Set(rows.map(i=>i.category))],"全部分类");
    $("empty").hidden=true;
    $("export").disabled=false;
    $("lede").textContent=doc.review+"　·　"+doc.base.slice(0,9)+"　·　"+rows.length+" 条记录";
    $("topnote").textContent="";
    $("content").hidden=false;
    notice("批注与状态自动保存在本机，不修改 Wiki 页面。");
    reset();
  }finally{
    switching=false;
    $("report").disabled=$("import").disabled=$("content").inert=false;
    if(original)$("report").value=original.id;
  }
}
function error(e){$("topnote").textContent=e.message}
async function load(preferred,initial){
  const index=await request("reviews");
  token=index.token;
  desk.ready();
  $("report").replaceChildren(...index.reports.map(r=>new Option(r.review+" · "+r.count+" 条",r.id)));
  if(!index.reports.length){
    $("lede").textContent="导入一份本地审查清单开始核对。";
    $("empty").hidden=false;
    return;
  }
  $("report").hidden=index.reports.length<2;
  await loadReport(index.reports.some(r=>r.id===preferred)?preferred:index.reports[0].id,initial);
}
function remember(){
  if(!original)return;
  history.replaceState(null,"","#"+original.id+"/"+(active||""));
}
item($("verify"),levels,"全部验证程度");
item($("state"),states,"全部修复状态");
function badge(r){const b=el("span",r.severity,"badge");b.dataset.rank=r.severity;return b}
function counters(){
 $("stats").replaceChildren();
  const originals=rows.filter(r=>r.category!=="外链待核").map(updated);
 for(const value of [...ranks,"待核"]){
  const wait=value==="待核",count=wait?rows.length-originals.length:originals.filter(r=>r.severity===value).length;
  const b=button("",()=>{rank=rank===value?"":value;$("cat").value="";render()});
  b.dataset.rank=value;b.setAttribute("aria-pressed",String(rank===value));const text=el("div");
  const fixed=originals.filter(r=>r.severity===value&&r.status==="已修复").length;
  text.append(el("strong",wait?"外链待核":value+"优先级"),el("span",wait?"单独统计":"已修复 "+fixed+" 条","dim"));
  b.append(el("b",count),text);$("stats").append(b);
 }
}
function matches(r){
 const q=$("q").value.toLowerCase().trim().split(/\s+/);
 const text=JSON.stringify(r).toLowerCase();
 return (!notes||r.note.trim())&&(!rank||(rank==="待核"?r.category==="外链待核":r.category!=="外链待核"&&r.severity===rank))&&
 (!$("cat").value||r.category===$("cat").value)&&(!$("verify").value||r.verification===$("verify").value)&&(!$("state").value||r.status===$("state").value)&&q.every(term=>text.includes(term));
}
function render(preserve=false){
 counters();
 $("mine").setAttribute("aria-pressed",String(notes));$("mine").classList.toggle("primary",notes);
 current=rows.map(updated).filter(matches).sort((a,b)=>Number(a.category==="外链待核")-Number(b.category==="外链待核")||ranks.indexOf(a.severity)-ranks.indexOf(b.severity));
 if(!current.some(r=>r.id===active))active=current[0]?.id;
 $("total").textContent="当前 "+current.length+" 条　·　已修复 "+current.filter(r=>r.status==="已修复").length+" 条";
 const list=$("list"),top=preserve?list.scrollTop:0;
 list.replaceChildren();
 for(const r of current){
  const b=button("",()=>{active=r.id;render(true);if(innerWidth<950)$("detail").scrollIntoView({block:"start"})},"item");
  b.dataset.id=r.id;b.setAttribute("aria-current",String(active===r.id));
  const line=el("div","","row");
  line.append(el("span",r.id,"id"),badge(r),el("small",r.verification),el("small",(r.note.trim()?"✎  ":"")+r.status,"end"+(r.status==="已修复"?" done":"")));
  b.append(line,el("strong",r.title));const wrap=el("div","","list-item");
  wrap.append(b);
  const loc=firstSource(r);
  if(loc){
    const a=link("网页 ↗",target(r,loc),"hot");
    a.title="打开来源网页 · "+loc.file;
    wrap.append(a);
  }
  list.append(wrap);
 }
 list.scrollTop=top;
 const selected=list.querySelector('[aria-current="true"]');
 if(selected){
   const a=selected.getBoundingClientRect(),b=list.getBoundingClientRect();
   if(a.top<b.top||a.bottom>b.bottom)list.scrollTop+=a.top-b.top;
 }
 remember();
 showItem();
}

function showItem(){
  const panel=$("detail");
  panel.replaceChildren();
  const i=current.findIndex(r=>r.id===active),r=current[i];
  if(!r){
    panel.append(el("p","没有匹配记录，可重置筛选。"));
    return;
  }
  const meta=el("div","","row"),nav=el("div","","end nav");
  for(const [label,d]of [["上一条",-1],["下一条",1]]){
    const b=button(label,()=>{active=current[i+d].id;render(true)});
    b.disabled=!current[i+d];
    nav.append(b);
  }
  meta.append(el("span",r.id,"id"),el("small",r.category+"　·　"+r.previous),nav);
  panel.append(meta,el("h2",r.title),el("p",r.scope,"dim"));
  const controls=el("div","","links"),loc=firstSource(r);
  if(loc){
    controls.append(link("打开来源网页 ↗",target(r,loc),"btn primary"));
    if(!loc.file.startsWith("lcd_frequency"))controls.append(link("本机预览 ↗",target(r,loc,true),"btn"));
    if(loc.page)controls.append(link("管理本页链接 ↗",pageManager(loc),"btn"));
  }
  if(r.url)controls.append(link("原始目标 ↗",r.url));
  panel.append(controls);
  if(loc)panel.append(el("div",decodeURI(target(r,loc).split("#")[0]),"pagepath"));
  const fieldsBox=el("div","","fields");
  for(const [k,label]of [["severity","严重程度"],["verification","验证程度"],["status","修复状态"]]){
    const field=el("label",label),input=el("select");
    input.id="edit-"+k;
    item(input,fields[k]);
    input.value=r[k];
    input.onchange=()=>{r[k]=input.value;update(r);render(true)};
    field.append(input);
    fieldsBox.append(field);
  }
  const note=el("label","批注","note"),input=el("textarea");
  input.id="note";
  input.maxLength=16000;
  input.placeholder="记录判断依据、负责人或复查结果…";
  input.value=r.note;
  input.oninput=()=>{
    r.note=input.value;
    update(r,350);
    const b=$("list").querySelector('[aria-current=true] small.end');
    if(b)b.textContent=(r.note.trim()?"✎  ":"")+r.status;
  };
  input.onblur=()=>{flush()};
  note.append(input);
  panel.append(fieldsBox,note);
  const box=el("div","","box");
  box.append(el("b","原始证据　·　"+rows.find(x=>x.id===r.id).verification),el("p",r.observed));
  panel.append(box,el("h3","复现步骤"),el("p",r.steps),el("h3","建议与验收"),el("p",r.acceptance));
  const actions=el("div","","row actions");
  if(r.search)actions.append(link("工作台查找 ↗","/#search="+encodeURIComponent(r.search)));
  if(r.evidence)actions.append(el("small","原报告附件　"+r.evidence));
  panel.append(actions,el("h3","来源与对照　·　"+r.locations.length+" 个文件"));
  const paths=el("div","","paths");
  for(const loc of r.locations){
    const row=el("div","","source"),l=el("div"),more=el("div","","row");
    l.append(el("span",loc.file),el("b","　L"+loc.lines));
    if(sourcePage(loc)){
      more.append(link("线上 ↗",target(r,loc)));
      if(!loc.file.startsWith("lcd_frequency"))more.append(link("本机 ↗",target(r,loc,true)));
      if(loc.page)more.append(link("管理链接 ↗",pageManager(loc)));
    }
    row.append(l,more);
    if(loc.excerpt)row.append(el("code",loc.excerpt));
    paths.append(row);
  }
  panel.append(paths);
}
$("q").oninput=()=>render();
$("state").onchange=$("verify").onchange=()=>render();
$("cat").onchange=()=>{rank="";render()};
$("mine").onclick=()=>{notes=!notes;render()};
$("clear").onclick=reset;
$("report").onchange=()=>loadReport($("report").value).catch(error);
$("export").onclick=()=>{
  const {review,base}=original;
  const data={review,base,issues:rows.map(updated),changes:Object.fromEntries(chosen),exported:new Date().toISOString()};
  const a=el("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
  a.download="SiFli-Wiki-审查进度-"+Date.now()+".json";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
$("import").onclick=()=>$("file").click();
$("file").onchange=async()=>{
  try{
    const f=$("file").files[0];
    if(!f||!await flush())return;
    const data=JSON.parse(await f.text());
    if(!original||data.base!==original.base||data.review!==original.review){
      const created=await request("review-add",data);
      await load(created.id);
      notice("已导入审查清单。");
      return;
    }
    if(!data.changes)throw Error("这份清单已存在，请选择导出的进度 JSON。");
    const incoming=Object.entries(data.changes).filter(([k])=>rows.some(x=>x.id===k)).map(([k,v])=>[k,clean(v)]);
    const conflict=incoming.filter(([k,v])=>chosen.has(k)&&JSON.stringify(chosen.get(k))!==JSON.stringify(v)).length;
    const accept=!conflict||confirm("有 "+conflict+" 条与现有进度不同。确定采用导入记录，取消则保留有冲突的现有记录。");
    let n=0;
    for(const [k,v]of incoming)if(accept||!chosen.has(k)){update({...v,id:k});n++}
    render();
    if(await flush())notice("已合并 "+n+" 条进度。");
  }catch(e){error(e)}finally{$("file").value=""}
};
function start(){
  const [k,issue]=location.hash.slice(1).split("/");
  load(k,issue||k).catch(error);
}
window.addEventListener("hashchange",start);
// Keep the desktop-launched local service alive while a reviewer is reading.
async function keepAlive(){
  if(document.hidden||!original)return;
  try{
    const index=await request("reviews");
    if(index.token!==token)throw Error("管理服务已重启，请导出未保存进度后刷新。");
    if($("topnote").dataset.connection==="off"){
      $("topnote").textContent="";
      delete $("topnote").dataset.connection;
    }
  }catch(e){
    $("topnote").dataset.connection="off";
    $("topnote").textContent="工作台连接中断。未保存的批注可以先导出，再从启动脚本打开工作台。";
  }
}
setInterval(keepAlive,240000);
document.addEventListener("visibilitychange",keepAlive);
start();
