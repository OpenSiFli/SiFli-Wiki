"use strict";
// Both the workbench and the review list use the same navigation and preview service.
const desk = (() => {
  const header = document.getElementById("desk-header");
  const modules = [
    ["links", "link-manage", "链接管理", "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 1 0-7-7L12 5 M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 1 0 7 7L12 19"],
    ["chips", "chip-manage", "芯片选型管理", "M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3"],
    ["demos", "demo-manage", "Demo 测试管理", "M4 3h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1 M9 21h6m-3-3v3 M10 7l5 3.5-5 3.5z"],
    ["reviews", "review-manage", "文档审查清单", "M9 5H5v16h14V5h-4M9 3h6v4H9z M8.5 13l2.5 2.5 5-5"]
  ];
  header.innerHTML = `
    <div class="desk-tools">
      <strong><span>SiFli</span> Wiki 管理工作台</strong>
      <span class="desk-local">本机管理</span>
      <span id="site" role="status">正在检测预览站</span>
      <button id="site-open" type="button" disabled>打开 Wiki ↗</button>
      <button id="demo-open" type="button" disabled>预览 Demo ↗</button>
    </div>
    <nav aria-label="工作台导航" id="desk-nav">
      ${modules.map(([key, id, label, path]) => `
        <a id="${id}" href="${key === "reviews" ? "/reviews" : "/#" + key}" data-module="${key}">
          <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none"
               stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="${path}"></path>
          </svg>${label}
        </a>`).join("")}
    </nav>`;
  const nav = header.querySelector("nav");
  const site = header.querySelector("#site");
  const wiki = header.querySelector("#site-open");
  const demo = header.querySelector("#demo-open");
  let api, report, connecting;

  function select(key) {
    for (const link of nav.children) {
      if (link.dataset.module === key) {
        link.setAttribute("aria-current", "page");
        document.title = link.textContent.trim() + " · SiFli Wiki 管理工作台";
      } else link.removeAttribute("aria-current");
    }
  }

  function badge(info) {
    site.dataset.state = info.state;
    if (info.sandbox) header.querySelector(".desk-local").textContent = "模拟工作台 · 仅保存到副本";
    site.textContent = {ready:"预览站已连接",off:"预览站未启动",starting:"正在构建中英文站",busy:"预览端口已占用",slow:"构建时间较长"}[info.state];
    wiki.textContent = info.state === "off" ? "启动预览站" : "打开 Wiki ↗";
  }
  async function probe() {
    try { badge(await api("site")); }
    catch { site.textContent = "预览服务不可用"; delete site.dataset.state; }
  }
  async function startSite() {
    let info = await api("site", {});
    badge(info);
    for (let i=0; i<100 && info.state==="starting"; i++) {
      await new Promise(r=>setTimeout(r,1500));
      info=await api("site");
      badge(info);
      if(info.state==="ready") info=await api("site",{});
      if(info.state==="off") throw Error("启动失败，请检查 WikiAdmin 下的 preview.log。");
    }
    if (info.state !== "ready") throw Error(info.state === "busy" ?
      "8000 端口由其他服务使用，或预览站尚未就绪。请检查 start_dev 窗口。" :
      "暂未连接到预览站，请稍后重试，或查看 WikiAdmin 下的 preview.log。");
    return info;
  }
  async function preview(target) {
    const win = window.open("about:blank","_blank");
    if (win) {
      win.opener=null;
      win.document.title="正在打开 Wiki";
      win.document.body.textContent="正在连接本地 Wiki… 首次启动需要构建中英文页面，请稍候。";
    }
    try {
      const info = await (connecting ||= startSite().finally(()=>connecting=null));
      const url = typeof target === "string" ? info.origin + target : target(info);
      if (!win) location.assign(url);
      else if (!win.closed) win.location.replace(url);
    } catch (err) {
      if (win && !win.closed) win.document.body.textContent = err.message;
      report(err);
    }
  }
  function connect(request, onError) {
    api = request;
    report = onError;
    wiki.onclick = () => preview("/");
    demo.onclick = () => preview("/demo/index.html");
    window.addEventListener("focus", probe);
    probe();
  }
  function ready() { wiki.disabled = demo.disabled = false; }
  return {nav, select, connect, ready, preview};
})();
