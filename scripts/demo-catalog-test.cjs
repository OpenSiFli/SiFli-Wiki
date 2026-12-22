// Run against a local bilingual build with Playwright installed:
// node scripts/demo-catalog-test.cjs http://127.0.0.1:8000 [msedge]
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { functions, assignments, series } = require("../source/_static/demo/categories.json");
const firmware = require("../source/_static/demo/firmware.json");
const site = new URL(process.argv[2] || "http://127.0.0.1:8000");
const demos = Object.keys(firmware);
const boards = id => Object.values(firmware[id]).flat().flatMap(release => Object.keys(release.files));
const family = id => series.find(group => group.families.includes(id.split("-")[0].toUpperCase()))?.id || "_other";

async function check(browser, lang, width) {
    const page = await browser.newPage({viewport: {width, height: 900}});
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.stack || error.message));
    // Keep analytics, fonts and other external services out of the local test.
    await page.route("**/*", route => new URL(route.request().url()).origin === site.origin
        ? route.continue() : route.fulfill({json: {}}));
    const path = lang === "en" ? "/en/demo/index.html" : "/demo/index.html";
    const open = async (query = "") => {
        await page.goto(new URL(path + query, site).href);
        await page.waitForSelector("#demo-catalog.ready");
    };
    const click = (row, value) => page.click(`#demo-${row} button[value="${value}"]`);
    const visible = () => page.locator(".demo-cards button:visible").evaluateAll(items => items.map(b => b.dataset.demo));
    const selected = () => page.locator('.demo-cards [aria-pressed="true"]').getAttribute("data-demo");
    const board = () => page.inputValue("#demo-board");
    await open();
    assert.deepEqual(await visible(), demos);

    async function checkSeries(ids) {
        for (const group of [...series, {id: "_other"}]) {
            await click("series", group.id);
            const expected = ids.filter(id => boards(id).some(b => family(b) === group.id));
            assert.deepEqual(await visible(), expected);
            assert.equal(await page.isVisible(".demo-setup"), Boolean(expected.length));
            assert.equal(await page.isVisible("#demo-empty"), !expected.length);
            if (expected.length) {
                assert(expected.includes(await selected()));
                assert.equal(family(await board()), group.id);
            }
        }
        await click("series", "");
    }

    await checkSeries(demos);
    for (const group of functions) {
        await click("function", group.id);
        assert.equal(await page.textContent("#demo-function [aria-pressed=true]"), group.title[lang]);
        const keys = [group.id, ...group.children.map(c => c.id)];
        await checkSeries(demos.filter(id => keys.includes(assignments[id])));
        for (const child of group.children) {
            await click("subcategory", child.id);
            assert.equal(await page.textContent("#demo-subcategory [aria-pressed=true]"), child.title[lang]);
            await checkSeries(demos.filter(id => assignments[id] === child.id));
        }
        await page.click("#demo-clear");
        assert.deepEqual(await visible(), demos);
    }
    for (const id of new Set(demos.flatMap(boards))) {
        await page.selectOption("#demo-model", id);
        assert.deepEqual(await visible(), demos.filter(key => boards(key).includes(id)));
        assert.equal(await board(), id);
    }
    await page.click("#demo-clear");

    // A cross-series demo must keep the original guide, board and firmware associations.
    const n4 = "sf32lb52-core_n4", n1 = "sf32lb57-core_n1";
    await open(`?demo=core-power&board=${n4}&firmware=deepsleep`);
    await click("series", family(n4));
    await page.selectOption("#demo-model", n4);
    await page.reload();
    await page.waitForSelector("#demo-catalog.ready");
    assert.equal(await page.inputValue("#demo-model"), n4);
    for (const [id, guide] of [[n4, "#demo-guide52"], [n1, "#demo-guide"]]) {
        if (id !== n4) await page.selectOption("#demo-board", id);
        assert.equal(await selected(), "core-power");
        assert.equal(await page.inputValue("#demo-model"), id);
        assert.equal(await page.inputValue("#demo-variants :checked"), "deepsleep");
        assert.equal(new URL(await page.getAttribute(guide, "href"), page.url()).searchParams.get("board"), id);
        const file = firmware["core-power"].deepsleep.find(r => r.files[id]).files[id];
        assert.equal(await page.getAttribute("#demo-save", "href"), file.url);
        assert.equal(new URL(page.url()).searchParams.get("series"), family(id));
    }
    await page.route("**/categories.json", route => route.fulfill({status: 404}));
    await open("?demo=ble-range");
    assert.deepEqual(await visible(), demos);
    assert.equal(await selected(), "ble-range");
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`${lang} ${width}px: categories, series, models, guides and fallback passed`);
}

(async () => {
    const browser = await chromium.launch({channel: process.argv[3]});
    try {
        await check(browser, "zh", 1440);
        await check(browser, "en", 390);
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
