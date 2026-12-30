"""HTTP API. Persists scans and register to SQLite; also serves built frontend if present."""
import io
import json
import os
import secrets
import tempfile
import threading
import time
import uuid
from collections import defaultdict
from dataclasses import replace
from pathlib import Path

from fastapi import FastAPI, Form, Header, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, HTMLResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image

from .actions import Actions
from .config import ROOT, Settings, countries
from .correction import render
from .evidence import Evidence
from .frames import from_video, to_jpeg
from .llm import TokenFactory
from .pipeline import Pipeline
from .sample import build_sample_scan
from .store import Store

MAX_BYTES = 80 * 1024 * 1024
app = FastAPI(title="Wallrot")
SCANS: dict[str, dict] = {}
_slots = threading.Semaphore(2)
_rate_lock = threading.Lock()
_requests_by_ip: dict[str, list[float]] = defaultdict(list)
_store: Store | None = None
_store_path: Path | None = None


def get_store() -> Store:
    global _store, _store_path
    path = Settings().db_path
    if _store is None or _store_path != path:
        _store = Store(path)
        _store_path = path
    return _store


def _check_rate_limit(ip: str, limit: int, window: float = 3600.0) -> None:
    if limit <= 0:
        return
    now = time.monotonic()
    with _rate_lock:
        recent = [t for t in _requests_by_ip[ip] if now - t < window]
        if len(recent) >= limit:
            _requests_by_ip[ip] = recent
            raise HTTPException(429, "rate limit exceeded, try again later")
        recent.append(now)
        _requests_by_ip[ip] = recent


def _work(scan_id: str, frames: list[bytes], country: str):
    scan = SCANS[scan_id]
    settings = replace(Settings(), country=country)
    store = get_store()
    try:
        pos = 0

        def emit(kind, data):
            data = data.model_dump() if hasattr(data, "model_dump") else data
            scan["events"].append({"type": kind, "data": data})

        pipe = Pipeline(TokenFactory(), Evidence(budget=settings.max_searches), settings)
        for f in pipe.run(frames, emit):
            scan["findings"][f.id] = f
            store.save_finding(scan_id, pos, f)
            pos += 1
        scan["status"] = "done"
        store.set_status(scan_id, "done")
    except Exception as exc:
        scan["status"] = "failed"
        store.set_status(scan_id, "failed")
        scan["events"].append({"type": "error", "data": {"error": type(exc).__name__}})
    finally:
        _slots.release()


@app.get("/api/health")
def health():
    s = Settings()
    return {"ok": True, "dry_run": s.dry_run, "country": s.country}


@app.get("/api/countries")
def list_countries():
    return {"countries": countries(), "default": Settings().country}


@app.post("/api/scans", status_code=202)
def create_scan(request: Request, file: UploadFile, country: str = Form("")):
    s = Settings()
    chosen_country = (country or s.country).upper()
    if chosen_country not in countries():
        raise HTTPException(400, f"unsupported country: {chosen_country}")
    client_ip = request.client.host if request.client else "unknown"
    _check_rate_limit(client_ip, s.rate_limit)

    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "file too large")
    try:
        if (file.content_type or "").startswith("video/"):
            with tempfile.TemporaryDirectory() as tmp:
                path = Path(tmp) / "upload.bin"
                path.write_bytes(data)
                frames = from_video(path, s.max_frames)
        else:
            frames = [to_jpeg(Image.open(io.BytesIO(data)))]
    except Exception:  # any decoder failure is the uploader's problem
        raise HTTPException(415, "could not decode the upload")
    if not _slots.acquire(blocking=False):
        raise HTTPException(429, "busy, try again shortly")
    scan_id = uuid.uuid4().hex
    SCANS[scan_id] = {
        "status": "running", "country": chosen_country,
        "events": [], "findings": {}, "frames": frames, "dismissed": set(),
    }
    get_store().create_scan(scan_id, chosen_country, frames, status="running")
    threading.Thread(target=_work, args=(scan_id, frames, chosen_country), daemon=True).start()
    return {"scan_id": scan_id, "frames": len(frames), "country": chosen_country}


@app.post("/api/scans/sample", status_code=201)
def create_sample_scan():
    scan_id, frames, findings = build_sample_scan()
    store = get_store()
    store.create_scan(scan_id, "US", frames, status="done")
    f_map = {}
    for pos, f in enumerate(findings):
        f_map[f.id] = f
        store.save_finding(scan_id, pos, f)
    SCANS[scan_id] = {
        "status": "done", "country": "US",
        "events": [], "findings": f_map, "frames": frames, "dismissed": set(),
    }
    return {"scan_id": scan_id, "frames": len(frames), "country": "US"}


def _scan(scan_id: str) -> dict:
    if scan_id in SCANS:
        return SCANS[scan_id]
    loaded = get_store().get_scan(scan_id)
    if loaded is None:
        raise HTTPException(404, "unknown scan")
    SCANS[scan_id] = loaded
    return loaded


@app.get("/api/scans/{scan_id}")
def get_scan(scan_id: str):
    s = _scan(scan_id)
    return {
        "scan_id": scan_id,
        "status": s["status"],
        "country": s.get("country", Settings().country),
        "frames": len(s["frames"]),
        "findings": list(s["findings"].values()),
        "dismissed": sorted(s.get("dismissed", set())),
    }


@app.get("/api/scans/{scan_id}/events")
def events(scan_id: str):
    scan = _scan(scan_id)

    def stream():
        sent = 0
        while True:
            while sent < len(scan["events"]):
                yield f"data: {json.dumps(scan['events'][sent], default=str)}\n\n"
                sent += 1
            if scan["status"] != "running" and sent == len(scan["events"]):
                yield f"data: {json.dumps({'type': scan['status']})}\n\n"
                return
            time.sleep(0.3)

    return StreamingResponse(stream(), media_type="text/event-stream")


@app.post("/api/scans/{scan_id}/findings/{finding_id}/approve")
def approve(scan_id: str, finding_id: str, x_approve_token: str = Header("")):
    settings = Settings()
    expected = os.getenv("WALLROT_APPROVE_TOKEN", "")
    if not settings.dry_run and not (
            expected and secrets.compare_digest(x_approve_token.encode(), expected.encode())):
        raise HTTPException(401, "live actions need an approval token")
    scan = _scan(scan_id)
    finding = scan["findings"].get(finding_id)
    if finding is None:
        raise HTTPException(404, "unknown finding")
    if finding.judgement.verdict == "unverifiable":
        raise HTTPException(409, "unverifiable findings cannot be filed")
    if finding.approved:
        raise HTTPException(409, "already filed")
    finding.approved = True
    try:
        actions = Actions(settings).file(finding)
    except Exception as exc:
        finding.approved = False
        raise HTTPException(502, f"Action failed: {exc}") from exc
    country = scan.get("country", settings.country)
    get_store().mark_approved(scan_id, finding, country, settings.dry_run)
    return {"actions": actions}


@app.post("/api/scans/{scan_id}/findings/{finding_id}/dismiss")
def dismiss(scan_id: str, finding_id: str):
    scan = _scan(scan_id)
    if finding_id not in scan["findings"]:
        raise HTTPException(404, "unknown finding")
    scan.setdefault("dismissed", set()).add(finding_id)
    get_store().mark_dismissed(scan_id, finding_id)
    return {"dismissed": True}


@app.get("/api/scans/{scan_id}/frames/{n}")
def frame(scan_id: str, n: int):
    frames = _scan(scan_id)["frames"]
    if not 0 <= n < len(frames):
        raise HTTPException(404, "unknown frame")
    return Response(frames[n], media_type="image/jpeg")


@app.get("/api/scans/{scan_id}/findings/{finding_id}/replacement")
def replacement(scan_id: str, finding_id: str):
    finding = _scan(scan_id)["findings"].get(finding_id)
    if finding is None:
        raise HTTPException(404, "unknown finding")
    try:
        return HTMLResponse(render(finding))
    except PermissionError as exc:
        raise HTTPException(409, str(exc))


@app.get("/api/register")
def register(verdict: str = ""):
    return {"entries": get_store().list_register(verdict)}


_dist = ROOT / "frontend" / "dist"
if _dist.is_dir():
    _assets = _dist / "assets"
    if _assets.is_dir():
        app.mount("/assets", StaticFiles(directory=str(_assets)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(404)
        candidate = _dist / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(_dist / "index.html")
