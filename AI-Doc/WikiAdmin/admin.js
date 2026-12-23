"use strict";
const $ = id => document.getElementById(id);
const node = (tag, text = "", className = "") => {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = className;
  return e;
};
const option = (text, value) => new Option(text, value);
const langName = {zh_CN: "中文", en: "英文", _static: "中英共用", _extra:"AI 检索索引"};
const titles = {"core-power":"52 / 57 Core 低功耗", standby:"Standby", deepsleep:"DeepSleep", power: "52 平台功耗测试", bt: "蓝牙功耗", coremark: "处理器功耗 · CoreMark",
  "ble-range": "BLE 拉距测试", range: "收发一体固件", xiaozhi: "AI 小智", voice: "语音对话固件"};
const title = id => titles[id] || id;
const other = page => page.replace(/^(zh_CN|en)\//, key => key === "en/" ? "zh_CN/" : "en/");
const language = page => langName[page.split("/")[0]];
const pageSize = 16;
const roleLabel = {source:"源码", manual:"手动烧录指南", package:"固件包"};
const decoded = value => { try { return decodeURIComponent(value); } catch { return value; } };
const distinct = xs => [...new Set(xs)];
const groupMap = new Map();
const releaseRows = [];
const toolRows = [];
function button(label, onClick, cls = "") {
  const e = node("button", label, cls);
  e.type = "button";
  e.onclick = onClick;
  return e;
}
function alertUser(message) {
  $("notice").textContent = message;
  $("notice").hidden = !message;
}
const displayUrl = url => decoded(url).replace(/^https?:\/\//, "");
const countRefs = refs => refs.reduce((n, r) => n + (r.lines.length || 1), 0);
const pageCount = refs => distinct(refs.map(r => r.page)).length;
const aiCategory = "AI 检索索引";
const isIndex = r => r.kind==="mirror";
const firmwareName = r => [title(r.demo), title(r.variant), r.version].join(" · ");
const compactBoard = s => s.replace("sf32lb","").replace("-core_", " Core ").replace("-lcd_", " LCD ").replace("-nano_", " Nano ").toUpperCase();
const boardText = names => names.map(compactBoard).join(" / ");
let siteInfo, connecting;

let data, rows, pages, build, pending, category = "全部", pageNumber = 1;
let sourceLine = 0;

// Support board shorthand such as “57 EPD” and “57EPD” without changing the URLs used for grouping.
function pageSearch(page) {
  const name = page.split("/").at(-1).replace(/\.(md|rst)$/i,"");
  const short = name.replace(/^sf32lb/i,"").replace(/-devkit-/i,"").replace(/[-_ ]/g,"");
  return [page, data.titles[page], short].join(" ").toLowerCase();
}
const pageHint = node("div","","row page-hint");
pageHint.hidden = true;
$("filters").after(pageHint);

async function api(path, body) {
  const response = await fetch("/api/" + path, body && {
    method: "POST",
    headers: {"Content-Type": "application/json", "X-Wiki-Token": data.token},
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error);
  if (["save", "demo-save", "chip-save"].includes(path)) deskSync.saved(path);
  return result;
}



function siteBadge(info) {
  siteInfo = info;
  $("site").dataset.state = info.state;
  $("site").textContent = {ready:"预览站已连接",off:"预览站未启动",starting:"正在构建中英文站",busy:"预览端口已占用",slow:"构建时间较长"}[info.state];
  $("site-open").textContent = info.state === "off" ? "启动预览站" : "打开 Wiki ↗";
}
async function probe() {
  try { siteBadge(await api("site")); } catch { $("site").textContent="预览服务不可用"; }
}
async function startSite() {
  let info = await api("site", {});
  siteBadge(info);
  for (let i=0; i<100 && info.state==="starting"; i++) {
    await new Promise(r=>setTimeout(r,1500));
    info=await api("site");
    siteBadge(info);
    if(info.state==="ready") info=await api("site",{});
    if(info.state==="off") throw Error("启动失败，请检查 WikiAdmin 下的 preview.log。");
  }
  if (info.state !== "ready") throw Error(info.state === "busy" ?
    "8000 端口由其他服务使用，或预览站尚未就绪。请检查 start_dev 窗口。" :
    "暂未连接到预览站，请稍后重试，或查看 WikiAdmin 下的 preview.log。");
  return info;
}
async function preview(ref, lang="zh_CN", board, nth) {
  const win = window.open("about:blank","_blank");
  if(win) {
    win.opener=null;
    win.document.title="正在打开 Wiki";
    win.document.body.textContent="正在连接本地 Wiki… 首次启动需要构建中英文页面，请稍候。";
  }
  try {
    const info = await (connecting ||= startSite().finally(()=>connecting=null));
    let destination;
    if(typeof ref==="string") destination = info.origin+ref;
    else {
      const params = new URLSearchParams({kind:ref.kind,page:ref.preview||"",url:ref.url,
        label:ref.label||"",title:[language(ref.page),ref.title,ref.section].filter(Boolean).join(" · ")});
      if(nth!==undefined){
        params.set("nth",nth);
        params.set("label",ref.parts?.[nth]?.label||ref.label);
      }
      if(ref.kind==="tool"){
        params.set("url",ref.toolURL);
        params.set("anchor",ref.url);
        params.set("version",ref.version);
        params.set("title",language(ref.page)+" · "+ref.title+" · "+ref.toolName+" "+ref.version);
      }
      if(ref.key.startsWith("doc:")) {
        const doc=ref.key.replace(/^doc:zh_CN\//,"/").replace(/^doc:en\//,"/en/");
        params.set("doc",doc.replace(/^([^?#]*)/,"$1.html"));
      }
      if(ref.kind==="firmware"){
        const target=board||ref.boards[0];
        const state=new URLSearchParams({demo:ref.demo,board:target,firmware:ref.variant,version:ref.version});
        if(ref.role==="source")state.set("sdk",ref.version);
        params.set("page",(lang==="en"?"/en":"")+"/demo/index.html?"+state);
        params.set("control",ref.role==="package"?"save":ref.role);
        params.set("title",langName[lang]+" · "+firmwareName(ref)+" · "+compactBoard(target));
      }
      destination=info.viewer+"#"+params;
    }
    if(!win)location.assign(destination);
    else if(!win.closed)win.location.replace(destination);
  } catch(err) {
    if(win&&!win.closed)win.document.body.textContent=err.message;
    alertUser(err.message);
    if($("editor").open){$("error").hidden=false;$("error").textContent=err.message;}
  }
}

function pagePriority(page) {
  if(page.startsWith("_extra/"))return 10;
  if(page.startsWith("_static/"))return 8;
  return (page.startsWith("en/") ? 3 : 0) + (page.includes("/demo/")||page.endsWith("/tools/index.md") ? 0 : 1);
}
function manualFor(url){
  const file=decoded(url.split(/[?#]/)[0].split("/").at(-1));
  if(!/^(DS|UM|PB)\d{4}-.*\.pdf$/i.test(file))return "";
  return /[\u3400-\u9fff]/.test(file)?"中文手册":"英文手册";
}
function rowLabel(refs) {
  const fw = refs.find(r=>r.kind==="firmware");
  if(fw)return firmwareName(fw)+" · "+roleLabel[fw.role];
  const tool = refs.find(r=>r.kind==="tool");
  if(tool)return tool.label;
  const file = decoded(refs[0].url.split(/[?#]/)[0].split("/").at(-1));
  if(/^(DS|UM|PB)\d{4}-/i.test(file))return file.replace(/\.pdf$/i,"").replace(/\s+([vV]\d+(?:[p.]\d+)+)$/,(_,v)=>" · "+v.replaceAll("p","."));
  const labels=refs.filter(r=>r.kind==="page").flatMap(r=>r.labels);
  return labels.find(t=>t.length>2 && !/^(English|Chinese|查看|中文|详情|View|查看详情 →|Read more|Download|下载|点击下载|更多|下载地址|https?:)/i.test(t)) || file || labels[0] || refs[0].url;
}
function makeRows() {
  groupMap.clear(); releaseRows.length=0;toolRows.length=0;
  const byRelease=new Map();
  for (const r of data.links) {
    if (!groupMap.has(r.key))groupMap.set(r.key, {key:r.key,refs:[]});
    groupMap.get(r.key).refs.push(r);
    if (r.kind==="firmware") {
      const key=JSON.stringify([r.demo,r.variant,r.version]);
      if(!byRelease.has(key)){
        const record=data.firmware[r.demo][r.variant].find(v=>v.version===r.version);
        const item={type:"release",category:"固件",demo:r.demo,kind:r.variant,record,
          label:firmwareName(r),refs:[],url:""};
        byRelease.set(key,item);releaseRows.push(item);
      }
      byRelease.get(key).refs.push(r);
    } else if (r.kind==="tool") {
      const tool=data.tools.find(t=>t.id===r.tool);
      const entry=tool.versions.find(v=>v.version===r.version);
      toolRows.push({type:"tool",category:"工具版本",tool,entry,label:r.label,url:r.url,refs:[r]});
    }
  }
  rows=[...groupMap.values()];
  for (const g of rows) {
    g.refs.sort((a,b)=>Number(!!a.excluded)-Number(!!b.excluded)||pagePriority(a.page)-pagePriority(b.page));
    const first=g.refs.find(r=>r.kind==="page")||g.refs[0];
    g.url=first.url;g.label=rowLabel(g.refs);
    g.category=g.refs.some(r=>r.kind==="firmware")?"固件":first.category;
  }
  rows.sort((a,b)=>Number(b.category==="固件")-Number(a.category==="固件") ||
    Number(!a.refs.some(x=>x.kind==="tool"))-Number(!b.refs.some(x=>x.kind==="tool")) ||
    pagePriority(a.refs[0].page)-pagePriority(b.refs[0].page));
  for (const g of [...rows,...releaseRows,...toolRows]) {
    if(g.type==="release")g.url=(g.refs.find(r=>r.role==="package")||g.refs[0]).url;
    const parts=g.refs.flatMap(r=>[pageSearch(r.page),...r.labels,r.url,r.title,r.section,r.demo,r.variant,r.tool,r.version,...(r.boards||[]),...r.parts?.map(p=>p.section)||[]]);
    g.manual=manualFor(g.url);
    const raw=[g.label,g.url,g.manual,...parts].join(" ");
    g.search=[raw,...parts.map(x=>decoded(x||""))].join(" ").toLowerCase().replace(/(\d)p(?=\d)/g,"$1.");
  }
}
const categoryRows = cat => {
  if(cat===aiCategory)return rows.filter(g=>g.refs.some(isIndex));
  if(cat==="备份")return data.history;
  if(cat==="固件")return releaseRows;
  if(cat==="工具版本")return toolRows;
  return rows.filter(g=>g.refs.some(r=>!isIndex(r)&&(cat==="全部" || (r.category===cat && r.kind!=="firmware"))));
};
function load(message) {
  return deskSync.load(message);
}
async function loadIndex(message, background) {
  if (!background) alertUser("正在读取页面与固件清单…");
  $("reload").disabled=true;
  try {
    const snapshot=await api("index");
    // 编辑器在提交时读取 data.pages。请求途中若打开了编辑器，保留原始版本。
    if(data && ($("editor").open || (background && deskSync.blocked()))) return false;
    data=snapshot;
    pages=Object.keys(data.titles).sort((a,b)=>pagePriority(a)-pagePriority(b));
    makeRows();
    $("tabs").replaceChildren();
    for(const cat of ["全部","网页","文档","下载","固件","工具版本",aiCategory,"备份"]){
      const tab=button(cat,()=>{category=cat;reset();});
      tab.append(node("b",categoryRows(cat).length));
      tab.dataset.cat=cat;
      $("tabs").append(tab);
    }
    $("add").disabled=false;
    $("release").disabled=!releaseRows.length;
    $("newTool").disabled=!data.tools.length;
    alertUser(message||"");
    updatePages(true);render();
    probe();
    return true;
  } catch(err){alertUser("读取失败。"+err.message);}
  finally{$("reload").disabled=false;}
}
function matchesLanguage(r,lang){
  if(category===aiCategory&&!isIndex(r))return false;
  if(!lang)return true;
  if(lang==="_static")return r.kind!=="page";
  return r.page.startsWith(lang+"/");
}
function filteredRefs(g) {
  const lang=$("language").value,file=$("page").value;
  const candidates=g.type?relatedFor(g):g.refs;
  return candidates.filter(r=>matchesLanguage(r,lang)&&(!file||r.page===file));
}
function updatePages(keepMissing=false) {
  if(!data)return;
  const prev=$("page").value;
  const available=category==="备份"?[]:distinct(categoryRows(category).flatMap(relatedFor).filter(r=>matchesLanguage(r,$("language").value)).map(r=>r.page));
  $("page").replaceChildren(option("全部页面",""),...available.sort((a,b)=>pagePriority(a)-pagePriority(b)||a.localeCompare(b,"zh")).map(p=>
    option(p.startsWith("_extra/")?aiCategory+" · "+p.split("/").at(-1):data.titles[p]?language(p)+" · "+data.titles[p]+"  /  "+p.split("/").slice(1).join("/"):p,p)));
  if(prev&&keepMissing&&!available.includes(prev))$("page").add(option("未收录 · "+prev,prev));
  if(prev&&(keepMissing||available.includes(prev)))$("page").value=prev;
}
function reset() {
  sourceLine=0;
  if(category===aiCategory||location.hash.startsWith("#page=")||location.hash.startsWith("#indexes")||location.hash.startsWith("#search="))
    history.replaceState(history.state,"",location.pathname+location.search+(category===aiCategory?"#indexes":""));
  $("query").value=$("language").value=$("page").value=$("manual").value="";
  $("multi").checked=false;$("sort").value="default";
  pageNumber=1;updatePages();render();
}

function pageLink(page,line) {
  return "#page="+encodeURIComponent(page)+(line?"&line="+line:"");
}

function showPage(page,line) {
  category=page.startsWith("_extra/")?aiCategory:"全部";
  $("query").value=$("language").value=$("manual").value="";
  $("multi").checked=false;
  $("sort").value="default";
  pageNumber=1;
  updatePages();
  $("page").value=page;
  if(!$("page").value){
    // Keep the missing page as an empty filter. Never broaden an edit to the entire site.
    $("page").add(option("未收录 · "+page,page));
    $("page").value=page;
  }
  sourceLine=/^[1-9]\d*$/.test(line)?Number(line):0;
  render();
}

function showPageHint(terms,entries) {
  const file=$("page").value;
  pageHint.replaceChildren();
  if(file) {
    pageHint.append(node("strong",file));
    if(sourceLine)pageHint.append(node("span",entries.some(g=>g.lineHit) ?
      "已定位第 "+sourceLine+" 行" : "第 "+sourceLine+" 行没有收录链接，请核对源文件或其他行。"));
    else if(!data.links.some(r=>r.page===file))pageHint.append(node("span","该页暂无可管理的链接。"));
    pageHint.append(button("清除页面筛选",()=>{$("page").value="";$("page").onchange();},"small"));
  } else if(category==="全部" && terms.join("").length>=3) {
    const available=new Set(entries.flatMap(filteredRefs).map(r=>r.page));
    const matches=pages.filter(p=>available.has(p)&&terms.every(t=>pageSearch(p).includes(t)));
    if(matches.length&&matches.length<=4){
      pageHint.append(node("span","只看页面"));
      for(const page of matches){
        const link=node("a",language(page)+" · "+data.titles[page]);
        link.href=pageLink(page);
        link.title=page;
        pageHint.append(link);
      }
    }
  }
  pageHint.hidden=!pageHint.childElementCount;
}


function captionFor(r) {
  if (r.kind==="page") return language(r.page)+" · "+r.title;
  if (r.kind==="firmware")return firmwareName(r)+" · "+roleLabel[r.role];
  if (r.kind==="tool")return r.label+" · 历史版本";
  return r.title;
}
function describe(r) {
  if(r.kind==="firmware")return boardText(r.boards);
  if(r.kind==="tool")return "工具下载菜单";
  return [r.section,r.labels.slice(0,3).join(" / "),r.page+" · 第 "+distinct(r.lines).join("、")+" 行"].filter(Boolean).join("　");
}
function jumpFor(r, target, compact=false) {
  if(r.kind==="firmware"){
    const area=node("div","","boardloc");
    for(const board of r.boards){
      const line=node("div","","row");
      line.append(node("span",compactBoard(board),"meta"));
      for(const lang of ["zh_CN","en"]){
        const b=button(langName[lang]+" ↗",()=>preview(r,lang,board),"jump");
        b.title=board+" · "+r.version+" · "+roleLabel[r.role];
        line.append(b);
      }
      area.append(line);
    }
    target.append(area);
  } else if(r.kind==="page"){
    const name=captionFor(r);
    if(r.excluded||r.definitionOnly){
      target.append(node("span",name+(r.excluded?" · 未发布":" · 仅定义，页面未引用"),"unpublished"));
      return;
    }
    const nth=r.occurrence??(r.page===$("page").value?r.lines.indexOf(sourceLine):-1);
    const link=button(name+" ↗",()=>preview(r,"zh_CN",null,nth>=0?nth:undefined),"jump"+(compact?" single":""));
    link.title=describe(r);
    target.append(link);
    if(!compact && r.parts.length>1) {
      const markers=node("div","","markers");
      for (const [i,x] of r.parts.entries()) {
        const mark=button("第 "+x.line+" 行",()=>preview(r,"zh_CN",null,i),"small");
        mark.title=x.label||x.section;
        markers.append(mark);
      }
      target.append(markers);
    }
  } else if(r.kind==="tool"){
    const t=data.tools.find(x=>x.id===r.tool);
    const area=node("div","","row menu-links");
    const candidates=data.links.filter(x=>x.kind==="page" && !x.excluded && !x.definitionOnly && t.url_prefixes.some(prefix=>x.url.startsWith(prefix)));
    for (const lang of ["zh_CN","en"]) {
      const matched=candidates.find(x=>x.page===lang+"/tools/index.md")||candidates.find(x=>x.page.startsWith(lang+"/"));
      if(matched)area.append(button(langName[lang]+"菜单 ↗",()=>preview({...matched,kind:"tool",toolURL:r.url,version:r.version,toolName:t.name}),"jump"));
    }
    if(area.children.length)target.append(area);
    else target.append(node("span","未找到使用该工具前缀的页面","unpublished"));
  } else target.append(node("span",compact?aiCategory:r.title,"meta"));
}

function indexSection(refs) {
  const section=node("details","","ai-index");
  const summary=node("summary");
  summary.append(node("strong",aiCategory),node("span",pageCount(refs)+" 个文件 · "+countRefs(refs)+" 处","meta"));
  section.append(summary);
  return section;
}
function refDetail(r, select=null) {
  const el=node("div","","ref");
  if(select)el.append(select);
  const col=node("div","","refbody");
  if(r.kind==="firmware"||r.kind==="tool")col.append(node("b",captionFor(r)));
  jumpFor(r,col);
  col.append(node("p",describe(r),"meta"));
  if(r.kind==="page"||r.kind==="mirror") {
    const text=node("small",decoded(r.url),"refurl");
    text.title=r.url;
    col.append(text);
  }
  el.append(col);
  return el;
}
function relatedFor(g) {
  if(!g.type)return g.refs;
  if(g.type==="tool")return groupMap.get(g.refs[0].key).refs;
  return distinct(g.refs.flatMap(r=>groupMap.get(r.key).refs));
}
function renderLocation(g,location,container) {
  const all=relatedFor(g);
  const visible=filteredRefs(g);
  const best=g.lineHit||visible.find(r=>r.kind==="page"&&!r.excluded&&!r.definitionOnly)||visible.find(r=>r.kind==="firmware")||visible[0]||all[0];
  if(g.type==="release"){
    const boards=Object.keys(g.record.files);
    location.append(node("span",boardText(boards),"boardslabel"));
    const terms=$("query").value.toLowerCase().split(/\s+/).filter(Boolean);
    const board=boards.find(b=>terms.some(q=>(b+" "+compactBoard(b)).toLowerCase().includes(q)&&!boards.every(other=>(other+" "+compactBoard(other)).toLowerCase().includes(q))))||boards[0];
    const one=g.refs.find(r=>r.role==="package"&&r.boards.includes(board))||g.refs.find(r=>r.boards.includes(board));
    for(const lang of ["zh_CN","en"]){
      const jump=button(langName[lang]+"定位 ↗",()=>preview(one,lang,board),"jump");
      jump.title=compactBoard(board)+" · "+roleLabel[one.role];
      location.append(jump);
    }
  } else if(g.type==="tool")jumpFor(g.refs[0],location,true);
  else jumpFor(best,location,true);
  const count=pageCount(all);
  const text= g.type==="release" ? "全部位置与板型" : count+" 个文件 · "+countRefs(all)+" 处";
  const toggle=button(text+"  ▾",()=>{
    if (!container.hidden) {
      container.hidden=true;toggle.setAttribute("aria-expanded","false");toggle.textContent=text+"  ▾";return;
    }
    container.replaceChildren();
    const preferred=new Set(visible);
    const mirrors=all.filter(isIndex);
    for (const entry of all.filter(r=>!isIndex(r)).sort((a,b)=>Number(preferred.has(b))-Number(preferred.has(a)))) {
      const detail=refDetail(entry);
      if(entry.kind==="firmware" && g.type!=="release"){
        const rel=releaseRows.find(x=>x.refs.includes(entry));
        detail.append(button("编辑版本",()=>releaseForm(rel),"small"));
      }
      if(entry.kind==="tool" && g.type!=="tool")detail.append(button("编辑版本",()=>toolForm(toolRows.find(x=>x.tool.id===entry.tool && x.entry.version===entry.version)),"small"));
      container.append(detail);
    }
    if(mirrors.length){
      const section=indexSection(mirrors);
      for(const r of mirrors)section.append(refDetail(r));
      container.append(section);
    }
    container.hidden=false;toggle.setAttribute("aria-expanded","true");toggle.textContent=text+"  ▴";
  },"locations");
  toggle.setAttribute("aria-expanded","false");
  location.append(toggle);
}
function address(main,g,raw=false){
  let displayed=g.url;
  if(g.type==="release"&&!Object.values(g.record.files).some(f=>f.url))displayed="仅源码 · "+g.url;
  if(g.type==="release"&&g.refs.filter(r=>r.role==="package").length>1)displayed=g.refs.filter(r=>r.role==="package").length+" 个板型下载包 · "+g.url;
  const line=node("div","",raw?"urlrow raw-address":"urlrow");
  const url=node("span",raw?displayed:decoded(displayed),"url");url.title=g.url;
  const copy=button("复制",async()=>{
    try{
      await navigator.clipboard.writeText(g.url);
      copy.textContent="已复制";
      setTimeout(()=>copy.textContent="复制",1500);
    } catch {
      const original=node("input");original.readOnly=true;original.value=g.url;
      url.replaceWith(original);original.select();copy.textContent="按 Ctrl+C";
      original.onblur=()=>{original.replaceWith(url);copy.textContent="复制";};
    }
  },"copy");
  copy.title="复制原始链接";
  line.append(url);
  if(g.type!=="release")line.append(copy);
  main.append(line);
  if(!raw && !g.type && g.key.startsWith("doc:"))main.append(node("p",g.key.slice(4),"meta"));
}

// Present the selected page's spelling and caption while retaining every related ref for the scope picker.
function pageGroup(group) {
  if(!$("page").value||group.type)return group;
  const local=filteredRefs(group).filter(r=>r.kind==="page"||isIndex(r));
  if(!local.length)return group;
  const lineHit=local.find(r=>r.lines.includes(sourceLine));
  const first=lineHit||local[0];
  const label=first.parts?.find(p=>p.line===sourceLine)?.label||(isIndex(first)?group.label:first.labels.join(" / "))||group.label;
  return {...group,local,lineHit,label,url:first.url,firstLine:Math.min(...local.flatMap(r=>r.lines))};
}
function render(){
  if(!data)return;
  const history=category==="备份";
  $("language").hidden=category===aiCategory;
  for (const tab of $("tabs").children)tab.setAttribute("aria-pressed",String(tab.dataset.cat===category));
  $("filters").hidden=$("summary").hidden=history;
  $("manual").hidden=!["全部","文档",aiCategory].includes(category);
  $("columns").firstElementChild.textContent=history?"保存时间与修改内容":category==="固件"?"版本与资源":"名称与链接";
  $("columns").children[1].textContent=history?"涉及文件":"引用位置";
  const terms=$("query").value.trim().toLowerCase().replace(/(\d)p(?=\d)/g,"$1.").split(/\s+/);
  const entries=history?data.history:categoryRows(category).filter(g=>{
    if(!filteredRefs(g).length || ($("manual").value && g.manual!==$("manual").value))return false;
    if($("multi").checked && countRefs(relatedFor(g))<2 && !(g.record && Object.keys(g.record.files).length>1))return false;
    return terms.every(t=>g.search.includes(t));
  }).map(pageGroup);
  if(!history && (data.titles[$("page").value]||$("page").value.startsWith("_extra/")) && $("sort").value==="default" && !entries[0]?.type)
    entries.sort((a,b)=>a.firstLine-b.firstLine);
  if(!history && $("sort").value==="popular")entries.sort((a,b)=>countRefs(relatedFor(b))-countRefs(relatedFor(a)));
  if(!history && $("sort").value==="name")entries.sort((a,b)=>a.label.localeCompare(b.label,"zh"));
  const total=Math.max(1,Math.ceil(entries.length/pageSize));
  if(sourceLine){
    const hit=entries.findIndex(g=>g.lineHit);
    if(hit>=0)pageNumber=1+Math.floor(hit/pageSize);
  }
  if(history)pageHint.hidden=true;
  else showPageHint(terms,entries);
  pageNumber=Math.min(pageNumber,total);
  $("results").replaceChildren();
  for(const g of entries.slice((pageNumber-1)*pageSize,pageNumber*pageSize)){
    const row=node("div","","grid");
    const main=node("div"),location=node("div","","location"),detail=node("div","","detail");
    detail.hidden=true;
    let action;
    if(history){
      main.append(node("strong",g.title),node("p",g.date));location.append(node("p",g.pages.join(" · ")));
      action=button("恢复",()=>{
        openEditor("恢复备份",()=>({action:"restore",id:g.id}));
        $("fields").append(node("p","恢复至 "+g.date+" 修改前的内容。当前文件会先备份。"),node("h3",g.title),node("p",g.pages.join(" · ")));
      });
    }else{
      main.append(node("span",g.category,"badge cat-"+g.category));
      if(g.manual)main.append(node("span",g.manual,"badge pdf"));
      main.append(node("strong",g.label));
      if(g.local){
        if(g.lineHit)row.classList.add("line-hit");
        for(const r of g.local){
          const lines=distinct(r.lines).join("、");
          const caption=r.labels.join(" / ");
          main.append(node("p","第 "+lines+" 行"+(caption&&caption!==g.label?" · "+caption:""),"meta"));
          address(main,{...g,url:r.url},true);
        }
      }else address(main,g);
      renderLocation(g,location,detail);
      action=button(g.type?"编辑版本":countRefs(g.refs)>1?"统一修改":"编辑",()=>{
        if(g.type==="release")releaseForm(g);
        else if(g.type==="tool")toolForm(g);
        else bulkForm(g);
      },"edit");
    }
    row.append(main,location,action);$("results").append(row,detail);
  }
  if(!entries.length)$("results").append(node("p",history?"首次保存后，这里会出现修改前的备份。":"没有匹配的结果。可重置筛选后再搜索。","empty"));
  const label=category==="备份"?"份备份":category==="固件"||category==="工具版本"?"个版本":"个目标";
  $("count").textContent="共 "+entries.length+" "+label;
  if(!history){
    const refs=distinct(entries.flatMap(filteredRefs));
    $("summary-count").textContent=entries.length+" "+label+"　·　"+countRefs(refs)+" 处引用"+(category==="固件"?"　·　同版本的板型已合并":"");
  }
  $("pagenum").textContent=pageNumber+" / "+total;
  $("prev").disabled=pageNumber===1;$("next").disabled=pageNumber===total;
  $("results").querySelector(".line-hit")?.scrollIntoView({block:"nearest"});
}


function pickRefs(refs, preset, target) {
  const box=node("div","","pick");
  const bar=node("div","","row scope");
  const count=node("strong");
  const list=node("div","","refList");
  const mirrors=refs.filter(isIndex);
  const indexList=node("div","","refList");
  const indexCount=node("span","","index-count");
  const indexToggle=button("",()=>{
    const select=pairs.some(([cb,r])=>isIndex(r)&&!cb.checked);
    for(const [cb,r] of pairs)if(isIndex(r))cb.checked=select;
    sync();
  },"small");
  const pairs=[];
  const selected=()=>pairs.filter(([el])=>el.checked).map(([,r])=>r);
  function sync(){
    const s=selected();
    count.textContent="已选 "+pageCount(s)+" 个文件 · "+countRefs(s)+" 处";
    if(mirrors.length){
      const chosen=s.filter(isIndex);
      indexCount.textContent="已选 "+countRefs(chosen)+" / "+countRefs(mirrors)+" 处";
      indexToggle.textContent=chosen.length===mirrors.length?"取消索引":"全选索引";
    }
    for(const [el] of pairs)el.closest(".ref").classList.toggle("checked",el.checked);
  }
  function choose(fn) {for(const [el,r] of pairs)el.checked=fn(r);sync();}
  for(const [caption,fn] of [["全部",()=>true],["仅中文",r=>r.page.startsWith("zh_CN/")],["仅英文",r=>r.page.startsWith("en/")],["清空",()=>false]]) {
    if(caption.startsWith("仅")&&!refs.some(fn))continue;
    bar.append(button(caption,()=>choose(fn),"small"));
  }
  if(preset.length<refs.length)bar.append(button("按筛选",()=>choose(r=>preset.includes(r)),"small"));
  bar.prepend(count);
  for(const r of refs){
    const cb=node("input");cb.type="checkbox";cb.checked=preset.includes(r);
    cb.dataset.refId=r.id;
    cb.setAttribute("aria-label","选择 "+captionFor(r)+" "+describe(r));
    cb.onchange=sync;
    pairs.push([cb,r]);
    (isIndex(r)?indexList:list).append(refDetail(r,cb));
  }
  box.append(bar,list);
  if(mirrors.length){
    const section=indexSection(mirrors);
    section.firstChild.append(indexCount);
    section.append(indexList);
    const group=node("div","","index-scope");
    group.append(section,indexToggle);
    box.append(group);
  }
  target.append(box);
  sync();
  return selected;
}

function bulkForm(g){
  const matching=new Set(filteredRefs(g));
  const choices=g.refs.flatMap(r=>{
    if(r.kind!=="page"||r.parts.length<2)return [r];
    return r.parts.map((part,i)=>({...r,id:r.id+":"+i,occurrence:i,parent:r,
      label:part.label,labels:part.label?[part.label]:[],section:part.section,
      parts:[part],lines:[part.line]}));
  });
  const preset=choices.filter(r=>matching.has(r.parent||r)&&(!g.lineHit||r.lines.includes(sourceLine)));
  let readSelected,sha;
  openEditor("修改链接",()=>{
    const refs=readSelected();
    if(!refs.length)throw Error("请至少选择一处引用。");
    if(!url.value.trim() || refs.every(r=>r.url===url.value.trim()))throw Error("请填写新的链接地址。");
    return {action:"bulk",key:g.key,url:url.value.trim(),ids:refs.map(r=>r.id),
      sha256:sha?.value.trim()||"",revision:revisions(...refs.map(r=>r.page))};
  });
  const fields=$("fields");
  fields.append(node("h3",g.label),node("p","原地址　"+g.url,"before"));
  const url=control("新链接地址",g.url);
  url.onfocus=()=>url.select();
  const versionPattern=/([Vv])(\d+(?:[p.]\d+)+)(?=\.pdf(?:[?#]|$))/i;
  const original=g.manual && g.url.match(versionPattern);
  if(original){
    const row=node("div","","row revision");
    const version=control("只更新文件名中的版本号",original[2].replaceAll("p","."),"text",row);
    version.id="manual-version";
    version.oninput=()=>version.setCustomValidity("");
    row.append(button("填入新地址",()=>{
      const v=version.value.trim().replace(/^v/i,"").replace(/p/gi,".");
      if(!/^\d+(?:\.\d+)+$/.test(v)){
        version.setCustomValidity("请填写版本号，例如 0.2.8");version.reportValidity();return;
      }
      url.value=g.url.replace(versionPattern,(_,prefix)=>prefix+v.replaceAll(".",original[2].includes("p")?"p":"."));
      url.dispatchEvent(new Event("input",{bubbles:true}));
    }));
    fields.append(row,node("p","生成后请核对新地址和已发布文件是否一致。文件名有其他变化时，可直接粘贴完整链接。"));
  }
  if(g.refs.some(r=>r.role==="package")){
    sha=control("新包 SHA-256（可选，留空会移除原校验值）");
  }
  if(g.key.startsWith("doc:")||g.key.startsWith("local:"))
    fields.append(node("p","跨目录请用完整网址或 / 开头的站内路径。替换时会使用上方输入的地址。"));
  fields.append(node("h3","修改范围"),node("p",preset.length===choices.length?
    "已选中全部同址引用。网页可按行取消勾选，折叠索引不改变选择。":
    (g.lineHit?"已预选定位行。":"已按当前来源筛选预选。")+"选择「全部」可同时更新其他页面和索引。"));
  if(choices.length>g.refs.length)fields.append(node("p","同一页面有多个入口使用此地址。请按链接文字和行号核对勾选范围。","warning"));
  readSelected=pickRefs(g.local?[...preset,...choices.filter(r=>!preset.includes(r))]:choices,preset,fields);
}
function relatedPicker(refInputs, fields) {
  const box=node("section","","related");
  fields.append(box);
  let select=()=>[];
  const memory=new Map();
  function update(){
    for (const el of box.querySelectorAll("input[type=checkbox]"))memory.set(el.dataset.refId,el.checked);
    const refs=distinct(refInputs.filter(([old,el])=>old&&el.value.trim()&&old!==el.value.trim())
      .flatMap(([old])=>{
        const key=data.links.find(r=>r.url===old)?.key;
        return (groupMap.get(key)?.refs||[]).filter(r=>["page","mirror"].includes(r.kind));
      }));
    box.replaceChildren();
    if (!refs.length) {box.hidden=true;select=()=>[];return;}
    box.hidden=false;
    box.append(node("h3","同步文档中的相同链接"),node("p","已列出使用原地址的页面和索引，可取消勾选。"));
    select=pickRefs(refs,refs.filter(r=>memory.get(r.id)!==false),box);
  }
  for(const [,el] of refInputs)el.addEventListener("input",update);
  update();
  return ()=>select();
}
function toolForm(row){
  const original=row?.entry;
  let readRelated=()=>[];
  openEditor(row?"编辑工具版本":"新增工具版本",()=>{
    const related=readRelated();
    return {action:"tool",original:original?.version,tool:tool.value,version:version.value.trim(),date:date.value.trim(),
      url:url.value.trim(),first:first.checked,related:related.map(r=>r.id),
      revision:revisions(data.toolPage,...related.map(r=>r.page))};
  });
  const tool=control("工具","","select");
  tool.append(...data.tools.map(t=>option(t.name,t.id)));
  if(row){tool.value=row.tool.id;tool.disabled=true;}
  const version=control("版本号",original?.version);
  const date=control("发布日期（可选）",original?.date || "");
  const url=control("下载地址",original?.url,"url");
  const first=control("在历史版本菜单中排到最前",!row,"checkbox");
  const fields=$("fields");
  const hint=node("p");fields.append(hint);
  tool.onchange=()=>{const t=data.tools.find(t=>t.id===tool.value);
    hint.textContent="历史版本菜单匹配 "+t.url_prefixes.join("、")+"。新增版本仅更新菜单，常用的 latest 地址可在「下载」中统一修改。";};
  tool.onchange();
  if(row)readRelated=relatedPicker([[original.url,url]],fields);
}

function control(label, value = "", type = "text", target = $("fields")) {
  const tag = node("label");
  const input = node(type === "select" ? "select" : "input");
  if (type === "checkbox") {
    input.type = type;
    input.checked = value;
    tag.className = "check";
    tag.append(input, label);
  } else {
    if (type !== "select") {
      input.type = type;
      input.value = value || "";
      input.spellcheck = false;
    }
    tag.append(label, input);
  }
  target.append(tag);
  return input;
}

function openEditor(caption, readForm) {
  $("fields").replaceChildren();
  $("title").textContent = caption;
  build = readForm;
  back();
  $("editor").showModal();
}

function back() {
  pending = null;
  $("error").hidden = $("changes").hidden = true;
  $("fields").hidden = false;
  $("editor").scrollTop = 0;
  $("submit").textContent = "预览修改";
  $("cancel").textContent = "取消";
}

function revisions(...names) {
  return Object.fromEntries(names.filter(Boolean).map(p => [p, data.pages[p]]));
}


function linkForm(){
  const candidates=pages.filter(p=>p.endsWith(".md"));
  openEditor("添加页面链接",()=>({action:"add",page:page.value,url:url.value.trim(),label:label.value,
    pair:pair.checked,otherLabel:second.value,revision:revisions(page.value,pair.checked&&other(page.value))}));
  const page=control("所在页面","","select");
  page.append(...candidates.map(p=>option(data.titles[p]+" · "+p,p)));
  if(candidates.includes($("page").value))page.value=$("page").value;
  $("fields").append(node("p","以列表项追加到所选 Markdown 页面末尾。"));
  const label=control("显示名称");
  const url=control("链接地址");
  url.placeholder="https://… 或 ../tools/index.md";
  const pair=control("同时添加到另一语言页面",false,"checkbox");
  const second=control("另一语言的显示名称");
  pair.onchange=()=>{second.parentNode.hidden=!pair.checked;};
  page.onchange=()=>{
    pair.checked=false;
    const otherPage=other(page.value);
    pair.disabled=!candidates.includes(otherPage);
    pair.parentNode.lastChild.textContent=pair.disabled?"未找到另一语言页面":"同时添加至 "+otherPage;
    pair.onchange();
  };
  page.onchange();
}
function releaseForm(row) {
  const record = row?.record;
  let targets,readRelated=()=>[];
  openEditor(record ? "编辑固件版本" : "新增固件版本", () => {
    const files = {};
    for (const [board, enabled, url, sha] of targets) {
      if (enabled.checked) files[board] = {url:url.value.trim(), sha256:sha.value.trim()};
    }
    const related=readRelated();
    return {action:"release",related:related.map(r=>r.id), create:!record, demo:demo.value, kind:kind.value,
      version:version.value.trim(), first:first?.checked, manual:manual.value.trim(),
      source:source.value.trim(), files, revision:revisions(data.firmwarePage,...related.map(r=>r.page))};
  });
  $("fields").append(node("p", "中文和英文页面共用此清单。各链接须使用 HTTPS。每个板型可单独提供下载地址，也可仅提供源码。"));
  const demo = control("Demo", "", "select");
  demo.append(...Object.keys(data.firmware).map(key => option(title(key), key)));
  const kind = control("固件类型", "", "select");
  const version = control("版本号", record?.version);
  version.placeholder = "例如 v1.5.0";
  const first = !record && control("设为所选开发板的默认版本", false, "checkbox");
  const source = control("工程源码地址（无预编译包时必填）", record?.source, "url");
  const manual = control("手动烧录说明链接（需要特殊步骤时填写）", record?.manual, "url");
  const boards = node("div", "", "boards");
  $("fields").append(node("h3", "适配板型"), node("p", "更换固件包时会清空旧的 SHA-256，请核对并填写新包的校验值。"), boards);
  if (record) {
    demo.value = row.demo;
    demo.disabled = kind.disabled = version.disabled = true;
  }
  kind.onchange = () => {
    boards.replaceChildren();
    targets = [];
    const releases = data.firmware[demo.value][kind.value];
    const names = [...new Set(releases.flatMap(r => Object.keys(r.files)))];
    if (record) names.sort((a, b) => Number(b === row.board) - Number(a === row.board));
    for (const board of names) {
      const file = record?.files[board];
      const block = node("div", "", "board");
      const enabled = control(board, Boolean(file) || names.length === 1, "checkbox", block);
      enabled.disabled = Boolean(file) || names.length === 1;
      const url = control("预编译包下载链接（可选）", file?.url, "url", block);
      const sha = control("SHA-256（可选）", file?.sha256, "text", block);
      url.oninput = () => { sha.value = url.value.trim() === file?.url ? file.sha256 || "" : ""; };
      enabled.onchange = () => {
        url.disabled = sha.disabled = url.parentNode.hidden = sha.parentNode.hidden = !enabled.checked;
      };
      enabled.onchange();
      boards.append(block);
      targets.push([board, enabled, url, sha]);
    }
  };
  demo.onchange = () => {
    kind.replaceChildren(...Object.keys(data.firmware[demo.value]).map(key => option(title(key), key)));
    if (record) kind.value = row.kind;
    kind.onchange();
  };
  demo.onchange();
  if(record)readRelated=relatedPicker([[record.source,source],[record.manual,manual],
    ...targets.map(([b,,u])=>[record.files[b]?.url,u])],$("fields"));
}

$("form").onsubmit = async event => {
  event.preventDefault();
  if ($("submit").disabled) return;
  $("submit").disabled = $("close").disabled = $("cancel").disabled = true;
  $("fields").inert=true;
  $("error").hidden = true;
  try {
    if (pending) {
      const operationSaved=pending.operation;
      const result = await api("save", pending);
      $("editor").close();
      const message = "已保存“" + result.title + "”，共更新 " + result.count + " 个文件。可在「备份」中恢复。";
      if(operationSaved?.action==="bulk"){
        const visible=$("query").value.trim();
        if(category!==aiCategory)category="全部";
        pageNumber=1;
        $("query").value=visible?operationSaved.url:"";
        $("manual").value="";
        $("multi").checked=false;
      }
      if(["release","tool","add","restore"].includes(operationSaved?.action)){
        category={release:"固件",tool:"工具版本",add:"全部",restore:"备份"}[operationSaved.action];
        $("query").value=operationSaved.version||operationSaved.url||"";
        $("page").value=$("manual").value=$("language").value="";
        clearLine();
        $("multi").checked=false;
        pageNumber=1;
      }
      await load(message);
      return;
    }
    const operation = build();
    const result = await api("preview", {operation});
    pending = {operation, fingerprint:result.fingerprint};
    $("changes").replaceChildren(node("h3", result.title + " · " + result.changes.length + " 个文件"));
    for (const alert of result.alerts) $("changes").append(node("p", alert, "warning"));
    const indexChanges=result.changes.filter(c=>c.page.startsWith("_extra/"));
    const indexes=node("details","","ai-index");
    indexes.append(node("summary",aiCategory+" · 将修改 "+indexChanges.length+" 个文件"));
    for (const change of result.changes) {
      const diff = node("pre");
      for (const line of change.diff) {
        diff.append(node("span", line, ({"+":"added", "-":"removed", "@":"line"})[line[0]]));
      }
      const block=node("details","","change");
      block.open=result.changes.length<=3 || change===result.changes[0];
      block.append(node("summary","source/"+change.page),diff);
      (indexChanges.includes(change)?indexes:$("changes")).append(block);
    }
    if(indexChanges.length)$("changes").append(indexes);
    const editedEnglish=result.changes.filter(c=>c.page.startsWith("en/"));
    if(editedEnglish.length){
      const tip=node("details","","change");
      tip.append(node("summary","与英文同步工具配合使用 · "+editedEnglish.length+" 个英文文件"));
      tip.append(node("p","WikiSync 会保护手工改动的英文内容。若后续同步提示冲突，核对中英文差异后，仅对已确认的文件运行相应的登记命令。"));
      const lines=editedEnglish.filter(c=>data.pages[other(c.page)]).map(c=>'.\\同步英文.bat accept --file "' + c.page.slice(3) + '"');
      if(lines.length)tip.append(node("pre",lines.join("\n")));
      $("changes").append(tip);
    }
    $("fields").hidden = true;
    $("changes").hidden = false;
    $("editor").scrollTop = 0;
    $("submit").textContent = operation.action === "restore" ? "确认恢复" : "备份并保存";
    $("cancel").textContent = "返回修改";
  } catch (err) {
    $("error").textContent = err.message;
    $("error").hidden = false;
    $("editor").scrollTop = $("editor").scrollHeight;
  } finally {
    $("submit").disabled = $("close").disabled = $("cancel").disabled = false;
    $("fields").inert=false;
  }
};
$("editor").oncancel=e=>{if($("submit").disabled)e.preventDefault();};
$("cancel").onclick = () => pending ? back() : $("editor").close();
$("close").onclick = () => $("editor").close();
function clearLine() {
  sourceLine=0;
  if(location.hash.startsWith("#page=")){
    const hash=$("page").value?pageLink($("page").value):"";
    history.replaceState(history.state,"",location.pathname+location.search+hash);
  }
}
$("query").oninput = () => {clearLine();pageNumber = 1; render();};
$("page").onchange = () => {
  sourceLine=0;
  history.replaceState(history.state,"",location.pathname+location.search+($("page").value?pageLink($("page").value):""));
  pageNumber=1;
  render();
};
$("language").onchange = () => { updatePages(); $("query").oninput(); };
$("reset").onclick = reset;
$("reload").onclick = () => load();
$("prev").onclick = () => { clearLine();pageNumber--; render(); $("tabs").scrollIntoView(); };
$("next").onclick = () => { clearLine();pageNumber++; render(); $("tabs").scrollIntoView(); };
$("add").onclick = () => linkForm();
$("release").onclick = () => releaseForm();
$("manual").onchange=$("sort").onchange=$("multi").onchange=()=>{pageNumber=1;render();};
$("newTool").onclick=()=>toolForm();
$("site-open").onclick=()=>preview("/");
$("demo-open").onclick=()=>preview("/demo/index.html");
window.addEventListener("focus",probe);

// 只广播保存事件。每个窗口仍独立读取同源索引，不共享表单或服务凭据。
const deskSync = (() => {
  const dialogs = [$("editor"), $("demo-manager"), $("chip-manager")].filter(Boolean);
  const blocked = () => dialogs.some(dialog => dialog.open);
  const status = node("p", "", "warning");
  status.id = "desk-sync-status";
  status.setAttribute("role", "status");
  status.hidden = true;
  $("notice").before(status);
  let channel, initialUI, applied, requestedHash = location.hash, chipVersion;
  let serial = Promise.resolve(), queued = false, legacyEvent = 0, legacyApplied = 0;
  function report(text) {
    status.textContent = text;
    status.hidden = !text;
  }
  function navigate() {
    if (!data || blocked() || !requestedHash) return;
    const hash = requestedHash;
    if (hash === "#demos" && !$("demo-manage")?.onclick) return;
    requestedHash = "";
    if (hash === "#demos") $("demo-manage").click();
    else if (hash.startsWith("#page=")) {
      const args=new URLSearchParams(hash.slice(1));
      const name=args.get("page")?.replace(/^source\//,"");
      if(name)showPage(name,args.get("line"));
    }
    else if (hash === "#links" || hash.startsWith("#search=") || hash === "#indexes" || hash.startsWith("#indexes&")) {
      category = hash.startsWith("#indexes")?aiCategory:"全部";
      reset();
      $("query").value = new URLSearchParams(hash.slice(1)).get("search") || "";
      history.replaceState(history.state,"",location.pathname+location.search+hash);
      render();
    }
  }
  async function version() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const response = await fetch("/api/desk-version", {cache:"no-store", signal:controller.signal});
      if (response.status === 404) return null;
      if (!response.ok) throw Error();
      const v = await response.json();
      if (typeof v.sources !== "string" || typeof v.ui !== "string" ||
          !["running", "restart"].includes(v.backend)) throw Error();
      if (initialUI === undefined) initialUI = v.ui;
      return v;
    } finally { clearTimeout(timer); }
  }
  async function sync(manual, message) {
    if (!manual && document.hidden) return;
    // 在扫描前取基线。扫描期间发生的修改交给下一次检查，不记成已读取。
    const event = legacyEvent;
    let v;
    try { v = await version(); }
    catch {
      report("暂时无法检查 Wiki 更新，已保留当前内容。连接恢复后会自动重试。");
      if (!manual) return;
    }
    const uiChanged = v && v.ui !== initialUI;
    const changed = !data || (v ? v.sources !== applied : event !== legacyApplied);
    if (v && data && changed && chipVersion !== v.sources && $("chip-manager")?.open) {
      const update = new Event("wiki-index-changed", {cancelable:true});
      if (!$("chip-manager").dispatchEvent(update)) chipVersion = v.sources;
    }
    const notices = [];
    const reviews=document.querySelector(".review-entry");
    if(reviews && v!==undefined){
      const outdated=!v || v.backend==="restart";
      reviews.onclick=outdated ? event=>{
        event.preventDefault();
        report("此窗口仍在使用旧版服务。请双击工程根目录的“启动Wiki管理.bat”，从新打开的工作台进入文档审查清单。");
        status.scrollIntoView({block:"nearest"});
      } : null;
      reviews.title=outdated?"旧窗口，请从启动脚本打开新版工作台":"查看问题、批注与修复进度";
    }
    if (v?.backend === "restart") notices.push("管理服务已更新，请保存手头工作后重启 Wiki 管理服务。");
    if (v === null) notices.push("当前服务仅支持同浏览器保存通知和切回时刷新。重启 Wiki 管理服务可启用自动检测。");
    if (blocked() && data && (uiChanged || changed)) notices.push("有更新，关闭编辑窗口后会自动同步。");
    if (v !== undefined) report(notices.join(" "));
    if (!manual && (document.hidden || blocked())) return;
    if (uiChanged && !blocked() && !document.hidden) {
      location.reload();
      return;
    }
    if (!manual && !changed) return;
    if (await loadIndex(message, !manual)) {
      applied = v?.sources;
      legacyApplied = event;
      navigate();
    }
  }
  // 手动重扫、保存后的刷新和后台检查串行执行，防止晚到的旧响应覆盖新列表。
  function enqueue(task) {
    serial = serial.then(task).catch(() => report("自动同步未完成，请重新扫描。"));
    return serial;
  }
  function check(fallback = false) {
    if (fallback) legacyEvent++;
    if (document.hidden || queued) return;
    queued = true;
    enqueue(() => { queued = false; return sync(false); });
  }
  function saved(path) {
    try { channel?.postMessage("saved"); } catch { /* 版本检查仍可发现变更 */ }
    // 链接和 Demo 保存后已有 load()。芯片管理只刷新自己的列表。
    if (path === "chip-save") check(true);
  }
  try {
    channel = new BroadcastChannel("wiki-admin:changes:v1");
    channel.onmessage = e => { if (e.data === "saved") check(true); };
  } catch { /* 不支持广播的浏览器使用版本检查 */ }
  for (const dialog of dialogs) dialog.addEventListener("close", () => {
    if (dialog.id === "demo-manager" && location.hash === "#demos") {
      history.replaceState(history.state, "", location.pathname + location.search);
    }
    check();
    navigate();
  });
  window.addEventListener("hashchange", () => { requestedHash = location.hash; navigate(); });
  document.addEventListener("DOMContentLoaded", navigate, {once:true});
  let timer;
  function resume() {
    clearTimeout(timer);
    timer = setTimeout(() => check(!!data), 100);
  }
  window.addEventListener("focus", resume);
  window.addEventListener("pageshow", e => { if (e.persisted) resume(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) resume(); });
  setInterval(() => check(), 4000);
  return {blocked, saved, load:message => enqueue(() => sync(true, message))};
})();
load();
