"use strict";
// Exercise the real two-step save and undo flows on a disposable workbench.
const assert = require("node:assert/strict");
const {spawn} = require("node:child_process");
const {once} = require("node:events");
const {createInterface} = require("node:readline");
const {existsSync} = require("node:fs");
const {resolve} = require("node:path");
const {chromium} = require("playwright");
const root = resolve(__dirname,"../..");
const python = resolve(root,process.platform === "win32" ? "venv/Scripts/python.exe" : "venv/bin/python");
const setup = `
import sys, threading
from test_chips import ChipRoundTrip
from admin import make_server
case = ChipRoundTrip("test_preview_save_and_restore")
try:
    case.setUp()
    case.save(dict(case.op, action="add", part=case.private_item))
    baseline = case.store.snapshot()
    with make_server(case.catalogue, port=0) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        print(server.origin, flush=True)
        sys.stdin.readline()
        server.shutdown()
        worker.join()
    assert case.store.snapshot() == baseline, "Series restore mismatch"
finally:
    case.doCleanups()
`;

async function exercise(browser, origin) {
  const page = await browser.newPage({viewport:{width:1366,height:850}});
  const errors = [];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("dialog",d=>d.accept());
  page.setDefaultTimeout(7500);
  const tab = key => page.click('#chip-nav [data-view="'+key+'"]');
  const select = id => page.selectOption("#chip-family-edit",id);
  const fill = (key,value) => page.fill("#chip-"+key,value);
  const fits = async () => assert(await page.locator("#chip-manager").evaluate(m=>m.scrollWidth<=m.clientWidth+1));
  const submit = async (save=false) => {
    await page.click("#chip-submit");
    await page.waitForFunction(()=>!document.getElementById("chip-body").inert);
    const message = await page.innerText("#chip-message");
    assert.notEqual(await page.getAttribute("#chip-message","data-status"),"error",message);
    if (save) {
      assert.match(message,/已保存/);
      return message.split("备份编号 ").at(-1);
    }
    assert(await page.isVisible("#chip-preview"),message);
    assert.doesNotMatch(await page.innerText("#chip-preview"),/芯片型号指南\.md/);
  };
  const undo = async key => {
    await tab("parts");
    await page.click("#chip-restore");
    await page.selectOption("#chip-backup",key);
    await submit();
    await submit(true);
  };
  const tool = await browser.newPage();
  tool.on("pageerror",e=>errors.push(e.message));
  const number="SF32LB593TEST6";
  async function checkTool(visible) {
    await tool.goto(origin+"/chip-selector");
    await tool.waitForSelector("#series");
    assert.equal(await tool.locator('#series option[value="59"]').count(),Number(visible));
    if (visible) await tool.selectOption("#series","59");
    assert.equal(await tool.locator('#tableResults tr[data-part="'+number+'"]').count(),Number(visible));
    assert(!(await tool.content()).includes("SF32LB573UTEST6"));
  }
  await page.goto(origin+"/#chips");
  await page.waitForSelector("#chip-results .chip-row");
  await tab("series");
  await select("57");
  await page.click("#chip-delete-series");
  assert.match(await page.innerText("#chip-message"),/仅工作台/);
  await page.getByLabel("蓝牙版本",{exact:true}).fill("9.9");
  await page.click("#chip-add-series");
  assert.match(await page.innerText("#chip-message"),/先预览并保存/);
  assert.equal(await page.getByLabel("蓝牙版本",{exact:true}).inputValue(),"9.9");
  await tab("parts");
  await tab("series");
  await select("52");
  await page.click("#chip-add-series");
  await page.setViewportSize({width:360,height:800});
  await fits();
  await fill("series-id","52");
  assert(!(await page.locator("#chip-series-id").evaluate(el=>el.validity.valid)));
  await fill("series-id","SF32LB59x");
  assert(await page.isHidden("#chip-ioVoltage"));
  assert(await page.isHidden("#chip-hcpuGpio"));
  for (const [k,v] of Object.entries({
    "series-label":"测试系列","series-summary":"临时验证","series-zh":"sample-cn","series-en":"sample-en",
    number,package:"QFN68L",dimensions:"7x7x0.9",pitch:"0.35",gpio:"40",vmin:"1.8",vmax:"3.3",
  })) await fill(k,v);
  assert(!(await page.locator("#chip-source").evaluate(el=>el.validity.valid)));
  await page.selectOption("#chip-source","ds");
  await submit();
  await fits();
  assert.match(await page.innerText("#chip-preview"),/SF32LB59x/);
  await page.click("#chip-back");
  assert.equal(await page.inputValue("#chip-number"),number);
  await submit();
  const added = await submit(true);
  assert.equal(await page.inputValue("#chip-family-edit"),"59");
  await checkTool(true);
  await page.click("#chip-delete-series");
  await fits();
  assert((await page.innerText("#chip-editor")).includes(number));
  await fill("confirm-series","SF32LB59X");
  assert(!(await page.locator("#chip-confirm-series").evaluate(el=>el.validity.valid)));
  await page.click("#chip-back");
  assert.equal(await page.inputValue("#chip-family-edit"),"59");
  await page.click("#chip-delete-series");
  await fill("confirm-series","SF32LB59x");
  await submit();
  const removed = await submit(true);
  await checkTool(false);
  await undo(removed);
  await checkTool(true);
  await undo(added);
  await checkTool(false);
  assert.deepEqual(errors,[]);
  console.log("PASS series add, delete, two restores, private records, unsaved edits and mobile layout");
}

(async()=>{
  const server = spawn(existsSync(python)?python:"python",["-B","-c",setup],{
    cwd:resolve(root,"AI-Doc/WikiAdmin"),windowsHide:true,stdio:["pipe","pipe","inherit"]});
  const done = once(server,"exit");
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
