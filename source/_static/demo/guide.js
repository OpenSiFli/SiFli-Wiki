// Restore the matching Demo even when the guide was opened directly from a search result.
const demo = location.pathname.split("/").pop().replace(/\.html$/, "");
const params = new URLSearchParams(location.search);
// Sphinx already resolved the release that owns this page, including archived guides.
const release = document.querySelector(".demo-resources[data-demo]")?.dataset;
params.set("demo", release?.demo || (demo === "core-power-52" ? "core-power" : demo));
if (release) {
    params.set("version", release.version);
    params.set("board", release.board);
}
if (demo === "core-power-52" || demo === "core-power") {
    params.set("board", demo === "core-power-52" ? "sf32lb52-core_n4" : "sf32lb57-core_n1");
}
for (const link of document.querySelectorAll('article a[href="index.html"], .sy-breadcrumbs a[href="index.html"], .nav-languages-choices a')) {
    link.search = params;
}

// Keep the reading and its unit together when the wider report tables stack on phones.
if (demo === "core-power" || demo === "core-power-52") {
    for (const table of document.querySelectorAll("article .table-wrapper table")) {
        const headers = Array.from(table.tHead?.rows[0]?.cells || [], cell => cell.textContent.trim());
        if (headers.length < 4) continue;
        for (const row of table.tBodies[0].rows) {
            Array.from(row.cells).forEach((cell, i) => {
                cell.dataset.measure = headers[i];
            });
        }
        table.classList.add("power-readings");
    }
}

// Cross-origin PDF and MP4 links can open a viewer instead of saving the file.
// Keep the ordinary URL for sharing, new tabs and browsers without CORS access.
if (demo === "core-power" || demo === "core-power-52") {
    for (const link of document.querySelectorAll('article a[download]')) {
        if (link.origin !== "https://downloads.sifli.com") continue;
        link.addEventListener("click", async event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            if (link.hasAttribute("aria-busy")) return;
            const label = link.textContent;
            link.setAttribute("aria-busy", "true");
            link.textContent = document.documentElement.lang.startsWith("zh") ? "正在下载…" : "Downloading…";
            try {
                const response = await fetch(link.href, {credentials: "omit"});
                if (!response.ok) throw new Error("HTTP " + response.status);
                const save = document.createElement("a");
                save.href = URL.createObjectURL(await response.blob());
                save.download = link.download;
                save.click();
                setTimeout(() => URL.revokeObjectURL(save.href), 60000);
            } catch {
                location.assign(link.href);
            } finally {
                link.textContent = label;
                link.removeAttribute("aria-busy");
            }
        });
    }
}

// Chapter links also open the MP4 at the selected time without JavaScript.
const video = document.getElementById("demo-video");
if (video) {
    for (const link of document.querySelectorAll("article a[data-seek]")) {
        link.addEventListener("click", event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || video.error) return;
            event.preventDefault();
            video.currentTime = Number(link.dataset.seek);
            video.play().catch(() => video.focus());
            video.scrollIntoView({block: "nearest"});
        });
    }
}
