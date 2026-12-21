// node scripts/chip-selector/browser-test.cjs [URL of the standalone selector]
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const target = process.argv[2] || pathToFileURL(resolve(__dirname, "../../source/_static/芯片选型对比.html"));
const wiki = ["573UB766", "573UB776", "575UC7N6", "57ZVN3N6", "57ZVN7N6", "580VNN36", "581VCN36"]
  .map(suffix => "SF32LB" + suffix);
const pair = ["SF32LB573UB7N6", "SF32LB57GVD776"];

async function exercise(browser, lang) {
  const url = new URL(target);
  url.searchParams.set("lang", lang);
  const page = await browser.newPage({ acceptDownloads: true, viewport: { width: 1440, height: 960 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(8000);
  await page.addInitScript(() => {
    // Exercise the share dialog without changing the system clipboard or opening a print dialog.
    Object.defineProperty(navigator, "clipboard", { value: undefined });
    window.print = () => window.dispatchEvent(new Event("beforeprint"));
  });
  const rows = page.locator("#tableResults tr[data-part]");
  const count = id => page.locator('#tableResults tr[data-series="' + id + '"]').count();
  const select = part => page.locator('#tableResults input[data-select="' + part + '"]');
  async function csv(button) {
    const pending = page.waitForEvent("download");
    await page.click(button);
    const file = await pending;
    assert.match(file.suggestedFilename(), /\.csv$/i);
    const text = await readFile(await file.path(), "utf8");
    if (lang === "en") assert.doesNotMatch(text, /[\u4e00-\u9fff]/);
    return text;
  }
  async function widths() {
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 960 });
      const actual = await page.evaluate(() => document.documentElement.scrollWidth);
      assert(actual <= width + 1, lang + " page overflow " + actual + " at " + width);
    }
  }
  await page.goto(url.href);
  await rows.first().waitFor();
  assert.equal(await page.getAttribute("html", "lang"), lang === "en" ? "en" : "zh-CN");
  if (lang === "en") assert.doesNotMatch((await page.innerText("body")).replace(/^中文$/m, ""), /[\u4e00-\u9fff]/);
  const parts = await rows.evaluateAll(items => items.map(row => row.dataset.part));
  assert.equal(parts.length, 40);
  assert.equal(new Set(parts).size, 40);
  assert.equal(parts.filter(part => !wiki.includes(part)).length, 33);
  assert.equal(await page.locator("#cards .product").count(), 7);
  await widths();
  const english = lang === "en";
  const headings = await page.innerText("#tableResults thead");
  assert.doesNotMatch(headings, /GPIO|I²[CS]|USB|SPI|UART|控制器/);
  assert.match(headings, /蓝牙|Bluetooth/);
  assert.equal(await rows.locator(".part-detail").count(), 40);
  assert.equal(await page.locator(".filters input[type=number]").count(),31);
  await page.click('[data-help="buses"]');
  assert.match(await page.innerText("#dialogContent"), /CAN FD/);
  if (english) assert.doesNotMatch(await page.innerText("#dialogContent"), /[\u4e00-\u9fff]/);
  await page.click("#closeDialog");
  for (const [key, n, family, fs, hs] of [["usbhsMin",6,"58","0","1"],["usbfsMin",34,"52","1","0"]]) {
    await page.fill("#" + key, "1");
    assert.equal(await rows.count(),n);
    if (family === "58") assert.equal(await count(family),6);
    else assert.equal(await count("58"),0);
    await rows.first().locator(".part-detail").click();
    const details = page.locator("#dialogContent");
    assert.equal(await details.locator("[data-count]").count(),31);
    assert.equal(await details.locator("[data-count=USBFS] dd").innerText(), fs);
    assert.equal(await details.locator("[data-count=USBHS] dd").innerText(), hs);
    assert.equal(await details.locator("[data-count=USB] dd").innerText(), "1");
    assert.match(await details.innerText(),/SWD/);
    if (english) assert.doesNotMatch(await details.innerText(), /[\u4e00-\u9fff]/);
    await page.click("#closeDialog");
    await page.click("#reset");
  }
  await page.selectOption("#usbRole","device");
  assert.equal(await rows.count(),4);
  await page.fill("#spiMin","4");
  assert.equal(await rows.count(),3);
  await page.fill("#i2sMin","2");
  assert.equal(await rows.count(),1);
  await rows.first().locator(".part-detail").click();
  assert.equal(await page.innerText("#dialogContent h2"), "SF32LB557VD3A6");
  assert.equal(await page.innerText("#dialogContent [data-count=GPIO] dd"), "113");
  assert.match(await page.innerText("#dialogContent"),/仅设备 Device|Device only/);
  await page.click("#closeDialog");
  await page.click("#reset");
  await page.click("#morePeripherals");
  assert(await page.isVisible("#adcchMin"));
  await page.fill("#adcchMin","12");
  assert.equal(await rows.count(),13);
  await page.click("#reset");
  await page.fill("#search", "SF32LB573UB766");
  assert.equal(await rows.count(), 1);
  if (lang === "en") assert.match(await page.innerText("#resultSummary"), /1 matching part · 1 active filter ·/);
  await page.click("#cardView");
  const source = await page.innerText("#cards .product-alert");
  assert.match(source, /Wiki/);
  assert.doesNotMatch(source, /订购表第|ordering table p\./);
  await page.click("#cards .part-list summary");
  await page.click("#cards .part-detail");
  assert.equal(await page.innerText("#dialogContent h2"), "SF32LB573UB766");
  await page.click("#closeDialog");
  await page.click("#tableView");
  await page.click("#reset");
  for (const [id, n] of [["57", 7], ["57X", 6], ["58", 6]]) {
    await page.selectOption("#series", id);
    assert.equal(await rows.count(), n);
    assert.equal(await count(id), n);
  }
  await page.click("#reset");
  await page.selectOption("#btVersion", "5.2");
  assert((await count("55")) > 0);
  assert.equal(await rows.count(), await count("55"));
  await page.selectOption("#btVersion", "6.3");
  assert.equal(await count("55"), 0);
  if (!await page.isVisible("#i2cMin")) await page.click("#peripheralSection summary");
  for (const [input, minimum] of [["#i2cMin", 4], ["#i2sMin", 2]]) {
    await page.fill(input, String(minimum + 1));
    assert.equal((await count("57")) + (await count("57X")), 0);
    await page.fill(input, String(minimum));
    assert.equal(await count("57"), 7);
    assert.equal(await count("57X"), 6);
  }
  const results = await csv("#export");
  for (const part of [...pair, ...wiki.slice(0, 5)]) assert(results.includes(part), part);
  assert(!results.includes("SF32LB551U4O5"));
  assert.match(results, /I[²2]C/);
  assert.match(results, /I[²2]S/);
  for (const label of ["FS USB","HS USB","UART","SPI","GPIO","CAN","PDM","SWD"]) assert(results.includes(label));
  for (const part of pair) await select(part).check();
  await page.click("#compareNow");
  await page.selectOption("#category", "蓝牙与接口");
  const radios = await page.innerText("#compareTable");
  for (const value of ["6.3", "I²C", "I²S", "TDM", "AT", "BR/EDR", "3.4 Mbit/s","FS USB","HS USB","Host","SPI","SDMMC","SWD"])
    assert(radios.includes(value), value);
  await page.selectOption("#category", "重点参数");
  await page.check("#diffOnly");
  const family = page.locator("#compareTable tbody tr").filter({
    has: page.locator("td:first-child", { hasText: /^(所属系列|Family)$/ }),
  });
  assert.deepEqual(await family.locator("td").allTextContents(),
    [lang === "en" ? "Family" : "所属系列", "SF32LB57x", "SF32LB57X"]);
  const comparison = await csv("#compareCsv");
  for (const part of pair) assert(comparison.includes(part));
  assert.match(comparison, /6\.3/);
  await page.evaluate(() => window.addEventListener("beforeprint", () => document.body.dataset.printed = "yes"));
  await page.click("#print");
  assert.equal(await page.getAttribute("body", "data-printed"), "yes");
  assert.deepEqual(await page.locator("#printReport thead strong").allTextContents(), pair);
  assert.match(await page.textContent("#printReport thead"), /SF32LB57x.*DS5701.*SF32LB57X.*DS5702/);
  if (lang === "en") assert.doesNotMatch(await page.textContent("#printReport"), /[\u4e00-\u9fff]/);
  await page.click("#share");
  const share = await page.inputValue("#shareValue");
  assert.match(share, /(?:^|#)s=/);
  await page.click("#closeDialog");
  await page.click("#clearCompare");
  await page.click("#reset");
  await page.click("#sources");
  await page.fill("#importValue", share);
  await page.click("#importState");
  assert.equal(await page.inputValue("#btVersion"), "6.3");
  assert.equal(await page.inputValue("#i2cMin"), "4");
  assert.equal(await page.inputValue("#i2sMin"), "2");
  assert(await page.isChecked("#diffOnly"));
  for (const part of pair) assert(await select(part).isChecked());
  await page.click("#reset");
  const extra = parts.filter(part => !pair.includes(part));
  for (const part of extra.slice(0, 6)) await select(part).check();
  await select(extra[6]).click();
  assert(!await select(extra[6]).isChecked());
  assert.equal(await page.locator("#tableResults input:checked").count(), 8);
  assert.equal(await page.locator("#compareTable thead th").count(), 9);
  await widths();
  assert.deepEqual(errors, []);
  await page.close();
  console.log("PASS", lang, "40 parts, filters, comparison, CSV, print preview, sharing, 5 widths");
}

(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    for (const lang of ["zh", "en"]) await exercise(browser, lang);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
