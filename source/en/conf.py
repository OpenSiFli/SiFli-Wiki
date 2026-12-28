# Configuration file for the Sphinx documentation builder.

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "_ext"))

project = 'SiFli-Wiki'
copyright = '2025, SiFli'
author = 'SiFli'
release = 'v1.0'

extensions = [
    "sphinx_design",
    "myst_parser",
    "sphinx_copybutton",
    "sphinx_sitemap",
    "sifli_seo",
    "sifli_links",
    "sifli_demo",
]

templates_path = ['../_templates']
language = 'en'
# Keep the old English draft out of search and navigation. sifli_links redirects its URL.
exclude_patterns = ["appnote/pm/SF32LB52-DevKit-Core-3p3开发板测试指南.md"]

html_theme = 'shibuya'
html_title = 'SiFli Wiki'
numfig = True
html_copy_source = False
html_show_sourcelink = False
html_static_path = ['../_static']
html_logo = '../_static/logo_white.png'
html_favicon = '../_static/logo_favicon.png'

html_css_files = [
    'custom.css',
    'lightbox.css',
]
html_js_files = [
    'js/baidu.js',
    'js/custom.js',
    'js/lightbox.js',
]
html_theme_options = {
    "accent_color": "blue",
    "og_image_url": "https://wiki.sifli.com/_static/og-image.png",
    "announcement": """
        <div style="text-align: center">
            SiFli EPD Platform is now fully open: from hardware to application, everything is open source.
            <a href='https://epd.sifli.com/en/'>EPD Platform Documentation</a>.
        </div>
    """,
    "github_url": "https://github.com/OpenSiFli",
    "nav_links": [

        {"title": "User Guide", "url": "docs/index"},
        {"title": "Examples", "url": "https://docs.sifli.com/projects/sdk/latest/en/sf32lb52x/example/hal/index.html", "external": True},
        {"title": "API Documentation", "url": "https://docs.sifli.com/projects/sdk/latest/en/sf32lb52x/api/index.html", "external": True},
        {"title": "EPD Platform Documentation", "url": "https://epd.sifli.com/en/", "external": True},
        {"title": "About Us", "url": "about/index"},
    ],
}

myst_enable_extensions = [
    "amsmath",
    "attrs_inline",
    "attrs_block",
    "colon_fence",
    "deflist",
    "dollarmath",
    "fieldlist",
    "html_admonition",
    "html_image",
    "replacements",
    "smartquotes",
    "strikethrough",
    "substitution",
    "tasklist",
]
myst_fence_as_directive = ["mermaid"]

html_baseurl = 'https://wiki.sifli.com/en/'
sitemap_url_scheme = "{link}"
sitemap_filename = '../sitemap-en.xml'
sitemap_locales = [None]
sitemap_excludes = [
    "genindex.html",
    "search.html",
    "appnote/pm/SF32LB52-DevKit-Core-3p3开发板测试指南.html",
]

html_context = {
    "languages": [
        ("English", "/en/%s.html", "en"),
        ("中文", "/%s.html", "zh-CN"),
    ],
    "source_type": "github",
    "source_user": "OpenSiFli",
    "source_repo": "SiFli-Wiki",
    "source_version": "main",
    "source_docs_path": '/source/en/',
}


def setup(app):
    app.tags.add("html_en" if app.config.language == "en" else "html_zh")
