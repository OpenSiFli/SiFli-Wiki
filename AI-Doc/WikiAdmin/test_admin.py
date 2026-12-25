"""Use disposable sources for all writes, including the HTTP round trip."""

import http.client
import json
import tempfile
import threading
import unittest
from pathlib import Path

from admin import make_server
from links import Catalogue, FIRMWARE, read


OLD = "https://example.org/a.pdf"
NEW = "https://example.org/b.pdf"
ZH = "zh_CN/demo/a.md"
EN = "en/demo/a.md"
SOURCE = (
    "\ufeff# Demo\r\n"
    "[网页](" + OLD + ") [资源](" + OLD + ".zip)\r\n"
    "![图](" + OLD + ")\r\n"
    "<!-- [注释](" + OLD + ") -->\r\n"
    "\x60[示例](" + OLD + ")\x60\r\n"
    "\x60\x60\x60python\r\n[代码](" + OLD + ")\r\n\x60\x60\x60\r\n"
    "\x60\x60\x60{warning}\r\n[指南]: " + OLD + "\r\n\x60\x60\x60\r\n"
    '<a href="' + OLD + '">链接</a>\r\n'
)


class TestAdmin(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.source = root / "source"
        data = {"power": {"bt": [
            {"version": "v1", "files": {"a": {"url": OLD, "sha256": "1" * 64}}},
            {"version": "v0", "source": "https://example.org/src", "files": {"b": {}}},
        ]}}
        for name, text in {
            ZH: SOURCE, EN: "[Help](" + OLD + ")\n",
            "zh_CN/index.rst": "\x60下载 <" + OLD + ">\x60__\n    :link: " + OLD + "\n",
            FIRMWARE: json.dumps(data, indent=2) + "\n",
            "zh_CN/conf.py": "# leave untouched",
        }.items():
            path = self.source / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(text.encode())
        self.store = Catalogue(self.source, root / "backups")
        self.index = self.store.index()
        self.edit = {"action": "edit", "page": ZH, "old": OLD, "url": NEW,
                     "revision": self.index["pages"], "pair": True}
        self.release = {"action": "release", "revision": self.index["pages"],
                        "demo": "power", "kind": "bt", "version": "v1", "create": False,
                        "files": {"a": {"url": NEW, "sha256": ""}}}

    def commit(self, op):
        preview = self.store.plan(op)[0]
        result = self.store.save(op, preview["fingerprint"])
        return preview, result

    def test_selective_pair_replace_restore(self):
        changes, _, after = self.store.plan(self.edit)
        self.assertEqual(len(changes["changes"]), 2)
        self.assertEqual(read(self.source / ZH), SOURCE)
        self.assertEqual(after[ZH].count(NEW), 3)
        self.assertIn(OLD + ".zip", after[ZH])
        self.assertIn("![图](" + OLD + ")", after[ZH])
        self.assertIn("[代码](" + OLD + ")", after[ZH])
        self.assertIn("[指南]: " + NEW, after[ZH])
        self.assertEqual(after[EN], "[Help](" + NEW + ")\n")
        _, result = self.commit(self.edit)
        self.assertEqual(read(self.source / ZH), after[ZH])
        self.commit({"action": "restore", "id": result["id"]})
        self.assertEqual(read(self.source / ZH), SOURCE)
        self.assertEqual(len(self.store.history()), 2)

    def test_rst_and_add(self):
        rst = "zh_CN/index.rst"
        self.commit(dict(self.edit, page=rst, pair=False))
        self.assertEqual(read(self.source / rst).count(NEW), 2)
        self.commit(dict(self.edit, action="add", label="新文档", otherLabel="New document"))
        self.assertTrue(read(self.source / ZH).endswith("- [新文档](" + NEW + ")\r\n"))
        self.assertTrue(read(self.source / EN).endswith("- [New document](" + NEW + ")\n"))

    def test_stale_preview_and_backup(self):
        with self.assertRaises(ValueError):
            self.store.save(self.edit, "stale")
        _, result = self.commit(self.edit)
        (self.source / EN).write_bytes(b"edited")
        with self.assertRaises(ValueError):
            self.store.plan({"action": "restore", "id": result["id"]})
        with self.assertRaises(ValueError):
            self.store.plan(self.edit)
        self.assertEqual(read(self.source / EN), "edited")

    def test_validation(self):
        for bad in ("javascript:alert", "data:abc", "//example.org", "https://", "abc\nline", "a<bad>"):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                self.store.plan(dict(self.edit, url=bad))
        for bad in ("../outside.md", "zh_CN/conf.py", FIRMWARE):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                self.store.plan(dict(self.edit, action="add", page=bad, label="Oops"))
        with self.assertRaises(ValueError):
            self.store.plan(dict(self.edit, action="add", label="A\nB"))
        with self.assertRaises(ValueError):
            self.store.plan(dict(self.release, create=True))
        with self.assertRaises(ValueError):
            self.store.plan(dict(self.release, files={"a": {"url": NEW, "sha256": "123"}}))

    def test_hash_and_new_release(self):
        preview, _ = self.commit(self.release)
        self.assertEqual(len(preview["alerts"]), 1)
        data = self.store.index()
        self.assertEqual(data["firmware"]["power"]["bt"][0]["files"]["a"], {"url": NEW})
        addition = dict(self.release, revision=data["pages"], create=True, first=True,
                        version="v2", manual="https://example.org/install",
                        files={"a": {"url": NEW, "sha256": "f" * 64}, "b": {"url": OLD, "sha256": ""}})
        self.commit(addition)
        versions = self.store.index()["firmware"]["power"]["bt"]
        self.assertEqual(versions[1:], data["firmware"]["power"]["bt"])
        self.assertEqual(versions[0]["version"], "v2")
        self.assertEqual(versions[0]["files"]["a"]["sha256"], "f" * 64)

    def test_https_source_only(self):
        http = "http://example.org/address"
        for invalid in (dict(self.release, manual=http), dict(self.release, source=http),
                        dict(self.release, files={"a": {"url": http, "sha256": ""}})):
            with self.assertRaises(ValueError):
                self.store.plan(invalid)
        self.commit(dict(self.release, source="https://example.org/source",
                         files={"a": {"url": "", "sha256": ""}}))
        self.assertEqual(self.store.index()["firmware"]["power"]["bt"][0]["files"]["a"], {})

    def test_local_http(self):
        with make_server(self.store, port=0) as server:
            worker = threading.Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                def request(method, path, body=None, headers=None):
                    conn = http.client.HTTPConnection(server.host, timeout=5)
                    conn.request(method, path, json.dumps(body) if body else None, headers or {})
                    resp = conn.getresponse()
                    raw = resp.read()
                    conn.close()
                    return resp.status, raw

                for path in ("/admin.css", "/admin.js", "/desk.css", "/desk.js"):
                    self.assertEqual(request("GET", path)[0], 200)
                for path in ("/", "/reviews"):
                    status, html = request("GET", path)
                    self.assertEqual(status, 200)
                    self.assertIn(b'id="desk-header"', html)
                    self.assertIn(b'href="/desk.css"', html)
                    self.assertIn(b'src="/desk.js"', html)
                self.assertEqual(request("GET", "/backups")[0], 404)
                index = json.loads(request("GET", "/api/index")[1])
                headers = {"Content-Type": "application/json", "Origin": server.origin,
                           "X-Wiki-Token": index["token"]}
                body = {"operation": self.edit}
                self.assertEqual(request("POST", "/api/preview", body)[0], 403)
                self.assertEqual(request("POST", "/api/preview", body,
                                         dict(headers, Origin="https://example.org"))[0], 403)
                code, output = request("POST", "/api/preview", body, headers)
                self.assertEqual(code, 200)
                body["fingerprint"] = json.loads(output)["fingerprint"]
                self.assertEqual(request("POST", "/api/save", body, headers)[0], 200)
                self.assertTrue(NEW in read(self.source / ZH))
            finally:
                server.shutdown()
                worker.join()


if __name__ == "__main__":
    unittest.main()
