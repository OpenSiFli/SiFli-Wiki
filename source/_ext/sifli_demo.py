"""Keep a Demo page and all of its relative ES module imports on one revision."""

from base64 import b64encode
from hashlib import sha256
from pathlib import Path
from html import escape
import json
from urllib.parse import urlsplit

from docutils import nodes
from sphinx import addnodes


def prepare_demo(app, config):
    static = Path(app.srcdir).parent / "_static"
    # Include the lazy-loaded flasher module. Its WASM already has a hashed URL.
    files = [p for p in (static / "demo").rglob("*") if p.is_file()]
    files.extend((static / "sftool" / "assets").glob("*.js"))
    revision = sha256()
    assets = {}
    for path in sorted(files):
        name = path.relative_to(static).as_posix()
        data = path.read_bytes()
        revision.update(name.encode() + b"\0" + sha256(data).digest())
        assets[name] = data

    # A query string on catalog.js alone is lost on relative imports and workers.
    # Write the snapshot before Sphinx publishes HTML referencing this directory.
    directory = "_static/v-" + revision.hexdigest()[:16]
    for name, data in assets.items():
        target = Path(app.outdir) / directory / name
        if not target.exists() or target.read_bytes() != data:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
    config.html_context["demo_static"] = directory + "/demo/"
    settings = json.loads(assets["demo/settings.json"])
    app.hidden_demo_guides = {"demo/" + key for key, row in settings.items() if row.get("visible") is False}
    if "demo/core-power" in app.hidden_demo_guides:
        app.hidden_demo_guides.add("demo/core-power-52")


def filter_demo_guides(app, doctree):
    """Keep the no-JavaScript catalogue and navigation in sync with the picker."""
    docname = app.env.docname
    if not docname.startswith("demo/"):
        return
    directory = Path(app.srcdir).parent / "_static" / "demo"
    for name in ("settings.json", "entries.json", "firmware.json"):
        app.env.note_dependency(directory / name)

    hidden = app.hidden_demo_guides
    if docname in hidden:
        # Existing guide URLs remain usable, but are no longer listed.
        app.env.metadata[docname].update({"orphan": True, "no-search": True})
    if docname == "demo/index" and hidden:
        for tree in doctree.findall(addnodes.toctree):
            tree["entries"] = [row for row in tree["entries"] if row[1] not in hidden]
            tree["includefiles"] = [name for name in tree["includefiles"] if name not in hidden]
            if not tree["entries"]:
                message = "暂无可用的 Demo。" if app.config.language.startswith("zh") else "No demos are currently available."
                tree.replace_self(nodes.paragraph("", message))


def embed_video_subtitles(app, pagename, templatename, context, doctree):
    """Keep subtitles usable when the generated HTML is opened via file://."""
    if pagename not in ("demo/core-power", "demo/core-power-52"):
        return
    assets = Path(app.srcdir).parent / "_static" / "core-power"
    track = "standby.en.vtt" if pagename == "demo/core-power" else "52-N4-Standby.en.vtt"
    src = "../_static/core-power/" + track
    if src in context["body"]:
        subtitles = b64encode((assets / track).read_bytes()).decode("ascii")
        context["body"] = context["body"].replace(src, "data:text/vtt;base64," + subtitles)


def demo_resources(app, pagename, templatename, context, doctree):
    """Resolve the same pinned assets for both languages, including offline previews."""
    marker = '<div data-demo-resources></div>'
    if not pagename.startswith("demo/") or marker not in context.get("body", ""):
        return
    directory = Path(app.srcdir).parent / "_static" / "demo"
    key = pagename.split("/")[-1]
    entry = json.loads((directory / "entries.json").read_text(encoding="utf-8"))[key]
    firmware = json.loads((directory / "firmware.json").read_text(encoding="utf-8"))[key]
    lang = "zh" if Path(app.srcdir).name == "zh_CN" else "en"
    waiting = "待上传" if lang == "zh" else "Upload pending"
    heading = "资源下载" if lang == "zh" else "Downloads"
    items = []
    for row in entry["files"]:
        item = row
        if row["kind"] == "firmware":
            # A guide describes the original import. Newer packages belong in the picker.
            item = next((release["files"][entry["board"]["id"]] for release in firmware[row["id"]]
                         if release["version"] == entry["version"] and entry["board"]["id"] in release["files"]), {})
        name, label = escape(row["name"]), escape(row["title"][lang])
        url = item.get("url", "")
        if urlsplit(url).scheme == "https" and urlsplit(url).hostname:
            content = f'<a download href="{escape(url, quote=True)}">{name}</a>'
        else:
            content = f'<code>{name}</code> · {waiting}'
        items.append(f'<li>{label} · {content}</li>')
    block = f'<div class="demo-resources"><strong>{heading} · {escape(entry["version"])}</strong><ul>{"".join(items)}</ul></div>'
    if key == "audio-recorder":
        block += '<div data-audio-fs lang="' + lang + '"></div>'
    context["body"] = context["body"].replace(marker, block)


def setup(app):
    app.connect("html-page-context", demo_resources)
    app.connect("config-inited", prepare_demo)
    # Filter before Sphinx builds the navigation tree and previous/next links.
    app.connect("doctree-read", filter_demo_guides, priority=400)
    app.connect("html-page-context", embed_video_subtitles)
    return {"env_version": 1, "parallel_read_safe": True, "parallel_write_safe": True}
