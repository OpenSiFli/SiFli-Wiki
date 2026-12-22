"""Rehearse changes on temporary guides, never on the user's Wiki."""
import base64
from io import BytesIO
import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from demos import DemoStore, ENTRIES, FIRMWARE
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
