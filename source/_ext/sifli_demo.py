"""Keep a Demo page and all of its relative ES module imports on one revision."""

from base64 import b64encode
from hashlib import sha256
from pathlib import Path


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


def setup(app):
    app.connect("config-inited", prepare_demo)
    app.connect("html-page-context", embed_video_subtitles)
    return {"parallel_read_safe": True, "parallel_write_safe": True}
