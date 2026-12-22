"""Run the real selector editor against disposable copies only."""
import http.client
import json
from pathlib import Path
import shutil
import tempfile
import threading
import unittest
from unittest.mock import patch

import chips
from admin import make_server, ROOT
from links import Catalogue, atomic_write


class ChipRoundTrip(unittest.TestCase):
    def setUp(self):
        parent = ROOT / "build/selector-check"
        parent.mkdir(parents=True, exist_ok=True)
        temp = tempfile.TemporaryDirectory(prefix="chip-admin-", dir=parent)
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        shutil.copytree(ROOT / "scripts/chip-selector", self.root / "scripts/chip-selector")
        for key, filename in chips.FILES.items():
            if key != "private" and not filename.startswith("scripts/"):
                path = self.root / filename
                path.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(ROOT / filename, path)
        (self.root / "AI-Doc/WikiAdmin").mkdir(parents=True)
        self.catalogue = Catalogue(self.root / "source", self.root / "backups")
        self.store = chips.ChipStore(self.catalogue)
        self.original = self.store.snapshot()
        data = self.store.index()
        series = next(p for p in data["products"] if p["id"] == "57")
        item = next(x for x in series["orderingParts"] if not x.get("wiki"))
        self.private_item = dict(item, number="SF32LB573UTEST6", wiki=True)
        self.op = dict(action="edit", series=series["id"], revision=data["revision"],
                       number=item["number"], part=dict(item, gpio=item["gpio"] - 1))

    def save(self, op):
        plan = self.store.plan(op)[0]
        return self.store.save(op, plan["fingerprint"])["backup"]

    def restore(self, key):
        return dict(action="restore", backup=key, revision=self.store.index()["revision"])

    def test_preview_save_and_restore(self):
        plan, before, after = self.store.plan(self.op)
        self.assertCountEqual(plan["files"], [path for k, path in chips.FILES.items() if k != "private"])
        self.assertEqual(before, self.original)
        self.assertEqual(self.store.snapshot(), before)
        self.assertFalse(self.store.archive.exists())
        self.assertTrue(plan["changes"])
        key = self.save(self.op)
        self.assertEqual(self.store.snapshot(), after)
        self.assertEqual(self.store.index()["backups"][0]["id"], key)
        redo = self.save(self.restore(key))
        self.assertEqual(self.store.snapshot(), self.original)
        self.save(self.restore(redo))
        self.assertEqual(self.store.snapshot(), after)

    def test_configure_and_restore_without_touching_guides_or_private_parts(self):
        state = self.store.index()
        settings = state["settings"]
        settings["filters"].append(dict(
            key="x_check", label="应用场景", en="Use", enabled=True,
            options=[dict(value="x_demo", label="测试", en="Test", enabled=True,
                          parts=[self.op["number"]])]))
        state["peripherals"].append(dict(
            key="TESTPORT", label="测试接口", en="Test", group="common", filter=False,
            detail=True, compare=False, note="", noteEn=""))
        counts = {p["id"]: dict(p["peripheralCounts"], TESTPORT=2) for p in state["products"]}
        op = dict(action="configure", revision=state["revision"], settings=settings,
                  peripherals=state["peripherals"], counts=counts)
        preview, before, after = self.store.plan(op)
        self.assertCountEqual(preview["files"], [chips.FILES["catalog"], chips.FILES["html"]])
        self.assertEqual(self.store.snapshot(), before)
        self.assertIn("TESTPORT", after["html"])
        self.assertNotIn("TESTPORT", before["html"])
        with self.assertRaises(ValueError):
            self.store.save(op, "outdated")
        key = self.save(op)
        self.assertEqual(self.store.snapshot(), after)
        self.assertEqual(self.store.index()["settings"], settings)
        self.assertEqual(self.store.index()["peripherals"], state["peripherals"])
        with self.assertRaises(ValueError):
            self.store.plan(op)
        self.save(self.restore(key))
        self.assertEqual(self.store.snapshot(), self.original)

    def test_private_edit_does_not_change_public_files(self):
        item = self.private_item
        self.save(dict(action="add", series="57", revision=self.op["revision"], part=item))
        original = self.store.snapshot()
        op = dict(self.op, revision=self.store.index()["revision"],
                  number=item["number"], part=dict(item, gpio=item["gpio"] - 1))
        plan = self.store.plan(op)[0]
        self.assertEqual(plan["files"], [chips.FILES["private"]])
        key = self.save(op)
        snapshot = self.store.snapshot()
        for k, value in self.original.items():
            if k != "private":
                self.assertEqual(snapshot[k], value)
        self.assertNotEqual(snapshot["private"], original["private"])
        self.save(self.restore(key))
        self.assertEqual(self.store.snapshot(), original)

    def test_fresh_checkout_needs_no_private_data(self):
        path = self.store.path("private")
        self.assertFalse(path.exists())
        self.assertEqual(json.loads(self.original["private"]), {})
        self.store.plan(self.op)
        self.assertFalse(path.exists())
        key = self.save(self.op)
        self.assertEqual(json.loads(path.read_text(encoding="utf-8")), {})
        reopened = chips.ChipStore(self.catalogue)
        self.assertEqual(reopened.index()["backups"][0]["id"], key)
        self.save(self.restore(key))
        self.assertEqual(self.store.snapshot(), self.original)

    def test_missing_private_data_blocks_edits(self):
        path = self.store.path("private")
        path.write_text(self.original["private"], encoding="utf-8")
        self.store.index()
        path.rename(path.with_suffix(".unavailable"))
        for check in (self.store.index, lambda: self.store.plan(self.op)):
            with self.assertRaisesRegex(ValueError, "chip-private.json"):
                check()
        self.assertFalse(path.exists())
        self.assertFalse(self.store.archive.exists())

    def test_missing_private_data_after_restart(self):
        self.save(dict(action="add", series="57", revision=self.op["revision"],
                       part=self.private_item))
        path = self.store.path("private")
        path.rename(path.with_suffix(".unavailable"))
        with self.assertRaisesRegex(ValueError, "chip-private.json"):
            chips.ChipStore(self.catalogue).index()
        self.assertFalse(path.exists())

    def test_add_publish_hide_delete(self):
        item = self.private_item
        number = item["number"]

        def apply(action, private=True):
            op = dict(action=action, series="57", revision=self.store.index()["revision"])
            if action != "add":
                op["number"] = number
            if action != "delete":
                op["part"] = dict(item, wiki=private)
            self.save(op)
            snapshot = self.store.snapshot()
            for k, value in snapshot.items():
                self.assertEqual(number in value, action != "delete" and (k == "private") == private, k)

        apply("add")
        apply("edit", private=False)
        apply("edit")
        apply("delete")

    def test_reject_stale_output_and_later_manual_edits(self):
        with self.assertRaises(ValueError):
            self.store.save(self.op, "stale")
        self.assertFalse(self.store.archive.exists())
        key = self.save(self.op)
        with self.assertRaises(ValueError):
            self.store.plan(self.op)
        op = self.restore(key)
        plan = self.store.plan(op)[0]
        guide = self.store.path("en")
        guide.write_bytes(guide.read_bytes() + b"\r\nmanual edit\r\n")
        manual = self.store.snapshot()
        with self.assertRaises(ValueError):
            self.store.save(op, plan["fingerprint"])
        with self.assertRaises(ValueError):
            self.store.plan(self.restore(key))
        self.assertEqual(self.store.snapshot(), manual)

    def test_reject_bad_input_and_redirected_paths(self):
        for op in (self.restore("../file"), dict(self.op, action="copy"),
                   dict(self.op, part=dict(self.op["part"], gpio=-3))):
            with self.subTest(action=op["action"]), self.assertRaises(ValueError):
                self.store.plan(op)
        with patch.dict(chips.FILES, {"html": "../other.html"}):
            with self.assertRaises(ValueError):
                self.store.preview_html()
        self.assertEqual(self.original, self.store.snapshot())

    def test_rollback_on_late_write_failure(self):
        path_to_fail = self.store.path("html")

        def write(path, value):
            if path == path_to_fail:
                raise OSError("模拟写入失败")
            atomic_write(path, value)

        with patch("chips.atomic_write", side_effect=write), self.assertRaises(OSError):
            self.save(self.op)
        self.assertEqual(self.store.snapshot(), self.original)
        self.assertEqual(self.store.index()["backups"], [])

    def test_http_permissions_and_preview(self):
        with make_server(self.catalogue, port=0) as server:
            worker = threading.Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                def request(path, body=None, status=200, token=True):
                    conn = http.client.HTTPConnection(server.host, timeout=30)
                    headers = {"Content-Type": "application/json", "Origin": server.origin}
                    if token:
                        headers["X-Wiki-Token"] = server.token
                    conn.request("POST" if body else "GET", path,
                                 json.dumps(body) if body else None, headers)
                    response = conn.getresponse()
                    data = response.read()
                    conn.close()
                    self.assertEqual(response.status, status, data[:300])
                    policy = response.getheader("Content-Security-Policy")
                    self.assertEqual("'unsafe-inline'" in policy, path == "/chip-selector")
                    return json.loads(data) if path.startswith("/api/") else data

                for route in ("/chip-admin.css", "/chip-admin.js", "/chip-settings.js",
                              "/chip-extra.js", "/chip-extra.css"):
                    self.assertTrue(request(route))
                self.assertEqual(request("/api/chips"), self.store.index())
                self.assertEqual(request("/chip-selector"), self.original["html"].encode())
                body = dict(operation=self.op)
                request("/api/chip-save", body, status=403, token=False)
                preview = request("/api/chip-preview", body)
                self.assertEqual(self.store.snapshot(), self.original)
                saved = request("/api/chip-save", dict(body, fingerprint=preview["fingerprint"]))
                self.assertEqual(saved["backup"], self.store.index()["backups"][0]["id"])
                self.assertNotEqual(request("/chip-selector"), self.original["html"].encode())
            finally:
                server.shutdown()
                worker.join()
