"""Disposable integration tests for the workdesk review list."""

import http.client
import json
import tempfile
import threading
import unittest
from pathlib import Path

from admin import make_server
from links import Catalogue, classify
from reviews import ReviewStore


class TestReviews(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.store = ReviewStore(self.root / "reviews")
        self.issue = dict(id="M01", title="用户手册目标", category="手册与资料链接",
                          status="未修复", note="", severity="最高", verification="线上复现",
                          locations=[dict(file="source/zh_CN/board/指南.md", lines="604,606",
                                          page="https://example.org/ignored.html")])
        self.data = dict(base="local-baseline", review="测试清单", issues=[self.issue])

    def test_local_only_and_revision(self):
        old = self.store.add(self.data)
        self.assertTrue(old["issues"][0]["locations"][0]["page"].startswith("board/%"))
        op = dict(id=old["id"], revision=old["revision"], changes={"M01":dict(
            status="已修复", verification="复核通过", severity="高", note="中文批注")})
        self.store.save(op)
        with self.assertRaises(ValueError):
            self.store.save(dict(op, changes={"M01":self.issue}))
        with self.assertRaises(ValueError):
            self.store.add(self.data)
        result = ReviewStore(self.root/"reviews").get(old["id"])
        self.assertEqual(result["changes"]["M01"]["note"],"中文批注")
        self.assertEqual(result["issues"][0]["status"],"未修复")
        self.assertEqual(len(self.store.index()),1)

    def test_invalid_import_and_progress(self):
        for fields in (dict(severity="未知"),dict(locations=[dict(file="../other",lines="1")]),
                       dict(url="javascript:hello")):
            with self.assertRaises(ValueError):
                self.store.add(dict(self.data,issues=[dict(self.issue,**fields)]))
        with self.assertRaises(ValueError):
            self.store.add(dict(self.data,issues=[self.issue,self.issue]))
        data=self.store.add(self.data)
        with self.assertRaises(ValueError):
            self.store.save(dict(id=data["id"],revision=data["revision"],changes={"OTHER":self.issue}))
        self.assertEqual(self.store.get(data["id"])["changes"],{})

    def test_epd_types(self):
        self.assertEqual(classify("https://downloads.sifli.com/user%20manual/"),"文档")
        self.assertEqual(classify("https://downloads.sifli.com/board/file.epro2"),"下载")

    def test_routes_and_progress(self):
        (self.root/"source").mkdir()
        store=Catalogue(self.root/"source",self.root/"backups")
        with make_server(store,0) as server:
            worker=threading.Thread(target=server.serve_forever,daemon=True)
            worker.start()
            def request(path, body=None, token=None):
                c=http.client.HTTPConnection(server.host,timeout=5)
                headers={"Content-Type":"application/json","Origin":server.origin}
                if token:headers["X-Wiki-Token"]=token
                c.request("POST" if body else "GET",path,json.dumps(body) if body else None,headers)
                reply=c.getresponse()
                result=reply.status,reply.read()
                c.close()
                return result
            try:
                for path in ("/reviews","/reviews.js","/reviews.css"):
                    self.assertEqual(request(path)[0],200)
                token=json.loads(request("/api/reviews")[1])["token"]
                self.assertEqual(request("/api/review-add",self.data)[0],403)
                status,body=request("/api/review-add",self.data,token)
                self.assertEqual(status,200)
                report=json.loads(body)
                op=dict(id=report["id"],revision=report["revision"],changes={"M01":dict(self.issue,note="通过")})
                self.assertEqual(request("/api/review-save",op,token)[0],200)
                saved=json.loads(request("/api/reviews/"+report["id"])[1])
                self.assertEqual(saved["changes"]["M01"]["note"],"通过")
                self.assertEqual(list((self.root/"source").iterdir()),[])
            finally:
                server.shutdown()
                worker.join()
