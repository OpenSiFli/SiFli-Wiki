"use strict";
// Launch the real admin with the disposable files from test_chips. The developer's
// catalog, guides, private records and backup directory are never edited.
const assert = require("node:assert/strict");
const {spawn} = require("node:child_process");
const {once} = require("node:events");
const {createInterface} = require("node:readline");
const {existsSync} = require("node:fs");
const {resolve} = require("node:path");
const {chromium} = require("playwright");
const root = resolve(__dirname,"../..");
const venv = resolve(root,process.platform === "win32" ? "venv/Scripts/python.exe" : "venv/bin/python");
const setup = `
import sys, threading
from test_chips import ChipRoundTrip
from admin import make_server
case = ChipRoundTrip("test_preview_save_and_restore")
try:
    case.setUp()
    with make_server(case.catalogue, port=0) as server:
        worker=threading.Thread(target=server.serve_forever,daemon=True)
        worker.start()
        print(server.origin,flush=True)
        sys.stdin.readline()
        server.shutdown()
        worker.join()
    assert case.store.snapshot() == case.original, "Backup restore mismatch"
finally:
    case.doCleanups()
`;
async function exercise(browser,origin) {
  const page=await browser.newPage({viewport:{width:1366,height:850}});
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.on("dialog",d=>d.accept());
  page.setDefaultTimeout(6500);
  const tab=key=>page.click('#chip-nav [data-view="'+key+'"]');
  const field=(root,key)=>root.locator('[data-field="'+key+'"]');
  const submit=async (save=false)=>{
    await page.click("#chip-submit");
    await page.waitForFunction(()=>!document.getElementById("chip-body").inert);
    const msg=await page.innerText("#chip-message");
    assert.notEqual(await page.getAttribute("#chip-message","data-status"),"error",msg);
    if(save) assert.match(msg,/已保存/);
    else assert(await page.isVisible("#chip-preview"),msg);
  };
  await page.goto(origin+"/#chips");
  await page.waitForSelector("#chip-results .chip-row");
  const baseline=await (await page.request.get(origin+"/api/chips")).json();
  const first=baseline.products[0];
  const visible=first.orderingParts.filter(p=>!p.wiki);
  const rows="#tableResults tr[data-part]";
  const edit=page.locator("#chip-editor");
  const last=edit.locator(".chip-setting").last();
  await tab("filters");
  assert.equal(await edit.locator('[data-key="includeUnknown"]').count(),0);
  // Explicitly enable these filters in the disposable catalog to exercise
  // their behavior even when they are disabled on the published site.
  for (const key of ["btVersion","usbRole","i2sMode","i2sTdm"])
    await field(edit.locator('[data-key="'+key+'"]'),"enabled").check();
  const bluetooth=edit.locator('[data-key="bluetooth"]');
  await bluetooth.getByText("移除",{exact:true}).click();
  assert.equal(await bluetooth.count(),0);
  await edit.locator("summary").filter({hasText:"已移除"}).click();
  await edit.getByText("恢复",{exact:true}).click();
  await bluetooth.locator("button.edit").click();
  await bluetooth.locator(".chip-opt").first().getByText("移除",{exact:true}).click();
  await page.click("#chip-settings-add");
  await field(last,"label").fill("选型验证");
  await field(last,"en").fill("Test group");
  await last.getByText("新增可选值",{exact:true}).click();
  const choice=last.locator(".chip-opt");
  await field(choice,"label").fill("验证型号");
  await field(choice,"en").fill("Test parts");
  await choice.locator(".chip-family").first().locator("input").first().check();
  await tab("peripherals");
  const uart=edit.locator('[data-key="UART"]');
  await uart.locator("button.edit").click();
  await field(uart,"57").fill("");
  await page.click("#chip-settings-add");
  await field(last,"key").fill("TESTBUS");
  await field(last,"label").fill("测试总线");
  await field(last,"en").fill("Test bus");
  await field(last,first.id).fill("2");
  await field(last,"compare").uncheck();
  await edit.locator('[data-key="PDM"] [data-field="detail"]').uncheck();
  await tab("facts");
  const fact=edit.locator('[data-key="uart"]');
  await fact.locator("button.edit").click();
  await field(fact,first.id).fill("UART EXAMPLE");
  await tab("series");
  await edit.getByLabel("蓝牙版本",{exact:true}).fill("9.9");
  const busSetting=name=>edit.getByRole("combobox",{name,exact:true});
  for (const name of ["I²S 时分复用（TDM）","I²C 自动任务（AT）","电子纸专用接口"])
    assert.deepEqual(await busSetting(name).locator("option").allTextContents(),["支持","不支持"]);
  await busSetting("I²S 时钟角色").selectOption("slave");
  await busSetting("I²S 时分复用（TDM）").selectOption("true");
  await busSetting("I²C 自动任务（AT）").selectOption("false");
  await page.click("#chip-add-series-field");
  const extra=edit.locator(".chip-family-field").last();
  await extra.getByLabel("参数名称",{exact:true}).fill("麦克风阵列");
  await extra.getByLabel("英文名称",{exact:true}).fill("Mic array");
  await extra.getByLabel(first.name+" 参数值",{exact:true}).fill("四通道");
  await extra.getByLabel(first.name+" 英文值",{exact:true}).fill("Four channels");
  await page.selectOption("#chip-family-edit","57");
  assert.equal(await extra.getByLabel("SF32LB57x 参数值",{exact:true}).inputValue(),"");
  await extra.getByLabel("SF32LB57x 参数值",{exact:true}).fill("双通道");
  await page.selectOption("#chip-family-edit",first.id);
  assert.equal(await extra.getByLabel(first.name+" 参数值",{exact:true}).inputValue(),"四通道");
  await page.click("#chip-add-series-field");
  await extra.getByText("删除",{exact:true}).click();
  assert.equal(await edit.locator(".chip-family-field").count(),(baseline.settings.seriesFields?.length??0)+1);
  await tab("specs");
  await edit.getByPlaceholder("填写中文名称").first().fill("附加测试组");
  await edit.getByText("新增分类",{exact:true}).click();
  await edit.getByPlaceholder("填写中文名称").last().fill("附加测试项");
  await edit.getByText("新增参数",{exact:true}).click();
  await edit.locator("textarea").first().fill("VALUE-52");
  await tab("presentation");
  await edit.getByLabel("PSRAM",{exact:true}).uncheck();
  await edit.getByLabel("开发资源",{exact:true}).uncheck();
  await edit.getByLabel("默认排序").selectOption("perf");
  await tab("docs");
  await edit.getByLabel("选型工具版本").fill("99.33");
  await tab("limits");
  await field(edit,"maxCompare").fill("3");
  await submit();
  assert.match(await page.innerText("#chip-preview"),/测试总线/);
  assert.match(await page.innerText("#chip-preview"),/四通道/);
  assert.match(await page.innerText("#chip-preview"),/双通道/);
  assert.doesNotMatch(await page.innerText("#chip-preview"),/芯片型号指南\.md/);
  await submit(true);
  const tool=await browser.newPage();
  tool.setDefaultTimeout(6000);
  tool.on("pageerror",err=>errors.push(err.message));
  await tool.goto(origin+"/chip-selector");
  assert.equal(await tool.inputValue("#sort"),"perf");
  assert.equal(await tool.locator("#bluetooth option[value=dual]").count(),0);
  assert.equal(await tool.locator("#tableResults th[data-column=psram]").count(),0);
  await tool.selectOption("#series",first.id);
  await tool.selectOption("#i2sTdm","yes");
  await tool.selectOption("#i2sMode","master");
  assert.equal(await tool.locator(rows).count(),0);
  await tool.selectOption("#i2sMode","slave");
  assert.equal(await tool.locator(rows).count(),visible.length);
  await tool.click("#reset");
  await tool.selectOption("#usbRole","device");
  assert.equal(await tool.locator(rows).count(),4);
  await tool.click("#reset");
  await tool.selectOption("#btVersion","9.9");
  assert.equal(await tool.locator(rows).count(),visible.length);
  await tool.click("#reset");
  await tool.locator("#customControls select").selectOption({index:1});
  await tool.fill("#testbusMin","2");
  const numbers=await tool.locator(rows).evaluateAll(rs=>rs.map(r=>r.dataset.part));
  assert.deepEqual(numbers.sort(),visible.map(x=>x.number).sort());
  assert.equal(await tool.locator('#btVersion option[value="9.9"]').count(),1);
  await tool.locator(rows+" .part-detail").first().click();
  assert.equal(await tool.innerText('[data-count="TESTBUS"] dd'),"2");
  assert.equal(await tool.locator('[data-count="PDM"]').count(),0);
  assert.equal(await tool.locator("#dialogContent .resource-grid").count(),0);
  assert.match(await tool.textContent("#dialogContent"),/UART EXAMPLE/);
  assert.match(await tool.textContent("#dialogContent"),/VALUE-52/);
  assert.match(await tool.innerText(".family-parameters"),/四通道/);
  assert.match(await tool.innerText("#dialogContent"),/不支持自动任务/);
  await tool.click("#closeDialog");
  await tool.click('[data-language="en"]');
  assert.equal(await tool.innerText('#customControls label'),"Test group");
  await tool.locator(rows+" .part-detail").first().click();
  assert.equal(await tool.innerText('[data-count="TESTBUS"] dt'),"Test bus");
  assert.match(await tool.innerText(".family-parameters"),/Four channels/);
  await tool.click("#closeDialog");
  await tool.click("#reset");
  await tool.locator('#tableResults tr[data-series="57"] .part-detail').first().click();
  assert.equal(await tool.innerText('[data-count="UART"] dd'),"0");
  const uartFact=tool.locator(".interface-facts div").filter({has:tool.getByText("UART",{exact:true})});
  assert.equal(await uartFact.locator("dd").innerText(),"Not supported");
  await tool.click("#closeDialog");
  await tool.fill("#uartMin","1");
  assert.equal(await tool.locator('#tableResults tr[data-series="57"]').count(),0);
  await tool.click("#reset");
  for(const id of [first.id,"57"]) await tool.locator('#tableResults tr[data-series="'+id+'"] input[data-select]').first().check();
  await tool.click("#compareNow");
  await tool.selectOption("#category","系列概览");
  assert.match(await tool.innerText("#compareTable"),/Mic array/);
  assert.match(await tool.innerText("#compareTable"),/Four channels/);
  const pending=tool.waitForEvent("download");
  await tool.click("#export");
  const csv=require("node:fs").readFileSync(await (await pending).path(),"utf8");
  assert.match(csv,/Mic array/);
  assert.match(csv,/Four channels/);
  await tool.close();
  await tab("parts");
  await page.click("#chip-restore");
  await submit();
  await submit(true);
  const after=await (await page.request.get(origin+"/api/chips")).json();
  assert.equal(after.revision,baseline.revision);
  await page.setViewportSize({width:360,height:800});
  for (const key of ["filters","peripherals","groups","facts","limits","series","specs","presentation","docs"]) {
    await tab(key);
    assert(await page.locator("#chip-manager").evaluate(m=>m.scrollWidth<=m.clientWidth+1),key+" mobile overflow");
  }
  assert.deepEqual(errors,[]);
  console.log("PASS workbench configuration, selector, bilingual details, restore and mobile tabs");
}
(async()=>{
  const server=spawn(existsSync(venv)?venv:"python",["-B","-c",setup],{
    cwd:resolve(root,"AI-Doc/WikiAdmin"),windowsHide:true,stdio:["pipe","pipe","inherit"]});
  const done=once(server,"exit");
  let browser;
  try {
    const reader=createInterface({input:server.stdout});
    const origin=await Promise.race([once(reader,"line").then(([url])=>url),done.then(()=>{throw Error("Server failed to start");})]);
    assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);
    browser=await chromium.launch({channel:"msedge",headless:true});
    await exercise(browser,origin);
  } finally {
    server.stdin.end("\n");
    await browser?.close();
    const [exit]=await done;
    if(exit!==0) process.exitCode=1;
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
