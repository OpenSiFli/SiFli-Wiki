"""Local link catalogue and narrowly scoped edits for the Wiki sources."""

import ast
import difflib
import fnmatch
import hashlib
import json
import os
import posixpath
import re
import secrets
import tempfile
from datetime import datetime
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit


FIRMWARE = "_static/demo/firmware.json"
LANGUAGES = ("zh_CN", "en")
BACKUP_ID = re.compile(r"\d{8}-\d{6}-[a-f0-9]{8}")
COMMENT = re.compile(r"<!--.*?(?:-->|\Z)|<(script|style|pre|code)\b[^>]*>.*?</\1\s*>", re.I | re.S)
FENCE = re.compile(r"^\s*(\x60{3,}|~{3,})(.*)$")
CODE = re.compile(r"(\x60+)[^\x60]*?\1")
RST_CODE = re.compile(r"^\s*\.\. (?:code|code-block|literalinclude|sourcecode|parsed-literal)::")
MARKDOWN = re.compile(
    r"(?<!!)\[(?P<label>[^\]\n]*)\]\(\s*<?(?P<url>[^\s()<>]+)>?(?=\s*(?:\)|[\"']))"
)
REFERENCE = re.compile(r"^\s*\[(?P<label>[^]]+)\]:\s*<?(?P<url>[^\s<>]+)>?")
RST_LINK = re.compile(r"(?:\x60|^ +)(?P<label>[^<>\x60]*?)\s*<(?P<url>[^\s<>]+)>(?:\x60_+|\s*$)")
RST_TARGET = re.compile(r"^\s*(?P<label>:link:|\.\. _[^:]+:)\s*(?P<url>[^\s<>]+)")
HTML_LINK = re.compile(r"""<a\b[^>]*?\shref\s*=\s*(["'])(?P<url>[^"']+)\1""", re.I)
REDIRECT = re.compile(r"""<meta\b[^>]*?\burl\s*=\s*(?P<url>[^\s"'>]+)""", re.I)
ANGLE = re.compile(r"<(?P<url>https?://[^\s<>]+)>")
PLAIN = re.compile(r"^\s*(?:URL\s*[:：]\s*)?(?P<url>https?://[^\s<>]+)\s*$", re.I)


def digest(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def ensure(ok, message):
    if not ok:
        raise ValueError(message)


def checked_url(value, *, https_only=False):
    ensure(isinstance(value, str) and 0 < len(value) <= 2048, "请填写有效的链接。")
    ensure(not re.search(r"""[\s\x00-\x1f\x7f<>"\x60\\(){}|]""", value),
           "链接含空格或特殊符号，请先对这些字符进行 URL 编码。")
    ensure(not re.search(r"%(?![a-fA-F0-9]{2})", value), "链接中的百分号应使用 %25，或填写完整的编码字符。")
    ensure(not re.search(r"[\x00-\x1f\x7f\\]", unquote(value)), "链接不能含控制字符或反斜杠。")
    try:
        parsed = urlsplit(value)
        port = parsed.port
    except ValueError as exc:
        raise ValueError("网址的主机名或端口无效。") from exc
    if https_only:
        ensure(parsed.scheme == "https", "固件、源码和手动烧录指南须使用完整的 HTTPS 地址。")
    if parsed.scheme:
        ensure(parsed.scheme in ("http", "https") and parsed.hostname and
               parsed.username is None and port != 0 and not parsed.netloc.endswith(":") and
               all(re.fullmatch(r"[\w](?:[\w-]*[\w])?", label)
                   for label in parsed.hostname.rstrip(".").split(".")), "请输入完整的 HTTP 或 HTTPS 地址。")
    else:
        ensure(not value.startswith("//") and not parsed.netloc and
               ":" not in unquote(parsed.path) and not unquote(parsed.path).startswith("//") and
               not re.match(r"^[a-zA-Z][a-zA-Z\d+.-]*&(?:colon|#0*58|#x0*3a);", value, re.I),
               "站内地址应使用文档相对路径或站内根路径。")
    return value


def classify(url):
    target = urlsplit(url)
    path = unquote(target.path).lower()
    if path.endswith((".zip", ".7z", ".tar.gz", ".rar", ".exe", ".bin", ".hex", ".apk", ".epro2")):
        return "下载"
    if target.hostname == "downloads.sifli.com" and path.rstrip("/").endswith("/user manual"):
        return "文档"
    if not target.scheme or target.hostname in ("docs.sifli.com", "wiki.sifli.com") or \
            path.endswith((".md", ".rst", ".pdf", ".docx", ".xlsx", ".pptx", ".doc", ".xls")):
        return "文档"
    return "网页"


def positions(text, rst):
    """Yield only destination spans. Leave examples, images and comments untouched."""
    masked = COMMENT.sub(lambda m: re.sub(r"[^\r\n]", " ", m.group()), text)
    if masked.startswith("\ufeff"):
        masked = " " + masked[1:]
    code_indent = None
    fences = []
    offset = 0
    for number, line in enumerate(masked.splitlines(keepends=True), 1):
        begin = offset
        offset += len(line)
        if rst:
            if code_indent is not None:
                if not line.strip() or len(line) - len(line.lstrip()) > code_indent:
                    continue
                code_indent = None
            if RST_CODE.match(line):
                code_indent = len(line) - len(line.lstrip())
                continue
            patterns = (RST_LINK, RST_TARGET, HTML_LINK, ANGLE, PLAIN)
        else:
            header = FENCE.match(line)
            if header and fences and header[1].startswith(fences[-1][0]) and not header[2].strip():
                fences.pop()
                continue
            if fences and fences[-1][1]:
                continue
            if header:
                directive = re.match(r"\s*\{(?!code|literalinclude|sourcecode)", header[2])
                fences.append((header[1], not directive))
                continue
            line = CODE.sub(lambda m: " " * len(m.group()), line)
            patterns = (MARKDOWN, REFERENCE, HTML_LINK, REDIRECT, ANGLE, PLAIN)
            if fences and line.lstrip().startswith(":link:"):
                patterns += (RST_TARGET,)
        taken = []
        for pattern in patterns:
            for match in pattern.finditer(line):
                start, end = match.span("url")
                if any(start < b and end > a for a, b, _, _ in taken):
                    continue
                url = text[begin + start:begin + end]
                if not url or url.startswith(("mailto:", "tel:", "data:")):
                    continue
                label = match.groupdict().get("label", "").strip()
                if pattern is HTML_LINK:
                    caption = re.match(r"[^>]*>(.*?)</a>", line[match.end():], re.I)
                    if caption:
                        label = re.sub("<[^>]+>", "", caption[1]).strip()
                taken.append((start, end, url, label))
        # Number occurrences in source order even when a line mixes HTML and Markdown.
        for start, end, url, label in sorted(taken):
            yield begin + start, begin + end, number, url, label


def read(path):
    return path.read_bytes().decode("utf-8")


def atomic_write(path, text):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as handle:
        temp = Path(handle.name)
        try:
            handle.write(text.encode("utf-8"))
            handle.close()
            os.replace(temp, path)
        finally:
            handle.close()
            temp.unlink(missing_ok=True)


def edit_release(data, operation, alerts):
    demo, kind = operation["demo"], operation["kind"]
    versions = data[demo][kind]
    allowed = {board for record in versions for board in record["files"]}
    tag = operation["version"]
    ensure(re.fullmatch(r"[\w][\w.+-]{0,62}", tag), "版本号仅支持字母、数字、点、加号、连字符和下划线。")
    release = next((r for r in versions if r["version"] == tag), None)
    if operation["create"]:
        ensure(release is None, "该版本已存在。请在固件列表里编辑已有版本。")
        release = {"version": tag, "files": {}}
        versions.insert(0 if operation.get("first") else len(versions), release)
    else:
        ensure(release is not None, "版本不存在，请刷新列表后重新选择。")
    files = operation["files"]
    ensure(isinstance(files, dict) and files and set(files) <= allowed, "请选择该固件对应的开发板。")
    ensure(set(release["files"]) <= set(files), "请保留当前版本已支持的开发板。")
    for option in ("source", "manual"):
        value = operation.get(option, "")
        if value:
            release[option] = checked_url(value, https_only=True)
        elif release.get(option):
            release.pop(option)
    for board, fields in files.items():
        file = release["files"].setdefault(board, {})
        url, sha = fields["url"], fields["sha256"].lower()
        ensure(url or release.get("source"), f"{board} 需要固件下载地址或可供编译的源码地址。")
        ensure(not sha or (url and re.fullmatch(r"[a-f0-9]{64}", sha)), "SHA-256 应为 64 位十六进制字符。")
        if not url:
            if file.pop("url", None):
                alerts.append(f"{board} 将移除预编译包及其校验值，仅保留源码。")
            file.pop("sha256", None)
            continue
        if file.get("url") != url and not sha:
            alerts.append(f"{board} 未提供新包的 SHA-256，保存后此包将没有校验值。")
        if sha:
            file["sha256"] = sha
        else:
            if file.get("sha256") and file.get("url") == url:
                alerts.append(f"{board} 将清除原有的 SHA-256。")
            file.pop("sha256", None)
        file["url"] = checked_url(url, https_only=True)



TOOLS = "_static/data/tool-versions.json"
ZH_TOOLS, EN_TOOLS = "zh_CN/tools/index.md", "en/tools/index.md"
MIRRORS = ("_extra/data/downloads.json", "_extra/data/products.json", "_extra/data/boards.json",
           "_extra/llms-products.txt", "_extra/llms-boards.txt", "_extra/llms-hardware.txt",
           "_extra/llms-tools.txt", "_extra/llms-faq.txt", "_extra/llms.txt")
EXTRA_URL = re.compile(r'https?://[^\s"<>\\]+')
MANUAL = re.compile(r"(?P<id>(?:DS|UM|PB)\d{4})-.*?V(?P<rev>\d+(?:[p.]\d+)+)(?:-EN)?\.pdf$", re.I)


def canonical_external(url):
    # The path can be case-sensitive. Do not decode reserved characters or fold whitespace.
    split = urlsplit(url)
    path = quote(split.path or "/", safe="/:@!$&'()*+,;=-._~%")
    path = re.sub(r"%[a-fA-F0-9]{2}", lambda m: m[0].upper(), path)
    tail = url[len(re.split(r"[?#]", url, maxsplit=1)[0]):]
    return split.scheme.lower() + "://" + split.netloc.lower() + path + tail


def local_path(page, path):
    folder = posixpath.dirname(page.split("/", 1)[1])
    return posixpath.normpath(posixpath.join("/", folder, path)).lstrip("/")


def page_url(page):
    lang, path = page.split("/", 1)
    return ("/en/" if lang == "en" else "/") + quote(posixpath.splitext(path)[0]) + ".html"


def target_key(page, raw, docs):
    """Group links by destination, never by label or basename."""
    if re.match(r"^https?://", raw, re.I):
        return canonical_external(raw)
    parsed = urlsplit(raw)
    lang = page.split("/", 1)[0]
    path = local_path(page, parsed.path) if parsed.path else page.split("/", 1)[1]
    suffix = raw[len(parsed.path):]
    stem = re.sub(r"\.(md|rst|html)$", "", path)
    if (lang, unquote(stem)) in docs and "%2f" not in stem.lower():
        return "doc:" + lang + "/" + quote(stem, safe="/%") + suffix
    return "local:" + lang + "/" + quote(path, safe="/%") + suffix


def excluded_documents(source):
    """Read simple literal Sphinx exclusions without running project configuration."""
    rules = {}
    for lang in LANGUAGES:
        config = source / lang / "conf.py"
        if not config.is_file() or config.resolve() != config:
            continue
        try:
            for entry in ast.parse(config.read_text("utf-8-sig")).body:
                if isinstance(entry, ast.Assign) and any(isinstance(x, ast.Name) and x.id == "exclude_patterns"
                                                         for x in entry.targets):
                    values = ast.literal_eval(entry.value)
                    if isinstance(values, (list, tuple)):
                        rules[lang] = [p for p in values if isinstance(p, str)]
        except (SyntaxError, ValueError, OSError):
            continue
    return rules


def page_context(text, rst, name):
    """Collect human-readable page titles, nearest headings and card captions."""
    lines = text.lstrip("\ufeff").splitlines()
    title, current, card = "", "", ""
    sections = {}
    for i, line in enumerate(lines):
        heading = ""
        if rst:
            if i + 1 < len(lines) and re.fullmatch(r"([=\-~^+#*])\1{2,}\s*", lines[i+1]) and line.strip():
                heading = line.strip()
            match = re.match(r"^\s*\.\. grid-item-card::\s*(.+)", line)
        else:
            header = re.match(r"^#{1,6}\s+(.+)", line)
            if header:
                heading = header[1].strip()
            match = re.match(r"^\s*[\x60:]{3,}\{grid-item-card\}\s*(.*)", line)
        if heading:
            title = title or heading
            current, card = heading, ""
        if match:
            card = re.sub(r":octicon:\x60[^\x60]+\x60", "", match[1]).strip()
        sections[i+1] = (current if current != title else "", card, line)
    return title or Path(name).stem, sections


def link_item(page, url, label, docs, **kw):
    key = target_key(page, url, docs)
    return {"page": page, "url": url, "label": label, "labels": [label] if label else [],
            "lines": [], "section": "", "category": classify(url), "key": key,
            "id": digest(json.dumps([page, url, kw.get("field")], ensure_ascii=False))[:24], **kw}


def document_refs(page, text, docs):
    rst = page.endswith(".rst")
    title, sections = page_context(text, rst, page)
    found = {}
    for start, end, line, url, label in positions(text, rst):
        section, card, _ = sections[line]
        if label == ":link:":
            label = card or section
        if url not in found:
            found[url] = link_item(page, url, label, docs, title=title, section=section,
                                   preview=page_url(page), kind="page", parts=[])
        item = found[url]
        if label and label not in item["labels"]:
            item["labels"].append(label)
        item["lines"].append(line)
        item["parts"].append({"line": line, "label": label, "section": section})
    if not rst:
        for entry in found.values():
            parts = entry["parts"]
            if not all(REFERENCE.match(sections[p["line"]][2]) for p in parts):
                continue
            if not any(re.search(r"\[" + re.escape(p["label"]) + r"\](?!:)", text, re.I) for p in parts):
                entry["definitionOnly"] = True
    return title, list(found.values())


def structured_refs(name, obj):
    if name == FIRMWARE:
        for demo, kinds in obj.items():
            for kind, records in kinds.items():
                for idx, record in enumerate(records):
                    prefix = [demo, kind, idx]
                    base = dict(demo=demo, variant=kind, version=record["version"])
                    for role in ("source", "manual"):
                        if record.get(role):
                            yield link_item(name, record[role], "", (), kind="firmware", role=role,
                                            boards=list(record["files"]), field=prefix + [role], **base)
                    for board, file in record["files"].items():
                        if file.get("url"):
                            yield link_item(name, file["url"], "", (), kind="firmware", role="package",
                                            boards=[board], field=prefix + ["files", board, "url"], **base)
    elif name == TOOLS:
        for i, tool in enumerate(obj["tools"]):
            for j, entry in enumerate(tool["versions"]):
                if entry.get("url"):
                    yield link_item(name, entry["url"], tool["name"] + " " + entry["version"], (),
                                    kind="tool", tool=tool["id"], version=entry["version"],
                                    field=["tools", i, "versions", j, "url"])


def mirror_spans(name, text):
    for match in EXTRA_URL.finditer(text):
        if name.endswith(".json") and (text[match.start()-1:match.start()] != '"' or
                                       text[match.end():match.end()+1] != '"'):
            continue
        yield match.start(), match.end(), text.count("\n", 0, match.start())+1, match[0], ""


def mirror_refs(name, text):
    # Index entries remain editable even after the last article switches to a direct PDF.
    entries = {}
    for _, _, line, url, _ in mirror_spans(name, text):
        if url not in entries:
            entries[url] = link_item(name, url, "下载索引" if "downloads" in name else "AI 检索索引",
                                     (), kind="mirror", title=Path(name).name)
        entries[url]["lines"].append(line)
    return list(entries.values())


def formatted_json(text, data):
    prefix = "\ufeff" if text.startswith("\ufeff") else ""
    indent = re.search(r'\n([ \t]+)"', text)
    eol = "\r\n" if text.count("\r\n") > text.count("\n") / 2 else "\n"
    ending = "\r\n" if text.endswith("\r\n") else "\n" if text.endswith("\n") else ""
    content = json.dumps(data, ensure_ascii=False, indent=indent[1] if indent else 2)
    return prefix + content.replace("\n", eol) + ending


def manual_info(url):
    file = unquote(urlsplit(url).path.rsplit("/", 1)[-1])
    match = MANUAL.fullmatch(file)
    if not match:
        return None
    lang = "中文" if re.search(r"[\u3400-\u9fff]", file) else "英文"
    return match["id"].upper(), lang, match["rev"].lower()


def check_manual_change(old, new, alerts):
    src, dest = manual_info(old), manual_info(new)
    if not src:
        return
    if not dest:
        alerts.append(f"新地址无法识别为 {src[0]} {src[1]}手册，请确认文件名和版本。")
    elif src[:2] != dest[:2]:
        alerts.append(f"手册编号或语言已改变（{src[0]} {src[1]} → {dest[0]} {dest[1]}），请核对替换范围。")
    elif tuple(map(int, re.split("[p.]", dest[2]))) < tuple(map(int, re.split("[p.]", src[2]))):
        alerts.append("新地址中的手册版本比原版本低，请确认是否需要回退。")


MANUAL_LABELS = {
    "PB": re.compile(r"(?:芯片|产品)简介|\b(?:product\s+brief|chip\s+(?:introduction|overview))\b", re.I),
    "UM": re.compile(r"用户手册|\buser(?:'s)?\s+manual\b", re.I),
    "DS": re.compile(r"(?:技术)?规格书|\bdata\s*sheet\b", re.I),
}


def check_manual_labels(refs, url, alerts):
    filename = unquote(posixpath.basename(urlsplit(url).path))
    target = re.match(r"((?:DS|UM|PB)\d{4})(?!\d).*\.pdf$", filename, re.I)
    if not target:
        return
    code = target[1].upper()
    for ref in refs:
        for part in ref.get("parts", ()):
            label = part["label"]
            kinds = [kind for kind, pattern in MANUAL_LABELS.items() if pattern.search(label)]
            if len(kinds) == 1 and kinds[0] != code[:2]:
                alerts.append(f"{ref['page']} 第 {part['line']} 行「{label}」通常对应 {kinds[0]}，"
                              f"新链接为 {code}，请确认手册类型。")


def bulk_refs(links, ids, key):
    """Bare IDs select every occurrence. An ID with :n selects just its n-th page link."""
    ensure(isinstance(ids, list) and ids, "请勾选要更新的位置。")
    by_id = {r["id"]: r for r in links if r["key"] == key}
    selected = {}
    for token in ids:
        ensure(isinstance(token, str), "无效的引用位置。")
        base, sep, suffix = token.partition(":")
        ref = by_id.get(base)
        ensure(ref, "引用位置已变化，或选择的链接目标不同。请重新扫描。")
        if sep:
            ensure(ref["kind"] == "page" and len(ref["parts"]) > 1 and
                   re.fullmatch(r"0|[1-9][0-9]{0,8}", suffix) and int(suffix) < len(ref["parts"]),
                   "引用序号无效，请重新扫描。")
            numbers = selected.setdefault(base, set())
            ensure(numbers is not None and int(suffix) not in numbers, "引用位置重复，请重新选择。")
            numbers.add(int(suffix))
        else:
            ensure(base not in selected, "引用位置重复，请重新选择。")
            selected[base] = None
    result = []
    for base, ref in by_id.items():
        if base not in selected:
            continue
        numbers = selected[base]
        if numbers is not None:
            parts = [ref["parts"][i] for i in sorted(numbers)]
            ref = dict(ref, occurrences=numbers, parts=parts, lines=[p["line"] for p in parts])
        result.append(ref)
    return result


def dated(text):
    return re.sub(r'("last_updated"\s*:\s*")\d{4}-\d{2}-\d{2}"',
                  lambda m: m[1] + datetime.now().date().isoformat() + '"', text, count=1)


def update_download_titles(text, changes):
    """Only adjust the title belonging to a URL which was explicitly selected."""
    def update(match):
        block = match[0]
        target = re.search(r'"url"\s*:\s*"([^"]+)"', block)
        if not target or target[1] not in changes:
            return block
        old, new = manual_info(target[1]), manual_info(changes[target[1]])
        if not (old and new and old[:2] == new[:2]) or old[2] == new[2]:
            return block
        return re.sub(r'("title"\s*:\s*"[^"\n]*?\b[Vv])' + re.escape(old[2]) + '(?=")',
                      lambda m: m[1] + new[2], block)
    return re.sub(r'\{[^{}]*\}', update, text)


def tool_json(text, data):
    """Keep the original one-record-per-line style and untouched arrays byte-for-byte."""
    previous = json.loads(text.lstrip("\ufeff"))
    if previous == data:
        return text
    if "last_updated" in data:
        data["last_updated"] = datetime.now().date().isoformat()
    arrays = list(re.finditer(r'"versions"\s*:\s*(?=\[)', text))
    decoder = json.JSONDecoder()
    ensure(len(arrays) == len(data["tools"]), "请检查工具清单中的版本数组。")
    for token, tool in reversed(list(zip(arrays, data["tools"]))):
        start = token.end()
        old, end = decoder.raw_decode(text, start)
        versions = tool["versions"]
        if old == versions:
            continue
        body = text[start+1:end-1]
        indent = re.match(r"\s*", body)[0]
        suffix = re.search(r"\s*$", body)[0]
        if not old:
            indent = "\r\n          " if "\r\n" in text else "\n          "
            suffix = indent[:-4]
        records = ["{ " + json.dumps(row, ensure_ascii=False)[1:-1] + " }" for row in versions]
        text = text[:start+1] + indent + ("," + (indent or " ")).join(records) + suffix + text[end-1:]
    text = dated(text)
    ensure(json.loads(text.lstrip("\ufeff")) == data, "工具清单格式有变化，请检查文件后重新扫描。")
    return text


def update_tool(data, operation):
    tool = next((t for t in data["tools"] if t["id"] == operation["tool"]), None)
    ensure(tool is not None, "该工具不存在，请重新扫描。")
    versions = tool["versions"]
    version = operation["version"].strip()
    date = operation.get("date", "").strip()
    ensure(re.fullmatch(r"[\w.+ -]{1,64}", version), "请填写有效的版本号。")
    ensure(re.fullmatch(r"[\d./-]{0,16}", date), "日期请使用数字和分隔符，例如 2026-12-17。")
    url = checked_url(operation["url"], https_only=True)
    old = operation.get("original")
    current = next((v for v in versions if v["version"] == old), None)
    ensure(old is None or current, "原版本不存在，请刷新后重试。")
    ensure(not any(v is not current and v["version"] == version for v in versions), "工具版本号重复。")
    if current is None:
        current = {}
        versions.append(current)
    current.update(version=version, date=date, url=url)
    if operation.get("first"):
        versions.remove(current)
        versions.insert(0, current)


def apply_targets(name, text, refs, changes, alerts, sha=""):
    if name in (FIRMWARE, TOOLS):
        obj = json.loads(text.lstrip("\ufeff"))
        for ref in refs:
            pointer = obj
            for key in ref["field"][:-1]:
                pointer = pointer[key]
            field = ref["field"][-1]
            ensure(pointer[field] == ref["url"], "数据位置已变化，请重新扫描。")
            target = checked_url(changes[ref["id"]], https_only=True)
            if pointer[field] == target:
                continue
            pointer[field] = target
            if ref.get("role") == "package":
                if sha:
                    ensure(re.fullmatch(r"[a-fA-F0-9]{64}", sha), "SHA-256 应为 64 位十六进制字符。")
                    pointer["sha256"] = sha.lower()
                else:
                    pointer.pop("sha256", None)
                    alerts.append(ref["boards"][0] + " 的固件包已更换，未填写新校验值。")
        return tool_json(text, obj) if name == TOOLS else formatted_json(text, obj)
    mapping = {ref["url"]:changes[ref["id"]] for ref in refs}
    mirror = name in MIRRORS
    if name == "_extra/data/downloads.json":
        text = update_download_titles(text, mapping)
    if mirror:
        for target in mapping.values():
            checked_url(target)
            ensure(target.lower().startswith(("https://","http://")), "站点索引需要完整网址。")
    spans = mirror_spans(name, text) if mirror else positions(text, name.endswith(".rst"))
    by_url = {ref["url"]: [] for ref in refs}
    for a, b, _, old, _ in spans:
        if old in by_url:
            by_url[old].append((a, b, old))
    hits = []
    for ref in refs:
        candidates = by_url[ref["url"]]
        numbers = ref.get("occurrences", range(len(candidates)))
        ensure(len(numbers) == len(ref["lines"]) and all(i < len(candidates) for i in numbers),
               f"{name} 引用已变化，请重新扫描。")
        hits.extend(candidates[i] for i in numbers)
    for start,end,old in sorted(hits, reverse=True):
        new = mapping[old]
        if text[start-1:start] == "'":
            ensure("'" not in new, "单引号请编码为 %27。")
        text = text[:start] + new + text[end:]
    if mirror and name.endswith(".json"):
        text = dated(text)
        json.loads(text.lstrip("\ufeff"))
    return text


class Catalogue:
    def __init__(self, source, backups):
        self.source = Path(source).resolve(strict=True)
        self.backups = Path(backups)
        self.backups.mkdir(parents=True, exist_ok=True)

    def paths(self):
        candidates = [self.source / name for name in (FIRMWARE, TOOLS, *MIRRORS)]
        for lang in LANGUAGES:
            candidates.extend(p for p in (self.source / lang).rglob("*")
                              if p.suffix in (".md", ".rst"))
        return {p.relative_to(self.source).as_posix(): p for p in candidates
                if p.is_file() and p.resolve() == p}

    def history(self):
        records = []
        for path in sorted(self.backups.glob("*.json"), reverse=True):
            if BACKUP_ID.fullmatch(path.stem) and not path.is_symlink():
                saved = json.loads(read(path))
                records.append({"id": path.stem, "date": saved["date"],
                                "title": saved["title"], "pages": list(saved["before"])})
        return records

    def index(self):
        paths = self.paths()
        docs = {(name.split("/",1)[0], posixpath.splitext(name.split("/",1)[1])[0])
                for name in paths if name.endswith((".md",".rst"))}
        pages, titles, links, firmware, tools, mirrors = {}, {}, [], {}, [], {}
        excluded = excluded_documents(self.source)
        for name, path in sorted(paths.items()):
            text = read(path)
            pages[name] = digest(text)
            if name in MIRRORS:
                mirrors[name] = text
            elif name in (FIRMWARE, TOOLS):
                obj = json.loads(text.lstrip("\ufeff"))
                if name == FIRMWARE:
                    firmware = obj
                else:
                    tools = obj["tools"]
                links.extend(structured_refs(name, obj))
            else:
                titles[name], refs = document_refs(name, text, docs)
                lang, rel = name.split("/", 1)
                if any(fnmatch.fnmatchcase(rel, pattern) for pattern in excluded.get(lang, [])):
                    for ref in refs:
                        ref["preview"] = None
                        ref["excluded"] = True
                links.extend(refs)
        for name,text in mirrors.items():
            links.extend(mirror_refs(name, text))
        return {"links": links, "pages": pages, "titles": titles, "firmware": firmware,
                "firmwarePage": FIRMWARE, "tools": tools, "toolPage": TOOLS, "history": self.history()}

    def plan(self, operation):
        paths = self.paths()
        before, after, alerts = {}, {}, []

        def original(name):
            ensure(name in paths, "未找到可编辑的源文件。")
            before[name] = read(paths[name])
            if index is not None:
                ensure(index["pages"].get(name) == digest(before[name]),
                       f"{name} 在扫描期间已变化，请刷新后重试。")
            if operation["action"] != "restore":
                ensure(digest(before[name]) == operation["revision"].get(name),
                       f"{name} 已有其他修改。请刷新后重新编辑。")
            return before[name]

        index = None
        action = operation["action"]
        if action == "restore":
            key = operation["id"]
            ensure(BACKUP_ID.fullmatch(key), "无效的备份编号。")
            backup = self.backups / (key + ".json")
            ensure(backup.is_file() and not backup.is_symlink(), "备份不存在。")
            record = json.loads(read(backup))
            for name, saved in record["before"].items():
                ensure(digest(original(name)) == record["after"][name],
                       f"{name} 已有后续修改，无法直接覆盖。请先还原该文件较新的修改。")
                after[name] = saved
            title = "恢复 " + record["date"] + " 的修改前备份"
        elif action == "bulk":
            index = self.index()
            matches = bulk_refs(index["links"], operation.get("ids"), operation["key"])
            url = checked_url(operation["url"])
            if len({posixpath.dirname(r["page"]) for r in matches}) > 1 or (
                    len({r["page"] for r in matches}) > 1 and not urlsplit(url).path):
                ensure(url.lower().startswith(("/", "https://", "http://")),
                       "跨目录修改请填写完整网址或 / 开头的站内路径。")
            if len({r["url"] for r in matches}) > 1 and not url.lower().startswith(("https://", "http://")):
                ensure(url.startswith("/"), "同一目标的写法不同，请使用完整网址或站内根路径。")
            changes = {r["id"]: url for r in matches if r["url"] != url}
            if changes:
                check_manual_change(matches[0]["url"], url, alerts)
                check_manual_labels((r for r in matches if r["id"] in changes), url, alerts)
            counts = 0
            for name in dict.fromkeys(r["page"] for r in matches if r["id"] in changes):
                text = original(name)
                refs = [r for r in matches if r["page"] == name and r["id"] in changes]
                counts += sum(len(r["lines"]) or 1 for r in refs)
                after[name] = apply_targets(name, text, refs, changes, alerts, operation.get("sha256", ""))
            title = f"统一修改 {counts} 处链接"
        elif action == "tool":
            text = original(TOOLS)
            data = json.loads(text.lstrip("\ufeff"))
            update_tool(data, operation)
            after[TOOLS] = tool_json(text, data)
            title = f"维护 {operation['tool']} 工具版本 {operation['version']}"
        elif action == "release":
            text = original(FIRMWARE)
            data = json.loads(text.lstrip("\ufeff"))
            edit_release(data, operation, alerts)
            after[FIRMWARE] = text if data == json.loads(text.lstrip("\ufeff")) else formatted_json(text, data)
            title = ("新增" if operation["create"] else "编辑") + \
                f"固件 {operation['demo']} / {operation['kind']} / {operation['version']}"
        elif action in ("add", "edit"):
            page = operation["page"]
            ensure(page.startswith(("zh_CN/", "en/")) and page.endswith((".md", ".rst")), "请选择可编辑的文档。")
            names = [page]
            if operation.get("pair"):
                lang, document = page.split("/", 1)
                names.append(("en" if lang == "zh_CN" else "zh_CN") + "/" + document)
            url = checked_url(operation["url"])
            title = "添加链接" if action == "add" else "替换链接"
            for name in names:
                text = original(name)
                rst = name.endswith(".rst")
                spans = list(positions(text, rst))
                if action == "add":
                    ensure(not rst, "仅 Markdown 页面支持追加链接。")
                    label = operation["label" if name == page else "otherLabel"].strip()
                    ensure(re.fullmatch(r"[^\[\]<>\\\x60\r\n\x00-\x1f|]{1,120}", label),
                           "请填写 1 至 120 字的纯文本链接名称。")
                    ensure(all(entry[3] != url for entry in spans), f"{name} 已有此链接。")
                    eol = "\r\n" if "\r\n" in text else "\n"
                    after[name] = text + (eol if text.endswith("\n") else 2 * eol) + f"- [{label}]({url})" + eol
                else:
                    hits = [(a, b) for a, b, _, old, _ in spans if old == operation["old"]]
                    ensure(hits, f"{name} 未找到同一链接，请刷新列表。")
                    for start, end in reversed(hits):
                        if text[start - 1:start] == "'":
                            ensure("'" not in url, "此链接使用单引号包裹，请将单引号编码为 %27。")
                        text = text[:start] + url + text[end:]
                    after[name] = text
        else:
            raise ValueError("未知操作。")
        if action in ("release", "tool") and operation.get("related"):
            # Only propagate changed fields of this existing record, including their exact old URL.
            name = FIRMWARE if action == "release" else TOOLS
            old_obj = json.loads(before[name].lstrip("\ufeff"))
            new_obj = json.loads(after[name].lstrip("\ufeff"))
            if action == "release":
                ensure(not operation["create"], "添加版本时不能替换历史版本链接。")
                def entries(obj):
                    record = next(v for v in obj[operation["demo"]][operation["kind"]]
                                  if v["version"] == operation["version"])
                    return {**{k:record.get(k) for k in ("source","manual")},
                            **{"file:"+b:f.get("url") for b,f in record["files"].items()}}
            else:
                ensure(operation.get("original"), "新增工具版本时不会改写旧地址。")
                def entries(obj):
                    tool = next(t for t in obj["tools"] if t["id"] == operation["tool"])
                    tag = operation["original"] if obj is old_obj else operation["version"].strip()
                    return {"url":next(v["url"] for v in tool["versions"] if v["version"] == tag)}
            previous, current = entries(old_obj), entries(new_obj)
            pairs = {}
            for k, old in previous.items():
                new = current.get(k)
                if not old or not new or old == new:
                    continue
                key = canonical_external(old)
                ensure(key not in pairs or pairs[key] == new, "同一旧链接有多个新地址，请取消联动并分别编辑。")
                pairs[key] = new
            selected = set(operation["related"])
            index = self.index()
            matches = [r for r in index["links"] if r["id"] in selected]
            ensure(len(matches) == len(selected) and all(r["kind"] in ("page","mirror") and r["key"] in pairs
                                                         for r in matches), "关联链接已变化，请重新扫描。")
            targets = {r["id"]:pairs[r["key"]] for r in matches}
            for name in dict.fromkeys(r["page"] for r in matches):
                refs = [r for r in matches if r["page"] == name]
                after[name] = apply_targets(name, original(name), refs, targets, alerts)
        ensure(before != after, "尚未修改任何内容。")
        if action != "restore" and any(name in after for name in (ZH_TOOLS, EN_TOOLS)) and TOOLS in paths:
            current_tools = json.loads(read(paths[TOOLS]).lstrip("\ufeff"))
            for tool in current_tools["tools"]:
                prefixes = tuple(tool.get("url_prefixes", []))
                if not prefixes or not tool.get("versions"):
                    continue
                def linked(document):
                    return any(url.startswith(prefixes) for _, _, _, url, _ in positions(document, False))
                if any(linked(before[name]) and not linked(after[name])
                       for name in (ZH_TOOLS, EN_TOOLS) if name in after):
                    alerts.append(f"{tool['name']} 的新地址与下载菜单前缀不匹配，工具汇总页可能不再显示历史版本。")
        changes = []
        for name in before:
            diff = list(difflib.unified_diff(before[name].splitlines(), after[name].splitlines(),
                                            n=1, lineterm=""))[2:]
            changes.append({"page": name, "diff": diff})
        fingerprint = digest(json.dumps([before, after], ensure_ascii=False, sort_keys=True))
        return {"title": title, "changes": changes, "alerts": alerts, "fingerprint": fingerprint}, before, after

    def save(self, operation, fingerprint):
        preview, before, after = self.plan(operation)
        ensure(fingerprint == preview["fingerprint"], "预览已失效，请重新预览。")
        paths = self.paths()
        now = datetime.now()
        key = now.strftime("%Y%m%d-%H%M%S-") + secrets.token_hex(4)
        backup = self.backups / (key + ".json")
        record = {"date": now.strftime("%Y-%m-%d %H:%M:%S"), "title": preview["title"],
                  "before": before, "after": {name: digest(txt) for name, txt in after.items()}}
        atomic_write(backup, json.dumps(record, ensure_ascii=False, indent=2))
        written = []
        try:
            for name, content in after.items():
                ensure(read(paths[name]) == before[name], f"{name} 已变更，请刷新后重试。")
                atomic_write(paths[name], content)
                written.append(name)
        except Exception:
            for name in written:
                if read(paths[name]) == after[name]:
                    atomic_write(paths[name], before[name])
            raise
        return {"id": key, "title": preview["title"], "count": len(written)}
