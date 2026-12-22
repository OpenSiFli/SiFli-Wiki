"""Rehearse changes on temporary guides, never on the user's Wiki."""
import base64
from io import BytesIO
import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from demos import CATEGORIES, DemoStore, ENTRIES, FIRMWARE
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
