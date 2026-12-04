"""One HEAD request per known public homepage. Do not follow redirects."""
import os
import sqlite3
import subprocess
from datetime import datetime, timezone
from pathlib import Path

TARGETS = {"waitin": "https://waitin.app/", "menute": "https://menute.app/"}
DEFAULT_DB = Path.home() / "Library/Application Support/9ualia/portal/portal.sqlite"


def run():
    database = Path(os.environ.get("PORTAL_DB", DEFAULT_DB))
    database.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with sqlite3.connect(database, timeout=5) as db:
        db.execute("""CREATE TABLE IF NOT EXISTS portal_reachability
                   (product TEXT PRIMARY KEY, observedAt TEXT, source TEXT, value TEXT)""")
        for product, url in TARGETS.items():
            result = subprocess.run(
                ["/usr/bin/curl", "-q", "--noproxy", "*", "--silent", "--head",
                 "--max-time", "12", "--output", "/dev/null", "--write-out",
                 "%{http_code}", url], capture_output=True, text=True)
            code = result.stdout.strip()
            value = "up" if result.returncode == 0 and code[:1] in ("2", "3") else "down"
            source = f"HEAD {url} · HTTP {code}" if not result.returncode else f"HEAD {url} · 通信失敗 curl {result.returncode}"
            at = datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
            db.execute("INSERT OR REPLACE INTO portal_reachability VALUES(?,?,?,?)",
                       (product, at, source, value))
            db.commit()
            print(product, at, source, flush=True)


if __name__ == "__main__":
    run()
