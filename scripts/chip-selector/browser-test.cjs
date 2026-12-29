// node scripts/chip-selector/browser-test.cjs [URL of the standalone selector]
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const target = process.argv[2] || pathToFileURL(resolve(__dirname, "../../source/_static/芯片选型对比.html"));
const data = require("./catalog.json");
const publicParts = data.products.flatMap(p => p.orderingParts.map(x => x.number)).sort();
const size = where => data.products.filter(where).reduce((n,p) => n+p.orderingParts.length,0);
const editionStatus = /未录入|Not recorded|草稿|发布版|\b(?:draft|released|undefined)\b|(?:DS|UM)\d{4}|\.pdf\b|#page=|\bV\d+\.\d+\.\d+/i;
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
    assert.doesNotMatch(text, editionStatus);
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
  assert.equal(new Set(parts).size, publicParts.length);
  assert.deepEqual([...parts].sort(), publicParts);
  assert.equal(await page.locator("#origin, .part-source").count(), 0);
  const enabled = key => data.settings.filters.some(f=>f.key===key && f.enabled && !f.removed);
  await page.selectOption("#display", "EPD");
  assert.equal(await rows.count(), 8);
  assert.equal(await page.locator("#includeUnknown, .sku-warning").count(),0);
  await page.click("#reset");
  assert.doesNotMatch(await page.innerText("body"),editionStatus);
  const allParts = await csv("#export");
  assert.match(allParts,lang==="en" ? /TDM unsupported/ : /不支持 TDM/);
  assert.match(allParts,lang==="en" ? /no autonomous task mode/ : /不支持自动任务模式/);
  await page.click('[data-help="bluetooth"]');
  const bluetooth = await page.innerText("#dialogContent");
  assert.match(bluetooth, /BLE 5\.2/);
  assert.match(bluetooth, /6\.3/);
  assert.doesNotMatch(bluetooth, /5\.3/);
  await page.click("#closeDialog");
  assert.equal(await page.locator("#cards .product").count(), 7);
  await widths();
  const english = lang === "en";
  const headings = await page.innerText("#tableResults thead");
  assert.doesNotMatch(headings, /GPIO|I²[CS]|USB|SPI|UART|控制器/);
  assert.match(headings, /蓝牙|Bluetooth/);
  assert.equal(await rows.locator(".part-detail").count(), publicParts.length);
  const peripheralIds = data.peripherals.filter(x=>x.filter).map(x=>x.key.toLowerCase()+"Min");
  const inputs = await page.locator(".filters input[type=number]").evaluateAll(els=>els.map(el=>el.id));
  assert.deepEqual(inputs.sort(),peripheralIds.sort());
  for (const key of ["usbRole","i2sMode","i2sTdm","btVersion","bluetooth"])
    assert.equal(await page.locator("#"+key).count(),Number(enabled(key)),key);
  await page.click('[data-help="buses"]');
  assert.match(await page.innerText("#dialogContent"), /CAN FD/);
  assert.doesNotMatch(await page.innerText("#dialogContent"),editionStatus);
  if (english) assert.doesNotMatch(await page.innerText("#dialogContent"), /[\u4e00-\u9fff]/);
  await page.click("#closeDialog");
  for (const [key, n, family, fs, hs] of [["usbhsMin",size(p=>p.usb==="HS"),"58","0","1"],["usbfsMin",publicParts.length,"52","1","0"]]) {
    await page.fill("#" + key, "1");
    assert.equal(await rows.count(),n);
    assert.equal(await count("58"),size(p=>p.id==="58"));
    await page.locator('#tableResults tr[data-series="'+family+'"] .part-detail').first().click();
    const details = page.locator("#dialogContent");
    assert.equal(await details.locator("[data-count]").count(),data.peripherals.filter(x=>x.detail).length);
    assert.equal(await details.locator("[data-count=USBFS] dd").innerText(), fs);
    assert.equal(await details.locator("[data-count=USBHS] dd").innerText(), hs);
    assert.equal(await details.locator("[data-count=USB] dd").innerText(), "1");
    assert.match(await details.innerText(),/SWD/);
    assert.doesNotMatch(await details.textContent(),editionStatus);
    assert.match(await details.innerText(),english ? /TDM unsupported/ : /不支持 TDM/);
    assert.match(await details.innerText(),english ? /no autonomous task mode/ : /不支持自动任务模式/);
    assert.doesNotMatch(await details.textContent(), /待确认|较早|旧版|5\.3|Wiki 补充|TBC/i);
    await details.locator("details").last().locator("summary").click();
    const cell = details.locator("details").last().locator("tr").filter({
      has: page.locator("td:first-child", {hasText:/^DCMI$/}),
    });
    assert.equal((await cell.locator("td").last().innerText()).trim(), "0");
    if (english) assert.doesNotMatch(await details.innerText(), /[\u4e00-\u9fff]/);
    await page.click("#closeDialog");
    await page.click("#reset");
  }
  await page.selectOption("#series","58");
  await page.fill("#usbfsMin","1");
  assert.equal(await rows.count(),size(p=>p.id==="58"));
  await page.fill("#usbhsMin","1");
  assert.equal(await rows.count(),0);
  await page.fill("#usbhsMin","0");
  await page.fill("#usbfsMin","2");
  assert.equal(await rows.count(),0);
  await page.click("#reset");
  await page.fill("#search","USB 2.0 FS");
  assert.equal(await count("58"),size(p=>p.id==="58"));
  await page.click("#reset");
  // The published selector can hide the USB role filter. Use the same device-only
  // family to exercise the SPI/I²S combination under that configuration.
  if (enabled("usbRole")) await page.selectOption("#usbRole","device");
  else await page.selectOption("#series","55");
  assert.equal(await rows.count(),4);
  await page.fill("#spiMin","4");
  assert.equal(await rows.count(),3);
  await page.fill("#i2sMin","2");
  assert.equal(await rows.count(),1);
  await rows.first().locator(".part-detail").click();
  assert.equal(await page.innerText("#dialogContent h2"), "SF32LB557VD3A6");
  assert.equal(await page.innerText("#dialogContent [data-count=GPIO] dd"), "113");
  assert.match(await page.innerText("#dialogContent .interface-facts"),english ? /TDM unsupported/ : /不支持 TDM/);
  assert.match(await page.innerText("#dialogContent"),/仅设备 Device|Device only/);
  await page.click("#closeDialog");
  await page.click("#reset");
  await page.click("#morePeripherals");
  const channels = data.peripherals.some(p => p.key === "ADCCH" && p.filter);
  assert.equal(await page.isVisible("#adcchMin"), channels);
  if (channels) {
    await page.fill("#adcchMin","12");
    assert.equal(await rows.count(),8);
  }
  await page.click("#reset");
  await page.fill("#search", pair[0]);
  assert.equal(await rows.count(), 1);
  if (lang === "en") assert.match(await page.innerText("#resultSummary"), /1 matching part · 1 active filter ·/);
  await page.click("#cardView");
  const source = await page.innerText("#cards .product-alert");
  assert.match(source, /SF32LB57x/);
  assert.match(source, english ? /datasheet and user manual/ : /系列芯片规格书和用户手册/);
  assert.doesNotMatch(source, editionStatus);
  await page.click("#cards .part-list summary");
  await page.click("#cards .part-detail");
  assert.equal(await page.innerText("#dialogContent h2"), pair[0]);
  await page.click("#closeDialog");
  await page.click("#tableView");
  await page.click("#reset");
  for (const [id, n] of [["57", 4], ["57X", 4], ["58", size(p=>p.id==="58")]]) {
    await page.selectOption("#series", id);
    assert.equal(await rows.count(), n);
    assert.equal(await count(id), n);
  }
  await page.click("#reset");
  const version = enabled("btVersion");
  const radio = version ? "#btVersion" : "#bluetooth";
  const choice = version ? "6.3" : "dual";
  await page.selectOption(radio, version ? "5.2" : "le");
  assert.equal(await count("55"), 4);
  assert.equal(await rows.count(), await count("55"));
  await page.selectOption(radio, choice);
  assert.equal(await count("55"), 0);
  assert.equal(await rows.count(), size(p=>version ? p.btVersion==="6.3" : p.btMode==="dual"));
  if (!await page.isVisible("#i2cMin")) await page.click("#peripheralSection summary");
  for (const [input, minimum] of [["#i2cMin", 4], ["#i2sMin", 2]]) {
    await page.fill(input, String(minimum + 1));
    assert.equal((await count("57")) + (await count("57X")), 0);
    await page.fill(input, String(minimum));
    assert.equal(await count("57"), 4);
    assert.equal(await count("57X"), 4);
  }
  const results = await csv("#export");
  for (const part of pair) assert(results.includes(part), part);
  assert(!results.includes("SF32LB551U4O5"));
  assert(results.includes(english ? "/en/docs/product-index.html#sf32lb57x" : "/docs/product-index.html#sf32lb57x"));
  assert.match(results, /I[²2]C/);
  assert.match(results, /I[²2]S/);
  const usbLabels = data.peripherals.filter(p=>["USBFS","USBHS"].includes(p.key))
    .map(p=>english && p.en || p.label);
  for (const label of [...usbLabels,"UART","SPI","GPIO","CAN","PDM","SWD"]) assert(results.includes(label));
  for (const part of pair) await select(part).check();
  await page.click("#compareNow");
  await page.selectOption("#category", "蓝牙与接口");
  const radios = await page.innerText("#compareTable");
  for (const value of ["6.3", "I²C", "I²S", "TDM", "AT", "BR/EDR", "3.4 Mbit/s",...usbLabels,"Host","SPI","SDMMC","SWD"])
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
  assert.doesNotMatch(await page.innerText("#compareTable"), editionStatus);
  await page.evaluate(() => window.addEventListener("beforeprint", () => document.body.dataset.printed = "yes"));
  await page.click("#print");
  assert.equal(await page.getAttribute("body", "data-printed"), "yes");
  assert.deepEqual(await page.locator("#printReport thead strong").allTextContents(), pair);
  assert.match(await page.textContent("#printReport thead"), /SF32LB57x.*SF32LB57X/);
  if (lang === "en") assert.doesNotMatch(await page.textContent("#printReport"), /[\u4e00-\u9fff]/);
  assert.doesNotMatch(await page.textContent("#printReport"), editionStatus);
  await page.click("#share");
  const share = await page.inputValue("#shareValue");
  assert.match(share, /(?:^|#)s=/);
  await page.click("#closeDialog");
  await page.click("#clearCompare");
  await page.click("#reset");
  await page.click("#sources");
  const references = await page.innerText("#dialogContent");
  const links = page.locator("#dialogContent .resource-link");
  assert.equal(await links.count(), 7);
  for (const p of require("./catalog.json").products) {
    const target = "https://wiki.sifli.com/" + (english ? "en/" : "") + "docs/product-index.html#" + p.docSection[lang];
    const link = page.locator('#dialogContent a[href="' + target + '"]');
    assert((await link.innerText()).includes(p.name));
  }
  assert.doesNotMatch(references, editionStatus);
  if (english) assert.doesNotMatch(references, /[\u4e00-\u9fff]/);
  await page.fill("#importValue", share);
  await page.click("#importState");
  assert.equal(await page.inputValue(radio), choice);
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
  console.log("PASS", lang, parts.length, "public parts, filters, comparison, CSV, print preview, sharing, 5 widths");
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
