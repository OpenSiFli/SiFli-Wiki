"""Use the same bilingual development server as start_dev.bat, only on loopback."""

import http.client
import os
import signal
import socket
import subprocess
import threading
import time
from pathlib import Path

from links import atomic_write, ensure


HERE = Path(__file__).resolve().parent
HOST = "127.0.0.1"
PORT = 8000
ORIGIN = f"http://{HOST}:{PORT}"
LOCATOR = "_sifli_link_location.html"


class PreviewSite:
    def __init__(self, root):
        self.root = root.resolve()
        self.child = None
        self.lock = threading.RLock()
        self.started = 0
        self.log = HERE / "preview.log"

    def _probe(self):
        # On Windows a refused loopback connection may take longer than the HTTP timeout.
        # Only a successful bind establishes that the port is actually free.
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
            try:
                if os.name == "nt":
                    probe.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
                probe.bind((HOST, PORT))
            except OSError:
                pass
            else:
                return "off"
        conn = http.client.HTTPConnection(HOST, PORT, timeout=1.4)
        try:
            conn.request("GET", "/index.html", headers={"Accept": "text/html"})
            response = conn.getresponse()
            body = response.read(8192)
            return "ready" if (response.status == 200 and b"SiFli Wiki" in body) else "busy"
        except (OSError, http.client.HTTPException):
            return "busy"
        finally:
            conn.close()

    def status(self, launch=False):
        with self.lock:
            state = self._probe()
            running = self.child is not None and self.child.poll() is None
            if state != "ready" and running:
                state = "starting" if time.monotonic() - self.started < 150 else "slow"
            if launch and state == "off":
                self._start()
                state = "starting"
            if launch and state == "ready":
                self._install()
            return {"state": state, "origin": ORIGIN, "viewer": ORIGIN + "/" + LOCATOR}

    def _install(self):
        # Only an unprivileged locator on the Wiki origin. No edit API, token or personal data.
        build = self.root / "build"
        ensure(build.is_dir() and build.resolve() == build, "请先完成当前工程的本地构建。")
        target = build / LOCATOR
        ensure(not target.is_symlink(), "定位页路径异常。")
        body = (HERE / "location.html").read_text(encoding="utf-8")
        if target.exists():
            old = target.read_text(encoding="utf-8")
            if old == body:
                return
            ensure("<!-- SiFli Wiki local locator -->" in old, "同名定位页已存在，请检查本机 build 目录。")
        atomic_write(target, body)

    def _start(self):
        python = self.root / "venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
        script = self.root / "tools" / "dev_server.py"
        ensure(python.is_file() and script.is_file(), "缺少预览环境，请检查 start_dev.bat 和虚拟环境。")
        # Commands and arguments are fixed and independent of request data.
        options = {"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {"start_new_session": True}
        with self.log.open("wb") as output:
            self.child = subprocess.Popen(
                [str(python), "-u", str(script), "--host", HOST, "--port", str(PORT)],
                cwd=self.root, stdin=subprocess.DEVNULL, stdout=output, stderr=subprocess.STDOUT,
                env={**os.environ, "PYTHONUTF8":"1", "PYTHONUNBUFFERED":"1"}, **options)
        self.started = time.monotonic()

    def close(self):
        with self.lock:
            if self.child and self.child.poll() is None:
                if os.name == "nt":
                    subprocess.run(["taskkill.exe", "/PID", str(self.child.pid), "/T", "/F"],
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                   creationflags=subprocess.CREATE_NO_WINDOW, check=False)
                else:
                    os.killpg(self.child.pid, signal.SIGTERM)
                try:
                    self.child.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    self.child.terminate()
