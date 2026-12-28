# Configuration file for the Sphinx documentation builder.

import shutil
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
language = 'zh_CN'
# 墨水屏波形转换工具页面暂不放出来（2026-12-05）；恢复展示时删除此项并把 toctree 条目加回 tools/index.md
exclude_patterns = ['tools/墨水屏波形转换工具.md']

html_theme = 'shibuya'
html_title = 'SiFli Wiki'
numfig = True
html_copy_source = False
html_show_sourcelink = False
html_static_path = ['../_static']
html_extra_path = ['../_extra']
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
            思澈 EPD Platform 全面开放：从硬件到应用，全部开源:
            <a href='https://epd.sifli.com/'> EPD Platform文档</a>.
        </div>
    """,
    "github_url": "https://github.com/OpenSiFli",
    "nav_links": [

        {"title": "入门指南", "url": "docs/index"},
        {"title": "API文档", "url": "https://docs.sifli.com/projects/sdk/latest/sf32lb52x/index.html", "external": True},
        {"title": "Solution文档", "url": "https://docs.sifli.com/projects/solution/0.introduction/index.html", "external": True},
        {"title": "EPD Platform文档", "url": "https://epd.sifli.com/", "external": True},
        {"title": "关于我们", "url": "about/index"},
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

html_baseurl = 'https://wiki.sifli.com/'
sitemap_url_scheme = "{link}"
sitemap_filename = 'sitemap-zh.xml'
sitemap_locales = []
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
    "source_docs_path": '/source/zh_CN/',
}


def copy_web_flasher(app, exception):
    # Web Flasher 的脚本、样式和 WASM 固定使用 /tools/sftool/，本地和线上共用这个入口。
    if exception is None and app.builder.name == "html":
        source = Path(app.srcdir).parent / "_static" / "sftool"
        shutil.copytree(source, Path(app.outdir) / "tools" / "sftool", dirs_exist_ok=True)


def setup(app):
    app.tags.add("html_en" if app.config.language == "en" else "html_zh")
    app.connect("build-finished", copy_web_flasher)
