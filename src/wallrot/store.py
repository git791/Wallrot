"""Lightweight SQLite persistence for scans, findings, frames, and the checked register."""
import base64
import json
import sqlite3
import threading
from datetime import date, timedelta
from pathlib import Path

from .schemas import Finding


class Store:
    def __init__(self, db_path: Path):
        self.db_path = db_path
        self._lock = threading.Lock()
        if str(db_path) != ":memory:":
            db_path.parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(str(db_path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._init()

    def _init(self) -> None:
        with self._lock, self._conn:
            self._conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS scans (
                    id TEXT PRIMARY KEY,
                    status TEXT NOT NULL,
                    country TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    frames_json TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS findings (
                    id TEXT PRIMARY KEY,
                    scan_id TEXT NOT NULL,
                    pos INTEGER NOT NULL,
                    data_json TEXT NOT NULL,
                    approved INTEGER NOT NULL DEFAULT 0,
                    dismissed INTEGER NOT NULL DEFAULT 0,
                    FOREIGN KEY (scan_id) REFERENCES scans(id)
                );
                CREATE TABLE IF NOT EXISTS register (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    scan_id TEXT NOT NULL,
                    finding_id TEXT NOT NULL UNIQUE,
                    checked_at TEXT NOT NULL,
                    recheck_at TEXT NOT NULL,
                    country TEXT NOT NULL,
                    notice_title TEXT NOT NULL,
                    claim_text TEXT NOT NULL,
                    verdict TEXT NOT NULL,
                    quote TEXT NOT NULL,
                    source_url TEXT NOT NULL,
                    dry_run INTEGER NOT NULL
                );
                """
            )

    def create_scan(self, scan_id: str, country: str, frames: list[bytes], status: str = "running") -> None:
        encoded = json.dumps([base64.b64encode(f).decode("ascii") for f in frames])
        with self._lock, self._conn:
            self._conn.execute(
                "INSERT INTO scans (id, status, country, created_at, frames_json) VALUES (?, ?, ?, ?, ?)",
                (scan_id, status, country, date.today().isoformat(), encoded),
            )

    def set_status(self, scan_id: str, status: str) -> None:
        with self._lock, self._conn:
            self._conn.execute("UPDATE scans SET status = ? WHERE id = ?", (status, scan_id))

    def save_finding(self, scan_id: str, pos: int, finding: Finding) -> None:
        with self._lock, self._conn:
            self._conn.execute(
                "INSERT OR REPLACE INTO findings (id, scan_id, pos, data_json, approved, dismissed) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                (finding.id, scan_id, pos, finding.model_dump_json(), int(finding.approved), 0),
            )

    def get_scan(self, scan_id: str) -> dict | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT id, status, country, created_at, frames_json FROM scans WHERE id = ?",
                (scan_id,),
            ).fetchone()
            if row is None:
                return None
            f_rows = self._conn.execute(
                "SELECT data_json, approved, dismissed FROM findings WHERE scan_id = ? ORDER BY pos",
                (scan_id,),
            ).fetchall()
        frames = [base64.b64decode(b) for b in json.loads(row["frames_json"])]
        findings: dict[str, Finding] = {}
        dismissed: set[str] = set()
        for fr in f_rows:
            f = Finding.model_validate_json(fr["data_json"])
            f.approved = bool(fr["approved"])
            findings[f.id] = f
            if fr["dismissed"]:
                dismissed.add(f.id)
        return {
            "status": row["status"],
            "country": row["country"],
            "created_at": row["created_at"],
            "frames": frames,
            "findings": findings,
            "dismissed": dismissed,
            "events": [],
        }

    def mark_approved(self, scan_id: str, finding: Finding, country: str, dry_run: bool,
                      today: date | None = None) -> None:
        today = today or date.today()
        recheck = today + timedelta(days=180)
        finding.approved = True
        with self._lock, self._conn:
            self._conn.execute(
                "UPDATE findings SET approved = 1, data_json = ? WHERE id = ? AND scan_id = ?",
                (finding.model_dump_json(), finding.id, scan_id),
            )
            self._conn.execute(
                "INSERT OR IGNORE INTO register "
                "(scan_id, finding_id, checked_at, recheck_at, country, notice_title, claim_text, "
                "verdict, quote, source_url, dry_run) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    scan_id,
                    finding.id,
                    today.isoformat(),
                    recheck.isoformat(),
                    country,
                    finding.notice.title,
                    finding.claim.text,
                    finding.judgement.verdict.value,
                    finding.judgement.quote,
                    finding.judgement.source_url,
                    int(dry_run),
                ),
            )

    def mark_dismissed(self, scan_id: str, finding_id: str) -> bool:
        with self._lock, self._conn:
            cur = self._conn.execute(
                "UPDATE findings SET dismissed = 1 WHERE id = ? AND scan_id = ?",
                (finding_id, scan_id),
            )
            return cur.rowcount > 0

    def list_register(self, verdict: str = "") -> list[dict]:
        with self._lock:
            if verdict:
                rows = self._conn.execute(
                    "SELECT * FROM register WHERE verdict = ? ORDER BY id DESC",
                    (verdict,),
                ).fetchall()
            else:
                rows = self._conn.execute("SELECT * FROM register ORDER BY id DESC").fetchall()
        return [dict(r) for r in rows]
