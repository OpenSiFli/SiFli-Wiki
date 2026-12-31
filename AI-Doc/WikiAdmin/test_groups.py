"""Integration checks for multi-file edits. No project sources or live servers are used."""

import json
import socket
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

import admin
import links
import preview_site
from links import Catalogue, FIRMWARE, TOOLS, canonical_external, checked_url, read, target_key
from preview_site import PreviewSite, LOCATOR


ZH = "zh_CN/start.md"
EN = "en/start.md"
INDEX = "_extra/data/downloads.json"
OLD = "https://downloads.example/docs/DS1001-EN%20%20V1p0.pdf"
NEW = OLD.replace("V1p0", "V1p1")
ZIP = "https://downloads.example/tools/D/D_latest.7z"
NEXT = ZIP.replace("latest", "3.0")


class LinkGroups(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.source = self.root / "source"
        self.original = {
            ZH: "\ufeff# 主页\r\n## 下载\r\n[手册](" + OLD + ") [备用](" + OLD + ")\r\n"
                "<!-- [不改](" + OLD + ") -->\r\n![图片](" + OLD + ")\r\n[工具](" + ZIP + ")\r\n",
            EN: "# Start\n[Manual](" + OLD + ")\n[Tool](" + ZIP + ")\n",
            "en/more.rst": "Tools\n=====\n.. grid-item-card:: Tool\n    :link: " + ZIP + "\n",
            "zh_CN/hidden.md": "# 未发布\n[说明](" + OLD + ")\n",
            "zh_CN/conf.py": "exclude_patterns = ['hidden.md']\nraise Exception('do not run')\n",
            "zh_CN/home.md": "# 卡片\n\x60\x60\x60{grid-item-card} 页面\n:link: " + ZIP + "\n\x60\x60\x60\n[unused]: " + OLD + "\n",
            INDEX: json.dumps({"downloads": [
                {"title": "A V1p0", "url": OLD}, {"title": "Keep V1p0", "url": NEW} ]}, indent=2),
            TOOLS: json.dumps({"schema_version": "1.0", "last_updated": "2026-12-10",
                 "tools": [{"name": "Demo", "id": "D", "url_prefixes": ["https://downloads.example/tools/D/"],
                 "versions": [{"version": "2", "date": "--", "url": ZIP},
                              {"version": "1", "date": "2025", "url": ZIP.replace("latest","1")}]}]}, indent=2),
            FIRMWARE: json.dumps({"power":{"bt":[{"version":"v1","source":OLD,
                       "files":{"n1":{"url":ZIP,"sha256":"a"*64},"n2":{}}}]}},indent=2)+"\r\n",
        }
        for name, text in self.original.items():
            path = self.source / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(text.encode())
        self.store = Catalogue(self.source, self.root / "backups")
        self.index = self.store.index()

    def refs(self, url, *pages):
        return [r for r in self.index["links"] if r["url"]==url and (not pages or r["page"] in pages)]

    def op(self, old, new, *pages):
        refs = self.refs(old, *pages)
        return dict(action="bulk", key=refs[0]["key"], url=new, ids=[r["id"] for r in refs],
                    revision=self.index["pages"])

    def commit(self, op):
        p = self.store.plan(op)[0]
        return self.store.save(op, p["fingerprint"])

    def test_group_scope_restore_and_title_isolation(self):
        op = self.op(OLD, NEW, ZH, EN, INDEX)
        p, before, after = self.store.plan(op)
        self.assertEqual(set(after), {ZH, EN, INDEX})
        self.assertEqual(after[ZH], self.original[ZH].replace(OLD, NEW, 2))
        self.assertIn("4 处", p["title"])
        self.assertEqual(before[ZH], read(self.source / ZH))
        self.assertEqual([x["title"] for x in json.loads(after[INDEX])["downloads"]], ["A V1p1", "Keep V1p0"])
        saved = self.commit(op)
        self.assertEqual(saved["count"], 3)
        self.assertEqual(read(self.source / "zh_CN/hidden.md"), self.original["zh_CN/hidden.md"])
        self.commit(dict(action="restore",id=saved["id"]))
        for name, text in self.original.items():
            self.assertEqual(read(self.source / name), text, name)

    def test_standalone_indexes_remain_grouped_and_editable(self):
        files = ["_extra/data/products.json", "_extra/llms-products.txt", "_extra/llms.txt"]
        dest = "https://wiki.sifli.com/docs/product-index.html"
        for name in files:
            body = json.dumps({"chinese": dest}) if name.endswith(".json") else "- Chinese: " + dest
            (self.source / name).write_text(body, encoding="utf-8")
        self.index = self.store.index()
        refs = self.refs(dest)
        self.assertEqual({r["page"] for r in refs}, set(files))
        self.assertTrue(all(r["kind"] == "mirror" and r["key"] == dest for r in refs))
        new = dest + "#products"
        preview, _, after = self.store.plan(self.op(dest, new))
        self.assertEqual(set(after), set(files))
        self.assertTrue(all(new in s for s in after.values()))
        self.assertIn("3 处", preview["title"])

    def test_multiple_formats_and_hash_removal(self):
        op = self.op(ZIP,NEXT)
        preview, _, after = self.store.plan(op)
        self.assertEqual(set(after), {ZH, EN, TOOLS, FIRMWARE, "zh_CN/home.md", "en/more.rst"})
        self.assertEqual(json.loads(after[FIRMWARE])["power"]["bt"][0]["files"]["n1"], {"url":NEXT})
        self.assertIn("校验", preview["alerts"][0])
        self.assertIn(":link: "+NEXT,after["zh_CN/home.md"])
        self.assertIn(":link: "+NEXT,after["en/more.rst"])
        self.assertTrue(after[FIRMWARE].endswith("}\r\n"))
        self.assertNotIn("\r\n",after[FIRMWARE][:-2])
        self.assertIn('"sha256": "'+'b'*64, self.store.plan(dict(op,sha256="B"*64))[2][FIRMWARE])
        with self.assertRaises(ValueError):
            self.store.plan(dict(op,sha256="bad"))

    def test_do_not_overwrite_after_preview(self):
        op = self.op(OLD,NEW,ZH,EN)
        p = self.store.plan(op)[0]
        (self.source / EN).write_bytes(b"# changed independently")
        with self.assertRaises(ValueError):
            self.store.save(op, p["fingerprint"])
        self.assertEqual(read(self.source / ZH),self.original[ZH])
        self.assertEqual(read(self.source / EN),"# changed independently")

    def test_partial_write_failure_rolls_back(self):
        real = links.atomic_write
        def fail(path, value):
            if path == self.source / ZH:
                raise OSError("file in use")
            real(path, value)
        with patch.object(links,"atomic_write",side_effect=fail), self.assertRaises(OSError):
            self.commit(self.op(OLD,NEW,EN,ZH))
        self.assertEqual(read(self.source / EN), self.original[EN])
        self.assertEqual(read(self.source / ZH), self.original[ZH])

    def test_scope_validation(self):
        op = self.op(OLD,NEW,ZH,EN)
        for ids in ([],["unknown"],op["ids"]*2,op["ids"]+[self.refs(ZIP)[0]["id"]]):
            with self.subTest(ids=ids), self.assertRaises(ValueError):
                self.store.plan(dict(op,ids=ids))
        with self.assertRaises(ValueError):
            self.store.plan(dict(op,url="../index.md"))
        p = self.store.plan(dict(op,url=NEW.replace("DS1001","DS1002")))[0]
        self.assertTrue(any("编号" in a for a in p["alerts"]))

    def test_bulk_one_occurrence_on_same_line_and_mirror(self):
        op = self.op(OLD, NEW, ZH, INDEX)
        page = self.refs(OLD, ZH)[0]
        self.assertEqual(page["lines"], [3, 3])
        op["ids"] = [page["id"] + ":1", self.refs(OLD, INDEX)[0]["id"]]
        preview, _, after = self.store.plan(op)
        self.assertIn("2 处", preview["title"])
        self.assertEqual(after[ZH], self.original[ZH].replace("[备用](" + OLD, "[备用](" + NEW))
        self.assertIn("A V1p1", after[INDEX])
        self.assertEqual(self.original[ZH], read(self.source / ZH))
        with self.assertRaises(ValueError):
            self.store.save(dict(op, ids=[page["id"]]), preview["fingerprint"])
        saved = self.store.save(op, preview["fingerprint"])
        self.assertEqual(read(self.source / ZH), after[ZH])
        self.commit(dict(action="restore", id=saved["id"]))
        self.assertEqual(self.original[ZH], read(self.source / ZH))

    def test_bulk_scoped_positions_and_stale_revision(self):
        entry = "[用户手册](" + OLD + ")"
        html = '<a href="' + OLD + '">用户手册</a>'
        original = html + " " + entry + " " + entry + "\r\n" + entry
        (self.source / ZH).write_bytes(original.encode())
        self.index = self.store.index()
        op = self.op(OLD, NEW, ZH)
        base = op["ids"][0]
        op["ids"] = [base + ":3", base + ":1"]
        preview, _, after = self.store.plan(op)
        changed = entry.replace(OLD, NEW)
        self.assertIn("2 处", preview["title"])
        self.assertEqual(after[ZH], html + " " + changed + " " + entry + "\r\n" + changed)
        with self.assertRaises(ValueError):
            self.store.save(dict(op, ids=[base + ":0", base + ":1"]), preview["fingerprint"])
        (self.source / ZH).write_bytes(("# 标题\n" + original).encode())
        with self.assertRaises(ValueError):
            self.store.save(op, preview["fingerprint"])

    def test_bulk_reject_invalid_occurrences(self):
        op = self.op(OLD, NEW, ZH)
        base = op["ids"][0]
        bad = [[base + s] for s in (":", ":01", ":-1", ":+1", ":2", ":0:1", ":1.0", ":0 ")]
        bad += [[base + ":0", base + ":0"], [base + ":1", base], [base, base + ":0"], [[]], [None]]
        bad += [[self.refs(OLD, name)[0]["id"] + ":0"] for name in (EN, INDEX, FIRMWARE)]
        for ids in bad:
            with self.subTest(ids=ids), self.assertRaises(ValueError):
                self.store.plan(dict(op, ids=ids))
        tool = self.op(ZIP, NEXT, TOOLS)
        with self.assertRaises(ValueError):
            self.store.plan(dict(tool, ids=[tool["ids"][0] + ":0"]))

    def test_module_datasheet_version_before_language_suffix(self):
        base = "https://downloads.sifli.com/docs/Datasheet/"
        for series, rev in (("56", "0.3"), ("58", "0.1")):
            code = f"DS{series}02"
            url = f"{base}{series}-Mod/{code}-SF32LB{series}-MOD-Datasheet-V{rev}-EN.pdf"
            self.assertEqual(links.manual_info(url + "?download=1#page=3"), (code, "英文", rev))
            alerts = []
            links.check_manual_change(url, url.replace(rev, "0.10"), alerts)
            self.assertEqual(alerts, [])
            links.check_manual_change(url, url.replace(rev, "0.0"), alerts)
            self.assertIn("回退", alerts.pop())
            links.check_manual_change(url, url.replace(code, "DS5203"), alerts)
            self.assertIn("编号或语言", alerts.pop())
            cn = f"{base}{code}-模组技术规格书%20V{rev.replace('.', 'p')}.pdf"
            self.assertEqual(links.manual_info(cn), (code, "中文", rev.replace(".", "p")))
            links.check_manual_change(url, cn, alerts)
            self.assertIn("编号或语言", alerts.pop())

    def test_manual_kind_warning_only_for_selected_links(self):
        old = "https://wiki.sifli.com/docs/product-index.html"
        for lang, labels in [(ZH, ["芯片规格书", "用户手册", "芯片简介"]),
                             (EN, ["Chip Datasheet", "User Manual", "Chip Introduction"])]:
            original = "\n".join(f"- [SF32LB57x {label}]({old})" for label in labels)
            (self.source / lang).write_bytes(original.encode())
            self.index = self.store.index()
            op = self.op(old, NEW, lang)
            preview, _, after = self.store.plan(op)
            self.assertEqual(after[lang], original.replace(old, NEW))
            self.assertEqual(len(preview["alerts"]), 2)
            for line, expected in ((2, "UM"), (3, "PB")):
                alert = preview["alerts"][line - 2]
                for value in (lang, f"第 {line} 行", labels[line - 1], expected, "DS1001"):
                    self.assertIn(value, alert)
            base = op["ids"][0]
            ds_only = dict(op, ids=[base + ":0"])
            self.assertEqual(self.store.plan(ds_only)[0]["alerts"], [])
            for kind in ["UM", "PB"]:
                other = dict(ds_only, url=NEW.replace("DS", kind))
                alert, = self.store.plan(other)[0]["alerts"]
                self.assertIn("DS", alert)
                self.assertIn("第 1 行", alert)

    def test_hidden_and_definition_only(self):
        self.assertTrue(self.refs(OLD,"zh_CN/hidden.md")[0]["excluded"])
        self.assertTrue(self.refs(OLD,"zh_CN/home.md")[0]["definitionOnly"])
        self.assertEqual(self.refs(ZIP,"zh_CN/home.md")[0]["label"],"页面")

    def test_tool_version_and_scoped_propagation(self):
        op = dict(action="tool", tool="D", version="3", original="2", date="2026", url=NEXT, first=True,
                  related=[self.refs(ZIP,EN)[0]["id"]],revision=self.index["pages"])
        p, _, after = self.store.plan(op)
        self.assertEqual(set(after),{EN,TOOLS})
        self.assertIn(NEXT,after[EN])
        entries = json.loads(after[TOOLS])["tools"][0]["versions"]
        self.assertEqual([v["version"] for v in entries],["3","1"])
        self.assertEqual(entries[1],self.index["tools"][0]["versions"][1])
        with self.assertRaises(ValueError):
            self.store.plan(dict(op,version="1"))
        with self.assertRaises(ValueError):
            self.store.plan(dict(op,original=None))
        with self.assertRaises(ValueError):
            self.store.plan(dict(op,version="2",date="--",url=ZIP,related=[]))
        self.assertEqual(len(json.loads(self.store.plan(dict(op,original=None,related=[]))[2][TOOLS])["tools"][0]["versions"]),3)

    def test_release_and_related_page(self):
        op = dict(action="release",demo="power",kind="bt",version="v1",create=False,source=NEW,
                  files={"n1":{"url":NEXT,"sha256":""},"n2":{"url":"","sha256":""}},
                  related=[r["id"] for url in [ZIP,OLD] for r in self.refs(url,ZH)],
                  revision=self.index["pages"])
        after = self.store.plan(op)[2]
        self.assertEqual(set(after),{ZH,FIRMWARE})
        self.assertIn(NEW,after[ZH])
        self.assertIn(NEXT,after[ZH])
        with self.assertRaises(ValueError):
            self.store.plan(dict(op,related=[self.refs(ZIP,TOOLS)[0]["id"]]))

    def test_safe_equivalence(self):
        k=canonical_external
        self.assertEqual(k("https://EXAMPLE.com/中?a=1&b=2"),k("https://example.com/%e4%b8%ad?a=1&b=2"))
        self.assertIn("$&",k("https://example.org/A$&B"))
        for suffix in ["/Case","/case?","/case#","/case#different","/case%20%20","/case?b=2&a=1"]:
            self.assertNotEqual(k("https://example.org/case"),k("https://example.org"+suffix))
        docs={("zh_CN","start"),("en","start")}
        self.assertEqual(target_key("zh_CN/x/a.md","../start.md",docs),target_key(ZH,"start.html",docs))
        self.assertNotEqual(target_key("zh_CN/x/a.md","start.md",docs),target_key(ZH,"start.md",docs))
        self.assertNotEqual(target_key(EN,"start.md",docs),target_key(ZH,"start.md",docs))
        for bad in ["https://.com","javascript&colon;evil","//evil","/%2fhost","../path%0a","https://x:90000","https://x/%"]:
            with self.subTest(url=bad), self.assertRaises(ValueError):
                checked_url(bad)


class LocalPreview(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        (self.root / "source").mkdir()
        (self.root / "build").mkdir()

    def test_unused_local_port_is_off(self):
        site = PreviewSite(self.root)
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        with patch.object(preview_site, "PORT", port):
            self.assertEqual(site.status()["state"], "off")

    def test_attached_site_keeps_running_and_locator_is_guarded(self):
        site = PreviewSite(self.root)
        locator = self.root / "build" / LOCATOR
        locator.write_text("unrelated",encoding="utf-8")
        with patch.object(site, "_probe", return_value="ready"), patch.object(site,"_start") as start:
            with self.assertRaises(ValueError):
                site.status(launch=True)
            self.assertEqual(read(locator),"unrelated")
            locator.unlink()
            self.assertEqual(site.status(launch=True)["state"],"ready")
            self.assertIn("SiFli Wiki local locator",read(locator))
            self.assertNotIn("X-Wiki-Token",read(locator))
            site.close()
            start.assert_not_called()

    def test_concurrent_requests_only_launch_once(self):
        site = PreviewSite(self.root)
        from unittest.mock import Mock
        def launch():
            site.child = Mock()
            site.child.poll.return_value = None
            site.started = preview_site.time.monotonic()
        with patch.object(site,"_probe",return_value="off"), patch.object(site,"_start",side_effect=launch) as start:
            self.assertEqual(site.status()["state"], "off")
            self.assertEqual(site.status(launch=True)["state"],"starting")
            self.assertEqual(site.status(launch=True)["state"],"starting")
            start.assert_called_once()
        site.child = None
        with patch.object(site,"_probe",return_value="busy"),patch.object(site,"_start") as start:
            self.assertEqual(site.status(launch=True)["state"],"busy")
            start.assert_not_called()

    def test_manager_reuses_only_own_build(self):
        store = Catalogue(self.root/"source",self.root/"backups")
        with admin.make_server(store,0) as server:
            thread = threading.Thread(target=server.serve_forever,daemon=True)
            thread.start()
            try:
                with patch.object(admin,"PORTS",(server.server_port,)):
                    self.assertEqual(admin.start_or_reuse(store),(None,server.origin))
                self.assertEqual(server.preview_site.child,None)
            finally:
                server.shutdown()
                thread.join()


if __name__ == "__main__":
    unittest.main()
