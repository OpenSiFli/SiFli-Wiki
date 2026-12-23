"""Preview and save one chip edit across the selector and both Wiki guides."""
from datetime import datetime
import hashlib
import json
import secrets
import shutil
import subprocess

from links import BACKUP_ID, atomic_write, ensure, read


FILES = {
    "catalog": "scripts/chip-selector/catalog.json",
    "private": "AI-Doc/WikiAdmin/chip-private.json",
    "zh": "source/zh_CN/silicon/芯片型号指南.md",
    "en": "source/en/silicon/芯片型号指南.md",
    "html": "source/_static/芯片选型对比.html",
}
MANAGER = "scripts/chip-selector/manage.cjs"


def digest(value):
    data = json.dumps(value, ensure_ascii=False, sort_keys=True, allow_nan=False)
    return hashlib.sha256(data.encode("utf-8")).hexdigest()


def checked(path):
    ensure(path.resolve() == path and not path.is_symlink(), "选型文件或备份目录存在重定向，请检查路径。")
    return path


class ChipStore:
    def __init__(self, catalogue):
        self.root = catalogue.source.parent
        self.archive = catalogue.backups.absolute() / "chips"
        self.private_seen = False

    def path(self, key):
        return checked(self.root / FILES[key])

    def snapshot(self):
        # Keep BOM and CRLF bytes intact for version checks and undo.
        current = {key: read(self.path(key)) for key in FILES if key != "private"}
        private = self.path("private")
        if private.is_file():
            self.private_seen = True
            current["private"] = read(private)
        else:
            # A fresh checkout contains only the public catalog. Never silently
            # replace an existing workbench's missing local data with an empty set.
            ensure(not self.private_seen and not checked(self.archive).exists(),
                   "缺少工作台补充料号文件 chip-private.json，请先恢复原文件。")
            current["private"] = "{}\n"
        return current

    def preview_html(self):
        return self.path("html").read_bytes()

    def backup_path(self, key):
        ensure(isinstance(key, str) and BACKUP_ID.fullmatch(key), "未知选型备份。")
        return checked(checked(self.archive) / (key + ".json"))

    def index(self):
        current = self.snapshot()
        catalog = json.loads(current["catalog"].removeprefix("\ufeff"))
        private = json.loads(current["private"].removeprefix("\ufeff"))
        for product in catalog["products"]:
            product["orderingParts"].extend(private.get(product["id"], []))
        backups = []
        for path in sorted(checked(self.archive).glob("*.json"), reverse=True):
            if BACKUP_ID.fullmatch(path.stem) and not path.is_symlink() and path.is_file():
                rec = json.loads(read(self.backup_path(path.stem)))
                backups.append(dict(id=path.stem, label=path.stem[:15] + " · " + rec["summary"]))
        return dict(revision=digest(current), backups=backups,
                    **{key: catalog[key] for key in ("products", "peripherals", "settings", "presentation",
                                                      "categories", "version", "sources", "help")},
                    translations=catalog.get("translations", {}))

    def generate(self, op, before):
        data = dict(catalog=json.loads(before["catalog"].removeprefix("\ufeff")),
                    private=json.loads(before["private"].removeprefix("\ufeff")),
                    zh=before["zh"], en=before["en"], operation=op)
        node = shutil.which("node")
        ensure(node, "生成选型工具需要 Node.js，请安装后重启管理页。")
        ensure(checked(self.root / MANAGER).is_file(), "缺少芯片选型管理脚本。")
        try:
            proc = subprocess.run(
                [node, MANAGER], cwd=self.root, capture_output=True, timeout=20,
                input=json.dumps(data, ensure_ascii=False, allow_nan=False).encode("utf-8"),
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            result = json.loads(proc.stdout)
        except subprocess.TimeoutExpired as exc:
            raise ValueError("生成选型工具超时，文件未修改。") from exc
        except ValueError as exc:
            raise ValueError("选型工具生成失败，请检查芯片数据及生成脚本。") from exc
        if result.get("error"):
            raise ValueError(str(result["error"]))
        ensure(proc.returncode == 0, "选型工具生成失败，文件未修改。")
        after = {key: result[key] for key in FILES}
        # A private-only edit must never regenerate public files, even when an
        # existing page uses another line ending or the template was edited.
        for key in ("private", "catalog"):
            if json.loads(after[key]) == data[key]:
                after[key] = before[key]
        if after["catalog"] == before["catalog"]:
            for key in ("zh", "en", "html"):
                after[key] = before[key]
        return result["summary"], result["changes"], after

    def restore(self, key, revision):
        path = self.backup_path(key)
        ensure(path.is_file(), "选型备份不存在。")
        saved = json.loads(read(path))
        ensure(revision == saved["after"], "保存后文件已有其他改动，不能直接还原。")
        before = saved["before"]
        ensure(set(before) == set(FILES) and digest(before) == saved["revision"], "选型备份内容不完整。")
        changes = [dict(field=row["field"], before=row["after"], after=row["before"])
                   for row in saved["changes"]]
        return "还原 · " + saved["summary"], changes, before

    def plan(self, op):
        before = self.snapshot()
        revision = digest(before)
        ensure(op["revision"] == revision, "芯片数据或指南已变化，请刷新后重新预览。")
        if op["action"] == "restore":
            summary, changes, after = self.restore(op["backup"], revision)
        else:
            ensure(op["action"] in ("add", "edit", "delete", "configure", "addSeries", "deleteSeries"), "未知芯片操作。")
            summary, changes, after = self.generate(op, before)
        ensure(all(isinstance(v, str) and v.strip() for v in after.values()), "选型输出不完整。")
        changed = [key for key in FILES if before[key] != after[key]]
        fingerprint = digest([op, revision, after, summary, changes])
        return dict(fingerprint=fingerprint, summary=summary, changes=changes,
                    files=[FILES[k] for k in changed]), before, after

    def save(self, op, fingerprint):
        plan, before, after = self.plan(op)
        ensure(fingerprint == plan["fingerprint"], "预览已失效，请重新预览。")
        ensure(plan["files"], "内容已一致，无需保存。")
        ensure(self.snapshot() == before, "文件已变化，请刷新后重新预览。")
        # Materialize the empty baseline on the first confirmed save only.
        if not self.private_seen:
            with self.path("private").open("x", encoding="utf-8", newline="") as stream:
                stream.write(before["private"])
            self.private_seen = True
        key = datetime.now().strftime("%Y%m%d-%H%M%S-") + secrets.token_hex(4)
        backup = self.backup_path(key)
        backup.parent.mkdir(exist_ok=True, parents=True)
        ensure(not backup.exists(), "选型备份重名，请重试。")
        record = dict(summary=plan["summary"], changes=plan["changes"], before=before,
                      revision=op["revision"], after=digest(after))
        atomic_write(backup, json.dumps(record, ensure_ascii=False))
        written = []
        try:
            for name in FILES:
                if before[name] == after[name]:
                    continue
                path = self.path(name)
                ensure(read(path) == before[name], f"{FILES[name]} 已变化，已终止保存。")
                atomic_write(path, after[name])
                written.append(name)
            ensure(self.snapshot() == after, "保存过程中检测到其他改动。")
        except Exception:
            failed = []
            for name in reversed(written):
                try:
                    path = self.path(name)
                    ensure(read(path) == after[name], "文件已有其他改动。")
                    atomic_write(path, before[name])
                except (OSError, ValueError):
                    failed.append(FILES[name])
            if failed:
                raise ValueError(f"未能自动回滚 {'、'.join(failed)}，已保留选型备份 {key}。")
            backup.unlink(missing_ok=True)
            raise
        return dict(message="已保存 · " + plan["summary"], backup=key)
