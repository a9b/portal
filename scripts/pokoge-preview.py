"""Serve only the Pokoge playtest index and built playtest pages on loopback."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import importlib.util
import re
import sys
from urllib.parse import unquote, urlsplit


root = Path(sys.argv[1]).resolve(strict=True)
port = int(sys.argv[2])
spec = importlib.util.spec_from_file_location("playtest", root / "scripts/playtest-server.py")
playtest = importlib.util.module_from_spec(spec)
spec.loader.exec_module(playtest)
games = root / "games"
if not games.is_dir() or games.resolve() != games:
    raise SystemExit("Invalid games directory")


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        self.serve(include_body=True)

    def do_HEAD(self):
        self.serve(include_body=False)

    def serve(self, include_body):
        if self.headers.get("Host") not in (f"127.0.0.1:{port}", f"localhost:{port}"):
            self.send_error(403)
            return
        try:
            path = unquote(urlsplit(self.path).path, errors="strict")
        except (ValueError, UnicodeError):
            self.send_error(400)
            return
        if path in ("/games/", "/games"):
            body = playtest.render_index().encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if include_body:
                self.wfile.write(body)
            return
        match = re.fullmatch(r"/games/[a-z0-9-]+/([A-Za-z0-9_./-]+)", path)
        relative = match[1] if match else ""
        parts = relative.split("/")
        playable = relative in {"demo.html", "preview.html", "index.html", "pokoge-sdk.js", "preview.js", "preview.css", "style.css"}
        asset = (parts[0] in {"dist", "src", "assets", "media", "vendor"} and len(parts) > 1 and
                 all(part and not part.startswith(".") for part in parts) and
                 Path(relative).suffix.lower() in {
                     ".html", ".css", ".js", ".mjs", ".svg", ".png", ".jpg", ".jpeg",
                     ".webp", ".gif", ".ico", ".woff", ".woff2", ".mp3", ".wav", ".ogg", ".webm",
                 })
        if not (playable or asset):
            self.send_error(404)
            return
        file = root / path[1:]
        if relative == "pokoge-sdk.js" and not file.exists():
            file = file.parent / "vendor" / "pokoge-sdk.js"
            path = "/" + file.relative_to(root).as_posix()
        if file.resolve() != file or not file.is_file():
            self.send_error(404)
            return
        self.path = path
        if include_body:
            super().do_GET()
        else:
            super().do_HEAD()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()


with ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(root))) as server:
    server.serve_forever()
