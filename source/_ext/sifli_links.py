"""Language-specific document names and stable links for existing Wiki bookmarks."""
from docutils import nodes
from sphinx.transforms.post_transforms import SphinxPostTransform

# Keys are the old or mechanically generated location in the requested language.
# Use the current document name for the menu and hreflang, and keep the old URL alive.
ALIASES = {
    "zh_CN": {
        "application/E-paper": "application/E墨水屏",
        "appnote/pm/SF32LB52-DevKit-Core-3p3开发板测试指南": "appnote/pm/思澈52平台拉距测试",
    },
    "en": {"application/E墨水屏": "application/E-paper"},
}


def localized_links(app, pagename, templatename, context, doctree):
    original = context.get("i18n_link")
    if not original or not any(pagename in mapping for mapping in ALIASES.values()):
        return

    def link(pattern):
        target = "en" if pattern.startswith("/en/") else "zh_CN"
        actual = ALIASES[target].get(pagename)
        return pattern.replace("%s", actual) if actual else original(pattern)

    context["i18n_link"] = link


def redirects(app):
    for alias, target in ALIASES.get(app.config.language, {}).items():
        if alias not in app.env.found_docs and target in app.env.found_docs:
            yield alias, {"target": app.builder.get_relative_uri(alias, target)}, "moved.html"


class TableAnchor(SphinxPostTransform):
    """Shibuya 500 copies the table's IDs to a scroll wrapper. Keep the original IDs."""
    formats = ("html",)
    default_priority = 501

    def run(self, **kwargs):
        for table in self.document.findall(nodes.table):
            wrapper = table.parent
            if isinstance(wrapper, nodes.container) and "table-wrapper" in wrapper["classes"]:
                wrapper["ids"] = [key for key in wrapper["ids"] if key not in table["ids"]]


def setup(app):
    app.connect("html-page-context", localized_links, priority=800)
    app.connect("html-collect-pages", redirects)
    app.add_post_transform(TableAnchor)
    return {"version": "1.0", "parallel_read_safe": True, "parallel_write_safe": True}
