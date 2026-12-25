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

    def op(self, version="v1", sha="a", extra=None):
        title = {"zh":"测试版","en":"Example"}
        data = dict(schema=1,id="trial",version=version,board=dict(id="sf32lb52-core_n4",
                    family="SF32LB52",model="Core-3p3",chip="SF32LB52BU56"),title=title,summary=title,
                    files=[dict(kind=k,id=k,title=title,summary=title,name=k+".zip",size=15,sha256=sha*64)
                           for k in ["firmware","asset"]])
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
