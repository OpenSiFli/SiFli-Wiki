// Run against a local bilingual build with Playwright installed:
// node scripts/demo-catalog-test.cjs http://127.0.0.1:8000 [msedge]
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { functions, assignments, series } = require("../source/_static/demo/categories.json");
const firmware = require("../source/_static/demo/firmware.json");
const entries = require("../source/_static/demo/entries.json");
const site = new URL(process.argv[2] || "http://127.0.0.1:8000");
const demos = Object.keys(firmware);
const boards = id => Object.values(firmware[id]).flat().flatMap(release => Object.keys(release.files));
const family = id => series.find(group => group.families.includes(id.split("-")[0].toUpperCase()))?.id || "_other";

assert.equal(assignments.xiaozhi, "ai");
assert.equal(assignments["audio-recorder"], "audio");
const powerBoards = ["sf32lb52-core_n16r16", "sf32lb52-core_n4"];
assert.deepEqual(Object.keys(firmware.power), ["bt", "coremark"]);
assert.deepEqual([...new Set(boards("power"))], powerBoards);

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
    const visible = () => page.locator("#demo-picker option").evaluateAll(items => items.map(o => o.value));
    const selected = () => page.inputValue("#demo-picker");
    const board = () => page.inputValue("#demo-board");
    await open();
    assert.deepEqual(await visible(), demos);
    const picker = page.locator("#demo-picker");
    const setup = await page.locator(".demo-setup").boundingBox();
    const choice = await picker.boundingBox();
    assert(choice.y + choice.height <= setup.y);
    assert.equal(setup.width, (await page.locator("#demo-catalog").boundingBox()).width);
    const summaries = new Set();
    for (const id of demos) {
        await picker.selectOption(id);
        assert.equal(await selected(), id);
        assert.equal(new URL(page.url()).searchParams.get("demo"), id);
        assert(await page.isVisible("#demo-summary"));
        const summary = (await page.textContent("#demo-summary")).trim();
        assert(summary && !summaries.has(summary));
        summaries.add(summary);
    }
    await open("?demo=power&firmware=coremark&board=sf32lb52-core_n4");
    assert.equal(await board(), powerBoards[1]);
    assert.equal(await page.inputValue("#demo-variants :checked"), "coremark");
    const hashes = new Set();
    for (const id of powerBoards) {
        await page.selectOption("#demo-board", id);
        assert.equal(await page.inputValue("#demo-variants :checked"), "coremark");
        for (const variant of ["bt", "coremark"]) {
            await page.check(`#demo-variants input[value="${variant}"]`);
            const release = firmware.power[variant].find(r => r.files[id]?.url);
            const file = release.files[id];
            assert.match(file.sha256, /^[0-9a-f]{64}$/);
            hashes.add(file.sha256);
            assert.equal(await page.inputValue("#demo-version"), release.version);
            assert.equal(await page.getAttribute("#demo-save", "href"),
                `https://downloads.sifli.com/sifli_demo_test/52coreMark-BLE-BT/lowpower_${variant}_${id.split("-")[1]}.7z`);
            assert(await page.isVisible("#demo-flash"));
            const guide = new URL(await page.getAttribute("#demo-guide", "href"), page.url());
            assert.equal(guide.searchParams.get("board"), id);
            assert.equal(guide.searchParams.get("firmware"), variant);
            assert((await page.getAttribute("#demo-source", "href")).endsWith("/example/pm/" + variant));
        }
    }
    assert.equal(hashes.size, 4);
    await picker.selectOption("ble-range");
    assert.equal(await board(), powerBoards[1]);
    assert.equal(await page.inputValue("#demo-version"), "v5.2");
    assert.equal(decodeURI(await page.getAttribute("#demo-save", "href")),
        "https://downloads.sifli.com/sifli_demo_test/52拉距测试/400m_sf32lb52-core_n4_v5.2.zip");
    await open("?demo=xiaozhi&category=audio");
    assert.equal(await selected(), "xiaozhi");
    assert.equal(new URL(page.url()).searchParams.get("category"), "ai");
    await click("function", "audio");
    assert(!(await visible()).includes("xiaozhi"));
    assert((await visible()).includes("audio-recorder"));
    await page.click("#demo-clear");
    await page.fill("#demo-search", "cOrEmArK");
    assert.deepEqual(await visible(), ["power"]);
    await page.reload();
    await page.waitForSelector("#demo-catalog.ready");
    assert.equal(await page.inputValue("#demo-search"), "cOrEmArK");
    await click("function", "performance");
    await page.selectOption("#demo-sdk", "v2.5.1");
    await page.click("#demo-guide");
    await page.waitForSelector("#processor-test", {state: "attached"});
    await page.locator('article a[href*="index.html?demo=power"]').first().click();
    await page.waitForSelector("#demo-catalog.ready");
    assert.equal(await page.inputValue("#demo-search"), "cOrEmArK");
    assert.equal(await page.inputValue("#demo-sdk"), "v2.5.1");
    assert.equal(new URL(page.url()).searchParams.get("category"), "performance");
    await page.fill("#demo-search", "no-such-demo");
    assert(await page.isVisible("#demo-empty"));
    assert(!await page.isVisible(".demo-setup"));
    assert(!new URL(page.url()).searchParams.has("demo"));
    await page.click("#demo-clear");
    assert.equal(await page.inputValue("#demo-search"), "");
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
    await page.unroute("**/categories.json");

    // Simulate a growing catalogue without writing mock releases into the Wiki.
    const extra = Array.from({length: 120}, (_, i) => "sample-" + i);
    const moreEntries = {...entries}, moreFirmware = {...firmware};
    for (const id of extra) {
        moreEntries[id] = {...entries["audio-recorder"], id, title: {zh: id, en: id}};
        moreFirmware[id] = firmware["audio-recorder"];
    }
    await page.route("**/entries.json", route => route.fulfill({json: moreEntries}));
    await page.route("**/firmware.json", route => route.fulfill({json: moreFirmware}));
    await open("?demo=sample-119");
    assert.equal((await visible()).length, demos.length + extra.length);
    assert.equal(await selected(), "sample-119");
    assert(await page.locator("#demo-catalog").evaluate(el => el.scrollWidth <= el.clientWidth));
    await picker.press("Home");
    assert.equal(await selected(), "power");
    await picker.press("End");
    assert.equal(await selected(), "sample-119");
    await page.fill("#demo-search", "sample-108");
    assert.deepEqual(await visible(), ["sample-108"]);
    assert.equal(await selected(), "sample-108");
    await page.click("#demo-clear");
    assert.equal(await selected(), "sample-108");
    assert.equal((await visible()).length, demos.length + extra.length);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`${lang} ${width}px: filters, summaries, firmware, guides, fallback and 120 extra demos passed`);
}

(async () => {
    const browser = await chromium.launch({channel: process.argv[3]});
    try {
        await check(browser, "zh", 1440);
        await check(browser, "en", 390);
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
