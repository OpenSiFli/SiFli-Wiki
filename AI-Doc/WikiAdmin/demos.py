"""Small bilingual documentation bundles. Firmware bytes stay outside the Wiki."""
import base64
import binascii
from datetime import datetime
import difflib
import hashlib
import io
import json
from pathlib import Path
import re
import secrets
from urllib.parse import urlsplit
import zipfile

from links import FIRMWARE, atomic_write, checked_url, edit_release, ensure, read

ENTRIES = "_static/demo/entries.json"
CATEGORIES = "_static/demo/categories.json"
SETTINGS = "_static/demo/settings.json"
BUILTIN_TITLES = {
    "power": "52 平台功耗测试",
    "core-power": "52 / 57 Core 低功耗",
    "ble-range": "BLE 拉距测试",
    "xiaozhi": "AI 小智语音助手",
}
LANGS = {"zh_CN": "zh", "en": "en"}
RELEASE_META = ("versionLabel", "versionLabelEn", "generatedAt", "uploadedAt")
MEMBERS = {"demo.json", "guide.zh.md", "guide.en.md"}
KEY = r"[a-z0-9][a-z0-9_-]{0,63}"
BACKUP = r"\d{8}-\d{6}-[a-f0-9]{8}"
RESERVED = {"index", "power", "core-power", "core-power-52", "xiaozhi", "ble-range",
            "constructor", "prototype", "con", "prn", "aux", "nul"}


def dump(obj):
    return json.dumps(obj, indent=2, ensure_ascii=False) + "\n"


def digest(text):
    return None if text is None else hashlib.sha256(text.encode()).hexdigest()


def identifier(value):
    ensure(isinstance(value, str) and re.fullmatch(KEY, value) and
           value not in {"constructor", "prototype"} and not re.fullmatch("(com|lpt)[0-9]", value),
           "标识应使用小写英文、数字、下划线或短横线。")
    return value


def label(value):
    ensure(isinstance(value, str) and 0 < len(value.strip()) <= 240 and
           not re.search(r"[\x00-\x1f<>]", value), "名称和说明应是简短的纯文本。")
    return value.strip()


def bilingual(obj):
    return {lang: label(obj[lang]) for lang in LANGS.values()}


def release_metadata(raw):
    """Read an optional human label and build/upload timestamps for a release."""
    result = {}
    if not isinstance(raw, dict):
        return result
    for key in ("versionLabel", "versionLabelEn"):
        text = raw.get(key, "")
        if isinstance(text, str) and not text.strip():
            continue
        result[key] = label(text)
    for key in ("generatedAt", "uploadedAt"):
        value = raw.get(key, "")
        ensure(isinstance(value, str) and len(value) <= 64,
               f"{key} 应使用 ISO 8601 时间或留空。")
        value = value.strip()
        if value:
            # Accept the same calendar syntax in Python and in browser Date.parse.
            ensure(re.fullmatch(r"\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?)?", value),
                   f"{key} 请填写 YYYY-MM-DD 或带时间的 ISO 8601 日期。")
            try:
                datetime.fromisoformat(value.replace("Z", "+00:00"))
            except ValueError as exc:
                raise ValueError(
                    f"{key} 应使用 ISO 8601 时间，例如 2026-12-31T10:20:00+08:00。"
                ) from exc
            result[key] = value
    return result


def setting_text(obj, limit, multiline=False):
    ensure(isinstance(obj, dict) and set(obj) == {"zh", "en"}, "请填写中英文标题和说明。")
    result = {}
    for lang, text in obj.items():
        ensure(isinstance(text, str) and 0 < len(text.strip()) <= limit and
               not re.search(r"[\x00-\x09\x0b-\x1f\x7f<>]", text) and (multiline or "\n" not in text),
               f"请填写 1 至 {limit} 字的纯文本" + ("说明。" if multiline else "标题，不能换行。"))
        result[lang] = text.strip()
    return result


def checked_setting(value, variants):
    ensure(isinstance(value, dict) and set(value) == {"visible", "heading", "summary", "source", "boardLinks"}
           and type(value["visible"]) is bool and isinstance(value["source"], str)
           and isinstance(value["boardLinks"], dict), "Demo 设置不完整，请重新打开管理窗口。")
    boards = {board for records in variants.values() for record in records for board in record["files"]}
    links = {}
    for board, address in value["boardLinks"].items():
        ensure(board in boards and isinstance(address, str), "请重新选择 Demo 支持的开发板。")
        address = address.strip()
        if address:
            links[board] = checked_url(address, https_only=not address.startswith(("/", "./", "../")))
    source = value["source"].strip()
    return dict(visible=value["visible"], heading=setting_text(value["heading"], 60),
                summary=setting_text(value["summary"], 500, multiline=True),
                source=checked_url(source, https_only=True) if source else "", boardLinks=links)


def demo_settings(text, fw, entries):
    raw = json.loads(text if text is not None else "{}")
    ensure(isinstance(raw, dict) and raw.keys() <= fw.keys(), "设置包含不存在的 Demo。")
    merged = {}
    for name, variants in fw.items():
        item = raw.get(name, {})
        ensure(isinstance(item, dict), "Demo 设置格式有误。")
        default = dict(visible=True, heading=dict(zh="测试目标", en="Test objective"),
                       summary=entries.get(name, {}).get("summary", dict(zh="", en="")),
                       source="", boardLinks={})
        merged[name] = checked_setting({**default, **item}, variants) if item else default
    return raw, merged


def apply_metadata(target, meta):
    for key in RELEASE_META:
        if key in meta:
            target[key] = meta[key]
        else:
            target.pop(key, None)


def prefer(records, selected=None):
    for record in records:
        if selected is record:
            record["preferred"] = True
        else:
            record.pop("preferred", None)


def update_release(op, fw, entries, warnings):
    name, variant = identifier(op["id"]), identifier(op["variant"])
    ensure(name in fw and variant in fw[name], "该 Demo 或固件类型已变化，请重新打开管理窗口。")
    versions = fw[name][variant]
    ensure(versions == op.get("previous"), "固件版本已有更新，请刷新后重新编辑。")
    original, version = op["original"], op["version"]
    ensure(isinstance(original, str) and isinstance(version, str) and type(op["first"]) is bool
           and isinstance(op["files"], dict) and all(isinstance(x, dict) and
           isinstance(x.get("url"), str) and isinstance(x.get("sha256"), str)
           for x in op["files"].values()), "请检查固件版本和链接。")
    current = None
    bound = None
    pending = False
    if original:
        current = next((r for r in versions if r["version"] == original), None)
        ensure(current, "当前版本已变化，请刷新后重新编辑。")
        root = entries.get(name)
        if root and original in {item["version"] for item in root.get("history", [])}:
            ensure(not op["first"], "归档版不能设为默认版本，请先切换为当前版本。")
        for info in ([root, *root.get("history", [])] if root else []):
            if info["version"] != original or variant not in {i["id"] for i in info["firmware"]}:
                continue
            # The resource editor resolves current and archived files by version and board.
            ensure(version == original, "已导入的版本不能改名，请新增版本。")
            file = op["files"].get(info["board"]["id"])
            item = next(f for f in info["files"] if f["kind"] == "firmware" and f["id"] == variant)
            ensure(file and file["sha256"].lower() == item["sha256"], "请保留当前导入包的 SHA-256。")
            bound = info
            pending = not file["url"] and not current["files"][info["board"]["id"]].get("url")
            if pending:
                ensure(any(key in op for key in RELEASE_META) and
                       op.get("manual", "") == current.get("manual", "") and
                       op.get("source", "") == current.get("source", "") and
                       set(op["files"]) == {info["board"]["id"]},
                       "请先到「资源链接」补齐地址，或仅编辑版本信息。")
            else:
                ensure(file["url"], "请填写固件链接，如需清空请使用「资源链接」。")
        if version != original:
            ensure(not any(r["version"] == version for r in versions), "该版本已存在。")
            current["version"] = version
        if op["first"]:
            versions.remove(current)
            versions.insert(0, current)
    meta = release_metadata({**(current or {}), **op})
    if not pending:
        edit_release(fw, dict(op, demo=name, kind=variant, create=not original), warnings)
    affected = [versions]
    if bound:
        # One imported edition owns both its guides and all packaged variants.
        apply_metadata(bound, meta)
        affected = [fw[name][item["id"]] for item in bound["firmware"]]
    for records in affected:
        record = next(r for r in records if r["version"] == version)
        apply_metadata(record, meta)
        if op["first"]:
            prefer(records, record)
        else:
            record.pop("preferred", None)


def category_demos(fw, entries):
    # Board IDs in the release manifest include the family, even for SDK-only versions.
    result = []
    for key, variants in fw.items():
        families = {board.partition("-")[0].upper() for releases in variants.values()
                    for release in releases for board in release["files"]}
        title = entries[key]["title"]["zh"] if key in entries else BUILTIN_TITLES.get(key, key)
        result.append(dict(id=key, title=title, families=sorted(families)))
    return result


def categories(text):
    return json.loads(text) if text else dict(functions=[], assignments={}, series=[])


def checked_categories(data, fw):
    ensure(isinstance(data, dict) and set(data) == {"functions", "assignments", "series"},
           "分类配置不完整，请重新打开管理窗口。")
    function_ids, families = set(), set()

    def groups(items, ids, field=None):
        ensure(isinstance(items, list), "分类列表格式有误。")
        names, result = set(), []
        fields = {"id", "title"} | ({field} if field else set())
        for item in items:
            ensure(isinstance(item, dict) and set(item) == fields, "请检查分类层级和字段。")
            key = identifier(item["id"])
            ensure(key not in ids, "分类标识重复。")
            ids.add(key)
            ensure(isinstance(item["title"], dict) and set(item["title"]) == {"zh", "en"},
                   "请填写中英文分类名称。")
            title = bilingual(item["title"])
            for lang, value in title.items():
                name = (lang, value.casefold())
                ensure(name not in names, f"同级分类名称重复：{value}")
                names.add(name)
            group = dict(id=key, title=title)
            if field == "children":
                group["children"] = groups(item["children"], ids)
            elif field == "families":
                values = item["families"]
                ensure(isinstance(values, list) and values, "每组开发板至少需要一个系列。")
                for family in values:
                    ensure(isinstance(family, str) and re.fullmatch(r"SF32LB[0-9]+", family),
                           "系列应为 SF32LB 加数字，如 SF32LB52。")
                    ensure(family not in families, f"{family} 不能重复分组。")
                    families.add(family)
                group["families"] = values
            result.append(group)
        return result

    functions = groups(data["functions"], function_ids, "children")
    assignments = data["assignments"]
    ensure(isinstance(assignments, dict) and assignments.keys() <= fw.keys(), "Demo 已变化，请重新打开管理窗口。")
    for target in assignments.values():
        ensure(isinstance(target, str) and target in function_ids, "Demo 指向了不存在的功能分类。")
    return dict(functions=functions, assignments=assignments, series=groups(data["series"], set(), "families"))


def restore_assignments(get, after, warnings):
    """A later category edit must not leave dangling references after an import is undone."""
    if CATEGORIES not in after and FIRMWARE not in after:
        return
    prior = json.loads(get(FIRMWARE) or "{}")
    fw = json.loads(after[FIRMWARE] or "{}") if FIRMWARE in after else prior
    removed = prior.keys() - fw.keys()
    if removed and SETTINGS not in after:
        try:
            settings = json.loads(get(SETTINGS) or "{}")
            ensure(isinstance(settings, dict), "设置格式有误。")
            if removed & settings.keys():
                after[SETTINGS] = dump({k: v for k, v in settings.items() if k not in removed})
                warnings.append("同步移除已不存在的 Demo 设置。")
        except (ValueError, RecursionError):
            warnings.append(f"设置文件异常，已跳过关联清理，请检查 {SETTINGS}。")
    if CATEGORIES in after:
        config = categories(after[CATEGORIES])
    elif removed:
        try:
            config = checked_categories(categories(get(CATEGORIES)), prior)
        except (ValueError, RecursionError):
            warnings.append(f"分类文件异常，已跳过关联清理，请检查 {CATEGORIES}。")
            return
    else:
        return
    missing = config["assignments"].keys() - fw.keys()
    if missing:
        for name in missing:
            del config["assignments"][name]
        warnings.append("同步移除已不存在的 Demo 分类关联 · " + "、".join(sorted(missing)))
        after[CATEGORIES] = dump(config)


def url(value):
    ensure(isinstance(value, str), "请填写 HTTPS 地址或留空。")
    value = value.strip()
    if value:
        u = urlsplit(value)
        ensure(u.scheme == "https" and u.hostname and not u.username and not u.password
               and not re.search(r'[\s<>"\\\x00-\x1f]', value) and len(value) <= 2048,
               "请使用完整的公开 HTTPS 下载地址，或留空。")
        _ = u.port
    return value


def manifest(raw):
    ensure(raw["schema"] == 1, "需要 schema 1 的 Demo 导入包。")
    name = identifier(raw["id"])
    ensure(name not in RESERVED, "该标识已由现有页面或系统保留。")
    board = raw["board"]
    board = {k: label(board[k]) for k in ("id", "family", "model", "chip")}
    ensure(re.fullmatch(r"SF32LB(52|57)", board["family"]) and
           identifier(board["id"]).startswith(board["family"].lower()+"-"),
           "当前网页烧录支持 SF32LB52、SF32LB57，板型标识需与芯片系列一致。")
    if raw["board"].get("variant"):
        board["variant"] = label(raw["board"]["variant"])
    ensure(re.fullmatch(r"[a-zA-Z0-9][\w.+-]{0,62}", raw["version"]), "请核对版本号。")
    info = dict(id=name, board=board, version=raw["version"], icon=identifier(raw.get("icon","pulse")),
                title=bilingual(raw["title"]), summary=bilingual(raw["summary"]), firmware=[], files=[])
    info.update(release_metadata(raw))
    ensure(1 <= len(raw["files"]) <= 32, "导入包应包含 1 至 32 项上传文件。")
    seen = set()
    names = set()
    for item in raw["files"]:
        fid = identifier(item["id"])
        filename = item["name"]
        ensure(fid not in seen and re.fullmatch(r"[\w-][\w.+-]{0,150}\.[\w]{1,12}", filename)
               and filename.casefold() not in names, "文件标识或文件名重复、含目录或格式无效。")
        seen.add(fid)
        names.add(filename.casefold())
        ensure(item["kind"] in ("firmware", "asset") and type(item["size"]) is int and
               item["size"] > 0 and re.fullmatch("[a-f0-9]{64}", item["sha256"]),
               "请核对文件分类、字节数和 SHA-256。")
        row = {k: item[k] for k in ("id", "kind", "name", "size", "sha256")}
        row["title"] = bilingual(item["title"])
        if item["kind"] == "firmware":
            ensure(filename.lower().endswith((".zip", ".7z")) and item["size"] <= 128*1024*1024,
                   "固件应为 128 MiB 以内的 ZIP 或 7z。")
            fw = dict(id=fid, title=row["title"], summary=bilingual(item["summary"]))
            if "warning" in item:
                fw["warning"] = bilingual(item["warning"])
            info["firmware"].append(fw)
        info["files"].append(row)
    ensure(info["firmware"], "至少需要一个固件包。")
    return info


def unpack(encoded):
    try:
        payload = base64.b64decode(encoded, validate=True)
        ensure(0 < len(payload) <= 1048576, "管理包需小于等于 1 MiB，上传文件请单独保管。")
        with zipfile.ZipFile(io.BytesIO(payload)) as z:
            ensure(len(z.infolist()) == 3 and set(z.namelist()) == MEMBERS,
                   "ZIP 根目录只放 demo.json、guide.zh.md、guide.en.md。")
            ensure(all(i.file_size <= 512*1024 and not (i.flag_bits & 1) and
                       i.compress_type in (0,8) for i in z.infolist()), "单文件上限 512 KiB，请勿加密。")
            docs = {key: z.read(key).decode("utf-8-sig").replace("\r\n","\n") for key in MEMBERS}
        return manifest(json.loads(docs.pop("demo.json"))), docs
    except (zipfile.BadZipFile, binascii.Error, UnicodeError, EOFError, RuntimeError, RecursionError) as exc:
        raise ValueError("导入包损坏，请重新打包。") from exc


def render(text, name, lang):
    ensure(text.startswith("# ") and text.count("{{demo-resources}}") == 1,
           "双语文档需要一级标题及一个 {{demo-resources}} 下载区。")
    ensure(not re.search(r"(?im)^\s*(?:\x60{3,}|:{3,}|~{3,})\s*\{|<\s*[a-z!/][^>\n]*>|(?:javascript|data|file|vbscript)\s*:|^\s*\.\.\s+\w+::", text),
           "请使用普通 Markdown，去掉 HTML、外部指令或嵌入代码。")
    ensure("{{audio-flow}}" not in text or name == "audio-recorder", "录音卡演示仅用于 audio-recorder。")
    def block(tag):
        return "\x60\x60\x60{raw} html\n"+tag+"\n\x60\x60\x60"
    text = text.replace("{{demo-resources}}",block('<div data-demo-resources></div>'))
    loc = "zh-CN" if lang=="zh" else "en"
    text = text.replace("{{audio-flow}}",block(f'<div data-audio-flow lang="{loc}"></div>'))
    ensure("{{" not in text, "指南中有未解析的模板标记。")
    return text.rstrip()+"\n"


def register(text, name):
    nav = re.search(r"(?ms)^\x60{3}\{toctree\}[^\n]*\n(.*?)^\x60{3}[ \t]*\r?$", text)
    ensure(nav, "找不到 Demo 目录的 toctree。")
    if name in nav[1].splitlines():
        return text
    pos = nav.end(1)
    return text[:pos]+name+("\r\n" if "\r\n" in text else "\n")+text[pos:]


def release(info, row, fw):
    board = info["board"]["id"]
    records = fw[info["id"]][row["id"]]
    return next(r["files"][board] for r in records if r["version"] == info["version"])


def rows(info, fw):
    result = []
    for item in info["files"]:
        source = release(info, item, fw) if item["kind"] == "firmware" else item
        result.append(dict(item, url=source.get("url","")))
    return result


# The current entry retains the original schema. Only previous releases have a
# guide suffix. Keep binary links in firmware.json so they have one owner.
ORPHAN = "---\norphan: true\n---\n\n"


def guide_key(info):
    return info["id"] + ".v-" + digest(info["version"])[:16]


def version_info(current, version):
    if current["version"] == version:
        return current
    previous = next((item for item in current.get("history", []) if item["version"] == version), None)
    ensure(previous, "版本不存在，请刷新后重新选择。")
    return previous


def file_id(item):
    return tuple(item[k] for k in ("id", "name", "kind", "sha256", "size"))


def archive_guides(info, get, after):
    key = guide_key(info)
    for loc in LANGS:
        path = f"{loc}/demo/{key}.md"
        original = get(f"{loc}/demo/{info['id']}.md")
        ensure(original is not None, "缺少当前指南，无法保留旧版本。")
        ensure(get(path) is None, f"已有同名文件，无法归档 {path}。")
        after[path] = ORPHAN + original
    return {**{k: v for k, v in info.items() if k != "history"}, "guide": key}


def take_guides(info, get, after, activate=False):
    key = guide_key(info)
    ensure(info["guide"] == key, "归档标识不一致，请核对版本。")
    for loc in LANGS:
        path = f"{loc}/demo/{key}.md"
        text = get(path)
        ensure(text and text.startswith(ORPHAN), f"缺少归档指南或格式有误，请核对 {path}。")
        if activate:
            after[f"{loc}/demo/{info['id']}.md"] = text[len(ORPHAN):]
        after[path] = None


def remove_release(info, fw):
    """Remove only the bindings owned by this import, never another board."""
    variants = fw[info["id"]]
    board = info["board"]["id"]
    for item in info["files"]:
        if item["kind"] != "firmware":
            continue
        records = variants[item["id"]]
        record = next((r for r in records if r["version"] == info["version"]), None)
        file = record and record["files"].get(board)
        ensure(file and file.get("sha256") == item["sha256"] and file.get("name", item["name"]) == item["name"],
               "固件记录与导入版本不一致，无法移除。")
        del record["files"][board]
        if not record["files"]:
            records.remove(record)
        if not records:
            del variants[item["id"]]


def import_files(info, old, fw):
    name, board = info["id"], info["board"]["id"]
    previous = {file_id(item): item for item in rows(old, fw)} if old else {}
    repeat = old and info["version"] == old["version"]
    if repeat:
        old_items = {item["id"]: {key: value for key, value in item.items() if key != "url"}
                     for item in old["files"]}
        new_items = {item["id"]: item for item in info["files"]}
        ensure(old_items == new_items,
               "同一版本的文件清单、名称、大小、说明或校验值不同，请更新版本号。")
    for item in info["files"]:
        match = previous.get(file_id(item))
        if item["kind"] == "asset":
            if match and match["url"]:
                item["url"] = match["url"]
            continue
        records = fw.setdefault(name, {}).setdefault(item["id"], [])
        record = next((r for r in records if r["version"] == info["version"]), None)
        if repeat:
            file = record and record["files"].get(board)
            ensure(file and file.get("sha256") == item["sha256"] and file.get("name", item["name"]) == item["name"],
                   "请核对已导入固件的版本和校验值。")
            continue
        if record is None:
            record = dict(version=info["version"], files={})
            records.insert(0, record)
        else:
            ensure(board not in record["files"], "已有独立维护的同号固件，请使用新版本号。")
        prefer(records)
        apply_metadata(record, info)
        file = dict(name=item["name"], sha256=item["sha256"])
        if match and match["url"]:
            file["url"] = match["url"]
        record["files"][board] = file


def plan_version(op, entries, fw, get, after, warnings):
    kind = op["kind"]
    removed = []
    if kind == "import":
        policy = op.get("policy", "keep")
        ensure(policy in ("keep", "replace"), "请选择保留历史或完全替换。")
        info, docs = unpack(op["archive"])
        name = info["id"]
        old = entries.get(name)
        before_files = rows(old, fw) if old else []
        before_summary = old.get("summary", {"zh": "", "en": ""}) if old else {"zh": "", "en": ""}
        history = list(old.get("history", [])) if old else []
        ensure(old or name not in fw, "固件标识与已有 Demo 冲突。")
        for other in entries.values():
            if other["board"]["id"] == info["board"]["id"]:
                ensure(other["board"] == info["board"], "同板型的定义不一致。")
        if old:
            ensure(old["board"] == info["board"], "板型变更请使用新的 Demo 标识。")
            ensure(all(item["version"] != info["version"] for item in history),
                   "这个版本已归档。请在版本管理中切换为当前版本。")
            if policy == "keep":
                ensure({x["id"] for x in old["firmware"]} <= {x["id"] for x in info["firmware"]},
                       "保留历史时请保留已有固件类型。")
            if old["version"] == info["version"]:
                stable = ("board", "icon", "title", "summary", "firmware")
                ensure(all(old.get(field) == info.get(field) for field in stable),
                       "导入内容有变化但固件版本未变，请更新版本号。")
                for loc, lang in LANGS.items():
                    current_guide = get(f"{loc}/demo/{name}.md")
                    ensure(current_guide == render(docs[f"guide.{lang}.md"], name, lang),
                           "同版本指南有变化，请更新版本号。")
        if old and old["version"] == info["version"]:
            # Re-checking the bundle must not undo changes made in the editor.
            apply_metadata(info, release_metadata(old))
        elif not info.get("generatedAt") and op.get("packageModifiedAt"):
            info.update(release_metadata({"generatedAt": op["packageModifiedAt"]}))
        import_files(info, old, fw)
        if old and old["version"] != info["version"]:
            if policy == "keep":
                history.insert(0, archive_guides(old, get, after))
            else:
                for item in history:
                    take_guides(item, get, after)
                removed = [old, *history]
                history = []
        for loc, lang in LANGS.items():
            guide = f"{loc}/demo/{name}.md"
            nav = f"{loc}/demo/index.md"
            ensure(get(guide) is None or old, "已有同名 Wiki 页面，请更换标识。")
            after[guide] = render(docs[f"guide.{lang}.md"], name, lang)
            after[nav] = register(get(nav), name)
        title = "导入 · " + info["title"]["zh"] + " · " + info["version"]
    else:
        policy = kind
        name = identifier(op["id"])
        old = entries[name]
        target = version_info(old, op["version"])
        ensure(target is not old, "请选择历史版本，当前版本不能删除或重复切换。")
        history = [item for item in old["history"] if item is not target]
        if kind == "activate":
            before_files = rows(old, fw)
            before_summary = old.get("summary", {"zh": "", "en": ""})
            history.insert(0, archive_guides(old, get, after))
            take_guides(target, get, after, activate=True)
            info = {k: v for k, v in target.items() if k != "guide"}
            for variant in info["firmware"]:
                records = fw[name][variant["id"]]
                record = next(r for r in records if r["version"] == info["version"])
                records.remove(record)
                records.insert(0, record)
                # A manual rollback must outrank a more recent archived build.
                prefer(records, record if any(r.get("uploadedAt") or r.get("generatedAt") for r in records) else None)
            title = "切换当前版本 · " + name + " · " + info["version"]
        else:
            before_files = rows(target, fw)
            before_summary = target.get("summary", {"zh": "", "en": ""})
            take_guides(target, get, after)
            removed = [target]
            info = {k: v for k, v in old.items() if k != "history"}
            title = "删除历史版本 · " + name + " · " + target["version"]

    if history:
        info["history"] = history
    entries[name] = info
    for item in removed:
        remove_release(item, fw)
    if removed:
        warnings.append("将从本地 Wiki 移除所列版本的双语指南和资源记录，COS 对象不变。")
    upgrade = dict(id=name, current=old["version"] if old else "", incoming=info["version"], policy=policy,
                   incomingMeta=release_metadata(info), currentMeta=release_metadata(old),
                   retained=[x["version"] for x in history], removed=[x["version"] for x in removed],
                   beforeFiles=before_files, beforeSummary=before_summary,
                   afterSummary=info.get("summary", {"zh": "", "en": ""}),
                   confirm=removed[0]["version"] if removed else "")
    return info, title, upgrade


class DemoStore:
    def __init__(self, catalogue):
        self.source = catalogue.source
        self.archive = catalogue.backups / "demos"

    def path(self, key):
        ensure(key in (FIRMWARE, ENTRIES, CATEGORIES, SETTINGS) or re.fullmatch(r"(zh_CN|en)/demo/"+KEY+r"(?:\.v-[0-9a-f]{16})?\.md", key),
               "只允许修改应用 Demo 的目录、指南和清单。")
        p = self.source / key
        ensure(p.resolve() == p and not p.is_symlink(), "请检查目标文件位置。")
        return p

    def current(self, key):
        path = self.path(key)
        return read(path) if path.is_file() else None

    def index(self):
        entries = json.loads(self.current(ENTRIES) or "{}")
        fw = json.loads(self.current(FIRMWARE) or "{}")
        items = [dict(id=v["id"], title=v["title"]["zh"], board=v["board"]["id"],
                      version=v["version"], **release_metadata(v),
                      summary=v.get("summary", {"zh": "", "en": ""}),
                      files=rows(v, fw),
                      history=[dict(version=h["version"], **release_metadata(h),
                                    summary=h.get("summary", {"zh": "", "en": ""}),
                                    files=rows(h, fw), guide=h["guide"])
                               for h in v.get("history", [])]) for v in entries.values()]
        history = []
        for p in sorted(self.archive.glob("*.json"), reverse=True):
            if re.fullmatch(BACKUP, p.stem) and not p.is_symlink():
                history.append(dict(key=p.stem,title=json.loads(read(p))["title"]))
        result = dict(items=items, history=history, categoryDemos=category_demos(fw, entries))
        try:
            result["settings"] = demo_settings(self.current(SETTINGS), fw, entries)[1]
        except (ValueError, RecursionError) as exc:
            result.update(settings=None, settingsError=f"请检查 {SETTINGS}。{exc}")
        try:
            result["categories"] = checked_categories(categories(self.current(CATEGORIES)), fw)
        except (ValueError, RecursionError) as exc:
            # Invalid navigation data must not disable imports or resource editing.
            result.update(categories=None, categoryError=f"请检查 {CATEGORIES}。{exc}")
        return result

    def plan(self, op):
        kind = op["kind"]
        upgrade = None
        before, after, warnings, files = {}, {}, [], []
        def get(key):
            if key not in before:
                before[key] = self.current(key)
            return before[key]
        if kind == "undo":
            key = op["key"]
            ensure(re.fullmatch(BACKUP, key), "未知备份。")
            saved = self.archive / (key+".json")
            ensure(saved.is_file() and not saved.is_symlink(), "备份不存在。")
            rec = json.loads(read(saved))
            for p,old in rec["before"].items():
                ensure(digest(get(p)) == rec["after"][p], f"{p} 已有后续改动，无法直接撤销。")
                after[p] = old
            restore_assignments(get, after, warnings)
            title = "撤销 · " + rec["title"]
        elif kind == "categories":
            fw = json.loads(get(FIRMWARE) or "{}")
            config = checked_categories(op["categories"], fw)
            if categories(get(CATEGORIES)) != config:
                after[CATEGORIES] = dump(config)
            title = "管理 Demo 分类"
        elif kind in ("settings", "release"):
            name = identifier(op["id"])
            entries = json.loads(get(ENTRIES) or "{}")
            fw = json.loads(get(FIRMWARE) or "{}")
            ensure(name in fw, "Demo 已变化，请重新打开管理窗口。")
            if kind == "settings":
                raw, merged = demo_settings(get(SETTINGS), fw, entries)
                ensure(op.get("previous") == merged[name], "Demo 设置已有更新，请刷新后重新编辑。")
                item = checked_setting(op["settings"], fw[name])
                if item != merged[name]:
                    # Keep inheriting the imported description across future package updates.
                    if name in entries and item["summary"] == entries[name]["summary"]:
                        del item["summary"]
                    raw[name] = item
                    after[SETTINGS] = dump(raw)
                title = "编辑 Demo 设置 · " + name
            else:
                update_release(op, fw, entries, warnings)
                for key, value in [(FIRMWARE, fw), (ENTRIES, entries)]:
                    if json.loads(before[key] or "{}") != value:
                        after[key] = dump(value)
                title = f"编辑固件版本 · {name} · {op['variant']} · {op['version']}"
        else:
            entries = json.loads(get(ENTRIES) or "{}")
            fw = json.loads(get(FIRMWARE) or "{}")
            if kind in ("import", "activate", "deleteVersion"):
                info, title, upgrade = plan_version(op, entries, fw, get, after, warnings)
            elif kind == "urls":
                current = entries[identifier(op["id"])]
                info = version_info(current, op.get("version", current["version"]))
                links = op["urls"]
                ensure(set(links) == {x["id"] for x in info["files"]}, "文件清单已变化，请重新打开。")
                for item in info["files"]:
                    target = item if item["kind"] == "asset" else release(info,item,fw)
                    value = url(links[item["id"]])
                    if value:
                        target["url"] = value
                    else:
                        target.pop("url", None)
                title = "更新资源 · "+info["title"]["zh"]+" · "+info["version"]
            else:
                raise ValueError("未知 Demo 操作。")
            files = rows(info,fw)
            missing = [f["name"] for f in files if not f["url"]]
            if missing:
                warnings.append("待上传或补链接 · "+"、".join(missing))
            for key,value in [(FIRMWARE,fw),(ENTRIES,entries)]:
                if json.loads(before[key] or "{}") != value:
                    after[key] = dump(value)
        after = {k:v for k,v in after.items() if before[k] != v}
        fingerprint = digest(dump([kind, upgrade, dict(sorted(before.items())), dict(sorted(after.items()))]))
        changes = [dict(path=k, diff="\n".join(difflib.unified_diff((before[k] or "").splitlines(),
                   (v or "").splitlines(), fromfile=k if before[k]!=None else "/dev/null",
                   tofile=k if v!=None else "/dev/null", n=2,lineterm=""))) for k,v in after.items()]
        return dict(title=title, fingerprint=fingerprint, changes=changes, files=files,
                    warnings=warnings, upgrade=upgrade), before, after

    def write(self, key, value):
        path = self.path(key)
        if value is None:
            path.unlink()
        else:
            atomic_write(path, value)

    def save(self, op, fingerprint):
        plan, before, after = self.plan(op)
        ensure(plan["fingerprint"]==fingerprint, "预览后文件已变化，请重新预览。")
        ensure(after, "内容已经一致，无需保存。")
        if plan["upgrade"] and plan["upgrade"]["confirm"]:
            ensure(op.get("confirm") == plan["upgrade"]["confirm"], "请准确输入待移除的版本号。")
        key = datetime.now().strftime("%Y%m%d-%H%M%S-")+secrets.token_hex(4)
        self.archive.mkdir(exist_ok=True, parents=True)
        file = self.archive/(key+".json")
        atomic_write(file,dump(dict(title=plan["title"], before={k:before[k] for k in after},
                                    after={k:digest(v) for k,v in after.items()})))
        written = []
        try:
            for k,v in after.items():
                ensure(self.current(k)==before[k], "文件已变化，已终止写入。")
                self.write(k,v)
                written.append(k)
        except Exception:
            for k in reversed(written):
                if self.current(k)==after[k]:
                    self.write(k,before[k])
            file.unlink(missing_ok=True)
            raise
        return dict(backup=key)
