"""Loopback-only Wiki link manager. No static file browsing or external requests."""

import argparse
import hashlib
import http.client
import json
import secrets
import socket
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from links import Catalogue, LANGUAGES, FIRMWARE, TOOLS, MIRRORS
from demos import CATEGORIES, ENTRIES, SETTINGS, DemoStore
from chips import ChipStore
from reviews import ReviewStore
from preview_site import PreviewSite


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
HOST = "127.0.0.1"
PORT = 8765
PORTS = tuple(range(PORT, PORT+5))
def build_id():
    return hashlib.sha256(str(ROOT).encode() + b"".join(
        (HERE / name).read_bytes() for name in ("admin.py", "links.py", "preview_site.py", "demos.py", "chips.py", "reviews.py")
    )).hexdigest()[:24]


BUILD_ID = build_id()
STATIC = {"/": ("index.html", "text/html"), "/admin.css": ("admin.css", "text/css"),
          "/desk.css": ("desk.css", "text/css"), "/desk.js": ("desk.js", "text/javascript"),
          "/reviews": ("reviews.html", "text/html"), "/reviews.js": ("reviews.js", "text/javascript"),
          "/reviews.css": ("reviews.css", "text/css"),
          "/demo-admin.css": ("demo-admin.css", "text/css"),
          "/demo-admin.js": ("demo-admin.js", "text/javascript"),
          "/chip-admin.css": ("chip-admin.css", "text/css"),
          "/chip-extra.js": ("chip-extra.js", "text/javascript"),
          "/chip-extra.css": ("chip-extra.css", "text/css"),
          "/chip-settings.js": ("chip-settings.js", "text/javascript"),
          "/chip-admin.js": ("chip-admin.js", "text/javascript"),
          "/admin.js": ("admin.js", "text/javascript")}


def file_signature(files, root):
    # Metadata only. No document bodies or absolute filenames leave this process.
    stamp = hashlib.sha256()
    for path in sorted(files):
        try:
            item = path.lstat()
            meta = (item.st_mtime_ns, item.st_size)
        except FileNotFoundError:
            meta = None
        stamp.update(repr((str(path.relative_to(root)), meta)).encode("utf-8"))
    return stamp.hexdigest()[:24]


def desk_version(server):
    now = time.monotonic()
    if now < server.check_after and server.version_cache:
        return server.version_cache
    source = server.catalogue.source
    root = source.parent
    paths = [source / name for name in (FIRMWARE, TOOLS, *MIRRORS, ENTRIES, CATEGORIES, SETTINGS)]
    for lang in LANGUAGES:
        paths.append(source / lang / "conf.py")
        paths.extend(p for p in (source / lang).rglob("*") if p.suffix in (".md", ".rst"))
    paths.extend([root / "scripts/chip-selector/catalog.json", root / "AI-Doc/WikiAdmin/chip-private.json"])
    version = dict(sources=server.run_id + file_signature(paths, root),
                   ui=file_signature([HERE / name for name, _ in STATIC.values()], HERE),
                   backend="running" if build_id() == BUILD_ID else "restart")
    server.version_cache = version
    server.check_after = now + 1.5
    return version


class Handler(BaseHTTPRequestHandler):
    def reply(self, body, status=200, mime="application/json"):
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        # Only the standalone, generated selector contains inline CSS and JS.
        policy = "default-src 'self'; "
        if self.path == "/chip-selector" and mime == "text/html":
            policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; "
        self.send_header("Content-Security-Policy", policy + "base-uri 'none'; frame-ancestors 'none'; "
                         "object-src 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(body)

    def local(self):
        return (self.headers.get("Host") == self.server.host and
                self.headers.get("Origin", self.server.origin) == self.server.origin and
                self.headers.get("Sec-Fetch-Site", "none") in ("same-origin", "none"))

    def do_GET(self):
        # A file:// dashboard can discover the public launcher, never read the catalogue.
        # The only cross-origin response is a CONSTANT, without paths, counts or user data.
        if self.path == "/workdesk-ready" and self.headers.get("Host") == self.server.host:
            try:
                current = build_id() == BUILD_ID
            except OSError:
                current = False
            body = b"SiFli-Wiki-Desk/1" if current else b"restart"
            if current and self.headers.get("Origin") == "null":
                self.server.last_active = time.monotonic()
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            if self.headers.get("Origin") == "null":
                self.send_header("Access-Control-Allow-Origin", "null")
            self.end_headers()
            self.wfile.write(body)
            return
        # Explicit user navigation in a standalone tab. Never an iframe or a data request.
        if (self.path == "/workdesk" and self.headers.get("Host") == self.server.host and
                self.headers.get("Sec-Fetch-Mode") == "navigate" and
                self.headers.get("Sec-Fetch-Dest") == "document" and
                self.headers.get("Sec-Fetch-User") == "?1"):
            file, mime = STATIC["/"]
            return self.reply((HERE / file).read_bytes(), mime=mime)
        if not self.local():
            return self.reply({"error": "请直接使用本机管理地址。"}, 403)
        self.server.last_active = time.monotonic()
        if self.path == "/workdesk":
            file, mime = STATIC["/"]
            return self.reply((HERE / file).read_bytes(), mime=mime)
        if self.path == "/api/desk-version":
            try:
                with self.server.lock:
                    version = desk_version(self.server)
                return self.reply(version)
            except OSError:
                return self.reply({"error": "暂时无法核对文件变化。"}, 503)
        if self.path == "/api/instance":
            return self.reply({"wikiAdmin": BUILD_ID})
        if self.path in STATIC:
            file, mime = STATIC[self.path]
            return self.reply((HERE / file).read_bytes(), mime=mime)
        if self.path == "/api/site":
            return self.reply(self.server.preview_site.status())
        if self.path == "/api/reviews" or self.path.startswith("/api/reviews/"):
            try:
                with self.server.lock:
                    store = self.server.reviews
                    if self.path == "/api/reviews":
                        result = dict(reports=store.index(), token=self.server.token)
                    else:
                        result = store.get(self.path[len("/api/reviews/"):])
                return self.reply(result)
            except (ValueError, KeyError, TypeError, OSError) as exc:
                return self.reply({"error": f"读取审查清单失败。{exc}"}, 400)
        if self.path not in ("/api/index", "/api/demos", "/api/chips", "/chip-selector"):
            return self.reply({"error": "地址不存在。"}, 404)
        try:
            with self.server.lock:
                if self.path == "/chip-selector":
                    return self.reply(self.server.chips.preview_html(), mime="text/html")
                if self.path == "/api/chips":
                    return self.reply(self.server.chips.index())
                if self.path == "/api/demos":
                    return self.reply(self.server.demos.index())
                data = self.server.catalogue.index()
            self.reply(dict(data, token=self.server.token))
        except (ValueError, KeyError, OSError, StopIteration, TypeError) as exc:
            subject = "芯片选型" if self.path in ("/api/chips", "/chip-selector") else "链接"
            self.reply({"error": f"读取{subject}失败，请检查源文件。{exc}"}, 400)

    def do_POST(self):
        if not (self.local() and self.headers.get("Origin") == self.server.origin
                and self.headers.get_content_type() == "application/json"
                and self.headers.get("X-Wiki-Token") == self.server.token):
            return self.reply({"error": "连接失效，请刷新页面。"}, 403)
        self.server.last_active = time.monotonic()
        if self.path not in ("/api/preview", "/api/save", "/api/site", "/api/demo-preview", "/api/demo-save",
                             "/api/chip-preview", "/api/chip-save", "/api/review-add", "/api/review-save"):
            return self.reply({"error": "地址不存在。"}, 404)
        try:
            size = int(self.headers.get("Content-Length", 0))
            limit = 1500000 if self.path.startswith(("/api/demo-", "/api/chip-", "/api/review-")) else 262144
            if not 0 < size <= limit:
                return self.reply({"error": "表单过大或缺少内容。"}, 413)
            body = json.loads(self.rfile.read(size))
            if self.path == "/api/site":
                return self.reply(self.server.preview_site.status(launch=True))
            with self.server.lock:
                if self.path == "/api/review-add":
                    result = self.server.reviews.add(body)
                elif self.path == "/api/review-save":
                    result = self.server.reviews.save(body)
                elif self.path == "/api/chip-preview":
                    result = self.server.chips.plan(body["operation"])[0]
                elif self.path == "/api/chip-save":
                    result = self.server.chips.save(body["operation"], body["fingerprint"])
                elif self.path == "/api/demo-preview":
                    result = self.server.demos.plan(body["operation"])[0]
                elif self.path == "/api/demo-save":
                    result = self.server.demos.save(body["operation"], body["fingerprint"])
                elif self.path == "/api/preview":
                    result = self.server.catalogue.plan(body["operation"])[0]
                else:
                    result = self.server.catalogue.save(body["operation"], body["fingerprint"])
                if self.path in ("/api/save", "/api/demo-save", "/api/chip-save"):
                    self.server.check_after = 0
            self.reply(result)
        except (ValueError, OSError) as exc:
            self.reply({"error": str(exc)}, 400)
        except (TypeError, KeyError, AttributeError, IndexError, StopIteration, RecursionError):
            self.reply({"error": "表单不完整，请刷新后重新选择。"}, 400)


class LocalServer(ThreadingHTTPServer):
    def service_actions(self):
        # A background instance created by the desktop entry exits when no page uses it.
        # Never interrupt an operator's ongoing site preview or an in-progress write.
        if (getattr(self, "desk_managed", False) and time.monotonic() - self.last_active > 1800
                and not self.lock.locked() and not self.preview_site.child):
            self.desk_managed = False
            threading.Thread(target=self.shutdown, daemon=True).start()

    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.allow_reuse_address = False
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def make_server(catalogue, port=PORT):
    server = LocalServer((HOST, port), Handler)
    server.host = f"{HOST}:{server.server_port}"
    server.origin = "http://" + server.host
    server.token = secrets.token_urlsafe(32)
    server.lock = threading.Lock()
    server.check_after = 0
    server.version_cache = None
    server.last_active = time.monotonic()
    server.run_id = secrets.token_hex(6)
    server.catalogue = catalogue
    server.reviews = ReviewStore(catalogue.backups.parent / "reviews")
    server.demos = DemoStore(catalogue)
    server.chips = ChipStore(catalogue)
    server.preview_site = PreviewSite(catalogue.source.parent)
    return server


def is_current(port):
    """Reuse only the same local build in this checkout, never an unrelated service."""
    conn = http.client.HTTPConnection(HOST, port, timeout=0.5)
    try:
        conn.request("GET", "/api/instance")
        response = conn.getresponse()
        return (response.status == 200 and
                json.loads(response.read(512)) == {"wikiAdmin": BUILD_ID})
    except (OSError, ValueError, http.client.HTTPException):
        return False
    finally:
        conn.close()


def start_or_reuse(store):
    for port in PORTS:
        if is_current(port):
            return None, f"http://{HOST}:{port}"
    for port in PORTS:
        try:
            server = make_server(store, port)
            return server, server.origin
        except OSError:
            if is_current(port):
                return None, f"http://{HOST}:{port}"
    raise SystemExit(f"本机管理端口 {PORTS[0]} 至 {PORTS[-1]} 均被占用，请检查正在运行的管理窗口。")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--open-browser", action="store_true")
    parser.add_argument("--desk-managed", action="store_true")
    args = parser.parse_args()
    store = Catalogue(ROOT / "source", HERE / "backups")
    server, origin = start_or_reuse(store)
    if server is None:
        print(f"已连接到正在运行的 Wiki 管理页 {origin}/")
        if args.open_browser:
            webbrowser.open(origin + "/")
        return
    with server:
        server.desk_managed = args.desk_managed
        print(f"SiFli Wiki 链接管理  {server.origin}/\n按 Ctrl+C 停止服务。")
        if args.open_browser:
            webbrowser.open(server.origin + "/")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            server.preview_site.close()


if __name__ == "__main__":
    main()
