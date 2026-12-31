"""Rehearse changes on temporary guides, never on the user's Wiki."""
import base64
from io import BytesIO
import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from demos import CATEGORIES, DemoStore, ENTRIES, FIRMWARE, SETTINGS
from links import Catalogue

class DemoRoundTrip(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        src = root / "source"
        for loc in ("zh_CN", "en"):
            page = src / loc / "demo/index.md"
            page.parent.mkdir(parents=True)
            page.write_bytes(b"\x60\x60\x60{toctree}\r\npower\r\n\x60\x60\x60\r\n")
        static = src / "_static/demo"
        static.mkdir(parents=True)
        (src / FIRMWARE).write_text('{"power": {}}\n',encoding="utf8")
        self.store = DemoStore(Catalogue(src, root/"backups"))
        self.snap = lambda: {p.relative_to(src):p.read_bytes() for p in src.rglob("*") if p.is_file()}

    def op(self, version="v1", sha="a", extra=None, asset_changes=None):
        title = {"zh":"测试版","en":"Example"}
        data = dict(schema=1,id="trial",version=version,board=dict(id="sf32lb52-core_n4",
                    family="SF32LB52",model="Core-3p3",chip="SF32LB52BU56"),title=title,summary=title,
                    files=[dict(kind=k,id=k,title=title,summary=title,name=k+".zip",size=15,sha256=sha*64)
                           for k in ["firmware","asset"]])
        if asset_changes:
            data["files"][1].update(asset_changes)
        blob = BytesIO()
        with zipfile.ZipFile(blob,"w") as z:
            z.writestr("demo.json",json.dumps(data))
            for lang in ["zh","en"]:
                z.writestr("guide."+lang+".md","# "+lang+"\n{{demo-resources}}")
            if extra:z.writestr(extra,b"x")
        return dict(kind="import",archive=base64.b64encode(blob.getvalue()).decode())

    def save(self, op):
        return self.store.save(op,self.store.plan(op)[0]["fingerprint"])["backup"]

    def setting_op(self, name="power", **changes):
        previous = self.store.index()["settings"][name]
        item = dict(previous, summary=dict(zh="说明\n第二行", en="Details"))
        item.update(changes)
        return dict(kind="settings", id=name, settings=item, previous=previous)

    def release_op(self, name="trial", **changes):
        versions = json.loads(self.store.current(FIRMWARE))[name]["firmware"]
        op = dict(kind="release", id=name, variant="firmware", version="v1", original="v1",
                  source="", manual="", first=False, previous=versions,
                  files={"sf32lb52-core_n4": dict(url="https://example.invalid/a.zip", sha256="a"*64)})
        op.update(changes)
        return op

    def test_settings_preview_save_and_undo(self):
        self.save(self.op())
        self.save(self.setting_op())
        before = self.snap()
        op = self.setting_op("trial", visible=False, heading=dict(zh="Demo 功能", en="Features"),
                             boardLinks={"sf32lb52-core_n4": "../board/core.html"},
                             source="https://example.invalid/source")
        self.assertEqual(list(self.store.plan(op)[2]), [SETTINGS])
        self.assertEqual(before, self.snap())
        backup = self.save(op)
        current = self.store.index()["settings"]
        self.assertEqual(current["trial"], op["settings"])
        self.assertTrue(current["power"]["visible"])
        self.assertRaises(ValueError, self.store.plan, op)
        self.assertEqual(self.store.plan(dict(op, previous=op["settings"]))[0]["changes"], [])
        self.save(dict(kind="undo", key=backup))
        self.assertEqual(before, self.snap())

    def test_settings_inherit_imported_description_and_follow_undo(self):
        imported = self.save(self.op())
        previous = self.store.index()["settings"]["trial"]
        self.assertEqual(previous["summary"], dict(zh="测试版", en="Example"))
        self.save(self.setting_op("trial", visible=False, summary=previous["summary"]))
        self.assertNotIn("summary", json.loads(self.store.current(SETTINGS))["trial"])
        self.save(self.setting_op())
        before = self.snap()
        undo = self.save(dict(kind="undo", key=imported))
        self.assertEqual(list(json.loads(self.store.current(SETTINGS))), ["power"])
        self.save(dict(kind="undo", key=undo))
        self.assertEqual(before, self.snap())

    def test_settings_validation_and_stale_preview(self):
        self.save(self.op())
        start = self.snap()
        invalid = [dict(visible=0), dict(heading=dict(zh="a"*61, en="ok")),
                   dict(heading=dict(zh="A\nB", en="ok")), dict(summary=dict(zh="说明", en="")),
                   dict(summary=dict(zh="说明", en="a"*501)), dict(summary=dict(zh="说明", en="<b>")),
                   dict(source="http://example.invalid"), dict(source="/board/guide"),
                   dict(boardLinks={"other": "/board/guide"}), dict(extra=True)]
        invalid += [dict(boardLinks={"sf32lb52-core_n4": value})
                    for value in ("//example.invalid", "http://example.invalid", "javascript:alert",
                                  "/%2Fexample.invalid", "/board/\\bad")]
        for value in invalid:
            with self.subTest(value=value), self.assertRaises(ValueError):
                self.store.plan(self.setting_op("trial", **value))
        self.assertEqual(start, self.snap())
        op = self.setting_op("trial")
        code = self.store.plan(op)[0]["fingerprint"]
        self.save(self.setting_op())
        self.assertRaises(ValueError, self.store.save, op, code)
        self.assertEqual(self.store.index()["settings"]["trial"], op["previous"])

    def test_invalid_settings_do_not_disable_resources_or_categories(self):
        self.store.path(SETTINGS).write_bytes(b"{broken")
        imported = self.save(self.op())
        index = self.store.index()
        self.assertIsNone(index["settings"])
        self.assertIn(SETTINGS, index["settingsError"])
        self.assertEqual(index["items"][0]["id"], "trial")
        self.save(self.category_op())
        self.save(dict(kind="undo", key=imported))
        self.assertEqual(self.store.current(SETTINGS), "{broken")

    def test_release_edit_create_rename_default_and_undo(self):
        self.save(self.op())
        start = self.snap()
        update = self.release_op(source="https://example.invalid/src", manual="https://example.invalid/doc")
        self.assertEqual(list(self.store.plan(update)[2]), [FIRMWARE])
        self.assertEqual(self.snap(), start)
        backup = self.save(update)
        self.assertRaises(ValueError, self.store.plan, update)
        self.assertEqual(self.store.index()["items"][0]["files"][0]["url"], "https://example.invalid/a.zip")
        self.assertEqual(self.release_op()["previous"][0]["source"], update["source"])
        second = self.save(self.release_op(version="v2", original=""))
        self.assertRaises(ValueError, self.store.plan, self.release_op(version="v2", original=""))
        self.assertRaises(ValueError, self.store.plan, self.release_op(version="v1", original="v2"))
        third = self.save(self.release_op(version="v3", original="v2", first=True))
        self.assertEqual([r["version"] for r in self.release_op()["previous"]], ["v3", "v1"])
        self.assertEqual(self.store.index()["items"][0]["version"], "v1")
        for key in [third, second, backup]:
            self.save(dict(kind="undo", key=key))
        self.assertEqual(self.snap(), start)

    def test_release_preserves_import_identity_and_checks_boards_links(self):
        self.save(self.op())
        start = self.snap()
        invalid = [dict(version="renamed"), dict(source="http://example.invalid/source"),
                   dict(manual="//example.invalid"), dict(variant="unknown"), dict(previous=[]),
                   dict(original="", version="v2", files={"other": dict(url="", sha256="")}),
                   dict(original="", version="v2/invalid")]
        invalid += [dict(files={"sf32lb52-core_n4": dict(url=address, sha256=sha)})
                    for address, sha in [("https://example.invalid/b", "b"*64), ("", "a"*64),
                                         ("http://example.invalid/b", "a"*64)]]
        for value in invalid:
            with self.subTest(value=value), self.assertRaises(ValueError):
                self.store.plan(self.release_op(**value))
        self.assertEqual(self.snap(), start)

    def test_metadata_pending_reimport_edit_and_undo(self):
        op = dict(self.op(), packageModifiedAt="2026-12-30T12:00:00.000Z")
        self.save(op)
        self.assertEqual(self.store.index()["items"][0]["generatedAt"], op["packageModifiedAt"])
        before = self.snap()
        meta = dict(versionLabel="长录音", uploadedAt="2026-12-31T10:19:07+08:00", generatedAt="2026-12-30")
        edit = self.release_op(**meta, files={"sf32lb52-core_n4": dict(url="", sha256="a"*64)})
        self.assertEqual(set(self.store.plan(edit)[2]), {ENTRIES, FIRMWARE})
        self.assertEqual(self.snap(), before)
        backup = self.save(edit)
        self.assertFalse(self.store.index()["items"][0]["files"][0]["url"])
        for key, value in meta.items():
            self.assertEqual(self.store.index()["items"][0][key], value)
            self.assertEqual(self.release_op()["previous"][0][key], value)
        self.assertFalse(self.store.plan(op)[0]["changes"])
        self.save(dict(kind="undo", key=backup))
        self.assertEqual(self.snap(), before)

    def test_bad_dates_and_labels_rejected(self):
        self.save(self.op())
        before = self.snap()
        for fields in [dict(versionLabel="<x>"), dict(generatedAt="2026-02-30"),
                       dict(uploadedAt="20261231"), dict(uploadedAt="2026-12-31T12:00+00:90")]:
            with self.subTest(fields=fields), self.assertRaises(ValueError):
                self.store.plan(self.release_op(**fields))
        self.assertEqual(self.snap(), before)

    def test_rollback_pins_dated_version_until_next_import(self):
        self.save(dict(self.op(), packageModifiedAt="2026-12-18"))
        self.save(dict(self.op(version="v2", sha="b"), packageModifiedAt="2026-12-31"))
        self.save(dict(kind="activate", id="trial", version="v1"))
        self.assertTrue(self.release_op()["previous"][0]["preferred"])
        self.save(self.op(version="v3", sha="c"))
        self.assertFalse(any(r.get("preferred") for r in self.release_op()["previous"]))

    def test_builtin_version_retains_boards_and_rechecks_preview(self):
        source = "https://example.invalid/sdk"
        boards = {"sf32lb52-core_n4": {}, "sf32lb52-core_n16r16": {}}
        fw = dict(power={"firmware": [dict(version="v1", source=source, files=boards)]})
        self.store.path(FIRMWARE).write_text(json.dumps(fw), encoding="utf8")
        op = self.release_op("power", version="v2", source=source)
        self.assertRaises(ValueError, self.store.plan, op)
        op["files"]["sf32lb52-core_n16r16"] = dict(url="", sha256="")
        code = self.store.plan(op)[0]["fingerprint"]
        self.save(self.op())
        self.assertRaises(ValueError, self.store.save, op, code)
        self.save(op)
        record = self.release_op("power")["previous"][0]
        self.assertEqual(record["version"], "v2")
        self.assertEqual(record["source"], source)
        self.assertEqual(record["files"]["sf32lb52-core_n16r16"], {})
        self.assertEqual(record["files"]["sf32lb52-core_n4"], op["files"]["sf32lb52-core_n4"])

    def category_op(self):
        return dict(kind="categories", categories=dict(
            functions=[dict(id="performance", title=dict(zh="性能测试", en="Performance"),
                            children=[dict(id="power-test", title=dict(zh="功耗测试", en="Power"))])],
            assignments={"power": "power-test"},
            series=[dict(id="lb52", title=dict(zh="52 系列", en="52 Series"), families=["SF32LB52"])]))

    def test_categories_cover_all_demos_and_only_change_navigation(self):
        fw = {"power": {}, "core-power": {"standby": [
            {"files": {"sf32lb57-core_n1": {}, "sf32lb52-core_n4": {}}},
            {"files": {"sf32lb52-core_n4": {}}}]}}
        self.store.path(FIRMWARE).write_text(json.dumps(fw), encoding="utf8")
        self.save(self.op())
        start = self.snap()
        index = self.store.index()
        self.assertEqual(index["categories"], dict(functions=[], assignments={}, series=[]))
        self.assertEqual(index["categoryDemos"], [
            dict(id="power", title="52 平台功耗测试", families=[]),
            dict(id="core-power", title="52 / 57 Core 低功耗", families=["SF32LB52", "SF32LB57"]),
            dict(id="trial", title="测试版", families=["SF32LB52"])])
        op = self.category_op()
        op["categories"]["assignments"]["trial"] = "performance"
        preview = self.store.plan(op)[0]
        self.assertEqual([change["path"] for change in preview["changes"]], [CATEGORIES])
        self.assertEqual(start, self.snap())
        backup = self.save(op)
        self.assertEqual(self.store.index()["categories"], op["categories"])
        self.assertEqual(self.store.plan(op)[0]["changes"], [])
        self.assertEqual({k:v for k,v in self.snap().items() if k != Path(CATEGORIES)}, start)
        self.save(dict(kind="undo", key=backup))
        self.assertEqual(start, self.snap())

    def test_category_checks(self):
        start = self.snap()
        invalid = [
            lambda c: c["assignments"].update(missing="performance"),
            lambda c: c["assignments"].update(power="missing"),
            lambda c: c["functions"][0]["children"][0].update(id="performance"),
            lambda c: c["functions"][0]["children"][0].update(children=[]),
            lambda c: c["functions"][0]["title"].update(zh="<b>"),
            lambda c: c["functions"][0]["title"].update(en=" "),
            lambda c: c["functions"].append(dict(id="new", title=dict(zh="新增", en="performance"), children=[])),
            lambda c: c["series"][0].update(families=[]),
            lambda c: c["series"][0].update(families=["SF32LB52-core"]),
            lambda c: c["series"].append(dict(id="dup", title=dict(zh="重复", en="Copy"), families=["SF32LB52"])),
        ]
        for mutation in invalid:
            op = self.category_op()
            mutation(op["categories"])
            with self.subTest(op=op), self.assertRaises(ValueError):
                self.store.plan(op)
        self.assertEqual(start, self.snap())

    def test_categories_reject_stale_preview(self):
        op = self.category_op()
        code = self.store.plan(op)[0]["fingerprint"]
        self.save(self.op())
        self.assertRaises(ValueError, self.store.save, op, code)
        code = self.store.plan(op)[0]["fingerprint"]
        self.store.path(CATEGORIES).write_bytes(b"{}\n")
        self.assertRaises(ValueError, self.store.save, op, code)
        self.assertEqual(self.store.current(CATEGORIES), "{}\n")

    def test_undo_import_also_removes_its_assignment(self):
        imported = self.save(self.op())
        op = self.category_op()
        op["categories"]["assignments"]["trial"] = "performance"
        self.save(op)
        before = self.snap()
        undo = dict(kind="undo", key=imported)
        self.assertIn(CATEGORIES, self.store.plan(undo)[2])
        backup = self.save(undo)
        self.assertEqual(self.store.index()["categories"]["assignments"], {"power": "power-test"})
        self.save(dict(kind="undo", key=backup))
        self.assertEqual(before, self.snap())

    def test_invalid_categories_do_not_disable_resource_management(self):
        self.store.path(CATEGORIES).write_bytes(b"{broken")
        imported = self.save(self.op())
        index = self.store.index()
        self.assertIsNone(index["categories"])
        self.assertIn(CATEGORIES, index["categoryError"])
        self.assertEqual(index["items"][0]["id"], "trial")
        update = dict(kind="urls", id="trial", urls={"firmware": "https://example.invalid/fw", "asset": ""})
        backup = self.save(update)
        self.save(dict(kind="undo", key=backup))
        self.save(dict(kind="undo", key=imported))
        self.assertEqual(self.store.current(CATEGORIES), "{broken")

    def test_preserve_partial_urls_and_undo(self):
        start=self.snap()
        first=self.save(self.op())
        after=self.snap()
        second=self.save(dict(kind="urls",id="trial",urls={"firmware":"https://example.invalid/firmware.zip","asset":""}))
        self.assertEqual([],self.store.plan(self.op())[0]["changes"])
        self.assertRaises(ValueError,self.store.plan,dict(kind="undo",key=first))
        self.save(dict(kind="undo",key=second))
        self.assertEqual(self.snap(),after)
        self.save(dict(kind="undo",key=first))
        self.assertEqual(self.snap(),start)

    def test_preserve_old_version_and_protect_changes(self):
        self.save(self.op())
        self.assertRaises(ValueError,self.store.plan,self.op(sha="b"))
        self.save(self.op(version="v2",sha="b"))
        versions=json.loads(self.store.current(FIRMWARE))["trial"]["firmware"]
        self.assertEqual([r["version"] for r in versions],["v2","v1"])
        op=self.op(version="v3")
        code=self.store.plan(op)[0]["fingerprint"]
        guide=self.store.path("en/demo/trial.md")
        guide.write_text("manual edit",encoding="utf8")
        self.assertRaises(ValueError,self.store.save,op,code)
        self.assertEqual(guide.read_text(),"manual edit")

    def test_check_bundle_and_links_before_mutation(self):
        start=self.snap()
        self.assertRaises(ValueError,self.store.plan,self.op(extra="../private.wav"))
        self.assertEqual(self.snap(),start)
        self.save(self.op())
        self.assertRaises(ValueError,self.store.plan,dict(kind="urls",id="trial",urls={"firmware":"http://example.invalid/fw","asset":""}))
        self.assertEqual(len(json.loads(self.store.current(ENTRIES))),1)

    def urls(self, version, prefix):
        return dict(kind="urls", id="trial", version=version, urls={
            k: f"https://example.invalid/{prefix}/{k}.zip" for k in ["firmware", "asset"]})

    def test_keep_activate_and_reactivate_guides_with_their_own_links(self):
        self.save(self.op())
        self.save(self.urls("v1", "one"))
        guides = {loc: self.store.path(f"{loc}/demo/trial.md") for loc in ["zh_CN", "en"]}
        for loc, path in guides.items():
            path.write_bytes(f"# {loc} v1\r\n".encode())
        self.save(self.setting_op("trial", visible=False))
        op = self.op(version="v2", sha="b")
        before = self.snap()
        result = self.store.plan(op)[0]
        change = result["upgrade"]
        self.assertEqual((change["current"], change["incoming"]), ("v1", "v2"))
        self.assertEqual((change["policy"], change["retained"], change["removed"]), ("keep", ["v1"], []))
        self.assertEqual(change["beforeFiles"][1]["url"], "https://example.invalid/one/asset.zip")
        self.assertEqual([f["url"] for f in result["files"]], ["", ""])
        self.assertEqual(before, self.snap())
        self.save(op)
        self.assertEqual(self.store.plan(op)[0]["changes"], [])
        self.save(self.urls("v2", "two"))
        self.save(self.urls("v1", "one-new"))
        entry = self.store.index()["items"][0]
        archived = entry["history"][0]
        self.assertEqual([f["url"] for f in entry["files"]], list(self.urls("v2", "two")["urls"].values()))
        self.assertEqual([f["url"] for f in archived["files"]], list(self.urls("v1", "one-new")["urls"].values()))
        self.assertRegex(archived["guide"], r"^trial\.v-[a-f0-9]{16}$")
        self.assertEqual(self.store.plan(op)[0]["changes"], [])
        self.assertRaises(ValueError, self.store.plan, self.op())
        self.assertRaises(ValueError, self.store.plan, self.urls("missing", "bad"))
        self.assertRaises(ValueError, self.store.plan, self.release_op(version="unbound"))
        for loc in guides:
            content = self.store.current(f"{loc}/demo/{archived['guide']}.md")
            self.assertIn("orphan: true", content)
            self.assertTrue(content.endswith(f"# {loc} v1\r\n"))
        upgraded = self.snap()
        activate = dict(kind="activate", id="trial", version="v1")
        key = self.save(activate)
        old = self.store.index()["items"][0]
        self.assertEqual(old["version"], "v1")
        self.assertEqual(old["files"], archived["files"])
        self.assertEqual(old["history"][0]["files"], entry["files"])
        self.assertEqual(self.release_op()["previous"][0]["version"], "v1")
        self.assertFalse(self.store.index()["settings"]["trial"]["visible"])
        for loc, path in guides.items():
            self.assertEqual(path.read_bytes(), f"# {loc} v1\r\n".encode())
        self.save(dict(kind="undo", key=key))
        self.assertEqual(self.snap(), upgraded)
        self.save(activate)
        self.save(dict(activate, version="v2"))
        self.assertEqual(self.snap(), upgraded)

    def test_delete_only_selected_history_requires_confirmation_and_fresh_preview(self):
        for version, char in [("v1", "a"), ("v2", "b"), ("v3", "c")]:
            self.save(self.op(version=version, sha=char))
        op = dict(kind="deleteVersion", id="trial", version="v2")
        preview = self.store.plan(op)[0]
        self.assertEqual(preview["upgrade"]["confirm"], "v2")
        self.assertEqual(preview["upgrade"]["removed"], ["v2"])
        self.assertEqual(preview["upgrade"]["retained"], ["v1"])
        self.assertEqual(preview["upgrade"]["beforeFiles"][0]["sha256"], "b"*64)
        self.assertEqual(preview["files"][0]["sha256"], "c"*64)
        before = self.snap()
        for value in (None, "v1", "v2 ", "V2", "v3"):
            self.assertRaises(ValueError, self.save, dict(op, confirm=value))
        for kind in ("activate", "deleteVersion"):
            for version in ("v3", "missing"):
                self.assertRaises(ValueError, self.store.plan, dict(op, kind=kind, version=version))
        self.assertEqual(before, self.snap())
        guide = self.store.index()["items"][0]["history"][0]["guide"]
        path = self.store.path(f"en/demo/{guide}.md")
        path.write_bytes(path.read_bytes() + b"updated\n")
        op["confirm"] = "v2"
        self.assertRaises(ValueError, self.store.save, op, preview["fingerprint"])
        before = self.snap()
        key = self.save(op)
        self.assertFalse(path.exists())
        self.assertEqual([r["version"] for r in self.release_op()["previous"]], ["v3", "v1"])
        self.assertEqual([r["version"] for r in self.store.index()["items"][0]["history"]], ["v1"])
        self.save(dict(kind="undo", key=key))
        self.assertEqual(self.snap(), before)

    def test_replace_imported_only_preserves_other_boards_and_manual_releases(self):
        self.save(self.op())
        self.save(self.urls("v1", "one"))
        self.save(self.release_op(original="", version="manual"))
        self.save(self.op(version="v2", sha="b"))
        data = json.loads(self.store.current(FIRMWARE))
        other = {"sf32lb52-core_n16r16": {"url": "https://example.invalid/another.zip"}}
        data["trial"]["firmware"][1]["files"].update(other)
        self.store.path(FIRMWARE).write_text(json.dumps(data), encoding="utf8")
        op = dict(self.op(version="v3", sha="c"), policy="replace")
        before = self.snap()
        change = self.store.plan(op)[0]["upgrade"]
        self.assertEqual(change["removed"], ["v2", "v1"])
        self.assertEqual(change["confirm"], "v2")
        self.assertEqual(change["retained"], [])
        self.assertRaises(ValueError, self.save, op)
        self.assertRaises(ValueError, self.save, dict(op, confirm="v1"))
        self.assertRaises(ValueError, self.store.plan, dict(op, policy="bad"))
        self.assertRaises(ValueError, self.store.plan, self.op("manual"))
        self.assertEqual(self.snap(), before)
        key = self.save(dict(op, confirm="v2"))
        self.assertEqual(self.store.index()["items"][0]["history"], [])
        self.assertFalse(any(".v-" in p.name for p in self.snap()))
        versions = self.release_op()["previous"]
        self.assertEqual([r["version"] for r in versions], ["v3", "v1", "manual"])
        self.assertEqual(versions[1]["files"], other)
        self.assertEqual(self.store.plan(op)[0]["changes"], [])
        self.save(dict(kind="undo", key=key))
        self.assertEqual(self.snap(), before)

    def test_protect_attachments_archive_collisions_and_exact_hash_reuse(self):
        self.save(self.op())
        self.save(self.urls("v1", "one"))
        for changes in (dict(size=16), dict(sha256="b"*64), dict(name="other.zip")):
            self.assertRaises(ValueError, self.store.plan, self.op(asset_changes=changes))
        unchanged = self.op(version="v2")
        self.assertEqual([f["url"] for f in self.store.plan(unchanged)[0]["files"]],
                         list(self.urls("v1", "one")["urls"].values()))
        path = next(p for p in self.store.plan(unchanged)[2] if ".v-" in p)
        self.store.path(path).write_bytes(b"manual guide")
        self.assertRaises(ValueError, self.store.plan, unchanged)
        self.assertEqual(self.store.current(path), "manual guide")

    def test_incomplete_version_write_rolls_back_both_languages(self):
        self.save(self.op())
        before = self.snap()
        write = self.store.write
        def interrupted(path, value):
            if path == ENTRIES:
                raise OSError("simulated write failure")
            write(path, value)
        self.addCleanup(setattr, self.store, "write", write)
        self.store.write = interrupted
        self.assertRaises(OSError, self.save, self.op("v2", "b"))
        self.assertEqual(self.snap(), before)
        self.assertEqual(len(self.store.index()["history"]), 1)

    def test_same_version_cannot_silently_replace_guides_or_metadata(self):
        self.save(self.op())
        before = self.snap()
        op = self.op()
        def replace_guide(encoded, lang, marker):
            data = base64.b64decode(encoded)
            dest = BytesIO()
            with zipfile.ZipFile(BytesIO(data)) as source, zipfile.ZipFile(dest, "w") as result:
                for name in source.namelist():
                    body = source.read(name)
                    if name == f"guide.{lang}.md":
                        body += marker
                    result.writestr(name, body)
            op["archive"] = base64.b64encode(dest.getvalue()).decode()
        replace_guide(op["archive"], "en", "\nChanged under same version".encode())
        with self.assertRaises(ValueError):
            self.store.plan(op)
        self.assertEqual(before, self.snap())
        altered = self.op()
        def replace_meta():
            data = base64.b64decode(altered["archive"])
            dest=BytesIO()
            with zipfile.ZipFile(BytesIO(data)) as source, zipfile.ZipFile(dest, "w") as result:
                for name in source.namelist():
                    body=source.read(name)
                    if name=="demo.json":
                        manifest=json.loads(body)
                        manifest["summary"]["zh"]="新的说明"
                        body=json.dumps(manifest).encode()
                    result.writestr(name,body)
            altered["archive"]=base64.b64encode(dest.getvalue()).decode()
        replace_meta()
        with self.assertRaises(ValueError):
            self.store.plan(altered)
        self.assertEqual(before,self.snap())

    def test_same_version_cannot_silently_change_asset_title(self):
        self.save(self.op())
        before=self.snap()
        op=self.op()
        raw=base64.b64decode(op["archive"])
        changed=BytesIO()
        with zipfile.ZipFile(BytesIO(raw)) as source, zipfile.ZipFile(changed,"w") as target:
            for name in source.namelist():
                content=source.read(name)
                if name=="demo.json":
                    metadata=json.loads(content)
                    metadata["files"][1]["title"]["zh"]="改过的附件"
                    content=json.dumps(metadata).encode()
                target.writestr(name,content)
        op["archive"]=base64.b64encode(changed.getvalue()).decode()
        with self.assertRaises(ValueError):
            self.store.plan(op)
        self.assertEqual(before,self.snap())

    def test_archived_import_cannot_become_default_without_activation(self):
        self.save(self.op())
        self.save(self.op(version="v2", sha="b"))
        op = self.release_op(version="v1", original="v1", first=True)
        with self.assertRaises(ValueError):
            self.store.plan(op)
        self.assertEqual([x["version"] for x in self.release_op()["previous"]], ["v2", "v1"])
        self.assertEqual(self.store.index()["items"][0]["version"], "v2")
        backup = self.save(dict(kind="activate", id="trial", version="v1"))
        self.assertEqual([x["version"] for x in self.release_op()["previous"]], ["v1", "v2"])
        self.assertEqual(self.store.index()["items"][0]["version"], "v1")
        self.save(dict(kind="undo", key=backup))
