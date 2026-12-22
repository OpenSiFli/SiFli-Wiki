"""Machine-local review snapshots and progress, kept outside Wiki sources and Git."""

import json
import re
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit

from links import atomic_write, digest, ensure, page_url, read

RANKS = ("最高", "高", "中", "低")
LEVELS = ("待核实", "源码核实", "资料交叉核实", "函数复现", "本机复现", "线上复现", "待硬件确认", "待联网复核", "复核通过", "无法复现")
STATES = ("未修复", "已修复", "待核实", "无需修复")
CHOICES = {"severity": RANKS, "verification": LEVELS, "status": STATES}
EDITABLE = (*CHOICES, "note")
TEXT = ("id", "title", "category", "scope", "steps", "observed", "acceptance",
        "previous", "search", "url", "evidence")


def text(value, limit=4096):
    ensure(isinstance(value, str) and len(value) <= limit, "清单字段格式或长度不正确。")
    return value


def progress(row):
    ensure(isinstance(row, dict), "进度格式不正确。")
    for field, choices in CHOICES.items():
        ensure(row.get(field) in choices, "严重程度、验证程度或修复状态无效。")
    return {**{k: row[k] for k in CHOICES}, "note": text(row.get("note", ""), 16000)}


def location(raw):
    # Paths are display labels. Never use an imported path to open a file.
    name = text(raw["file"], 512)
    lines = text(raw["lines"], 512)
    ensure(re.fullmatch(r"[0-9]+(?:-[0-9]+)?(?:,[0-9]+(?:-[0-9]+)?)*", lines), "清单行号无效。")
    ensure(not PurePosixPath(name).is_absolute() and not any(s in name for s in ("\\", ":", "\x00"))
           and ".." not in name.split("/"), "清单中的路径须为项目相对路径。")
    loc = dict(file=name, lines=lines, excerpt=text(raw.get("excerpt", "")))
    if name.startswith(("source/zh_CN/", "source/en/")) and name.endswith((".md", ".rst")):
        loc["page"] = page_url(name[7:]).lstrip("/")
    return loc


def validate(doc):
    ensure(isinstance(doc, dict) and isinstance(doc.get("issues"), list)
           and 0 < len(doc["issues"]) <= 5000, "请选择包含 issues 的审查数据 JSON。")
    review = text(doc["review"], 160).strip()
    base = text(doc["base"], 100).strip()
    ensure(review and base, "缺少审查名称或基线。")
    seen, rows = set(), []
    for raw in doc["issues"]:
        row = {k: text(raw.get(k, "")) for k in TEXT}
        ensure(re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", row["id"]) and row["id"] not in seen
               and row["title"] and row["category"], "问题编号重复或缺少标题、分类。")
        seen.add(row["id"])
        if row["url"]:
            url = urlsplit(row["url"])
            ensure(url.scheme in ("http", "https") and url.hostname and not url.username,
                   "核对目标须为 HTTP 或 HTTPS 地址。")
        ensure(isinstance(raw.get("locations"), list) and raw["locations"], "缺少源文件与行号。")
        row["locations"] = [location(p) for p in raw["locations"]]
        row.update(progress(raw))
        rows.append(row)
    return {"review": review, "base": base, "issues": rows}


class ReviewStore:
    def __init__(self, directory):
        self.path = Path(directory)

    def _files(self):
        ensure(not self.path.is_symlink() and self.path.resolve() == self.path.absolute(), "清单目录异常。")
        return {p.stem: p for p in self.path.glob("*.json")
                if re.fullmatch("[a-f0-9]{24}", p.stem) and p.is_file() and not p.is_symlink()}

    def index(self):
        reports = []
        for key, path in self._files().items():
            data = json.loads(read(path))
            reports.append(dict(id=key, review=data["review"], base=data["base"],
                                count=len(data["issues"]), created=data["created"]))
        return sorted(reports, key=lambda r: r["created"], reverse=True)

    def get(self, key):
        files = self._files()
        ensure(key in files, "没有找到该审查清单。")
        buf = read(files[key])
        return dict(json.loads(buf), id=key, revision=digest(buf))

    def _write(self, key, doc):
        self.path.mkdir(parents=True, exist_ok=True)
        path = self.path / (key + ".json")
        ensure(not path.is_symlink(), "清单文件路径异常。")
        atomic_write(path, json.dumps(doc, ensure_ascii=False, indent=2) + "\n")
        return self.get(key)

    def add(self, raw):
        from datetime import datetime
        doc = validate(raw)
        key = digest(json.dumps([doc["review"], doc["base"]], ensure_ascii=False))[:24]
        files = self._files()
        ensure(key not in files, "该清单已存在。请切换到对应清单后导入进度，以保留已有批注。")
        doc.update(created=datetime.now().isoformat(timespec="seconds"), changes={})
        return self._write(key, doc)

    def save(self, body):
        key = body["id"]
        doc = self.get(key)
        ensure(doc.pop("revision") == body["revision"], "清单在其他窗口有更新，请先导出当前进度，再刷新合并。")
        doc.pop("id")
        ids = {x["id"] for x in doc["issues"]}
        changes = body["changes"]
        ensure(isinstance(changes, dict) and changes and set(changes) <= ids, "请指定有效的问题编号。")
        doc["changes"].update({k: progress(v) for k, v in changes.items()})
        return self._write(key, doc)
