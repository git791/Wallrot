import io
import subprocess

from fastapi.testclient import TestClient
from PIL import Image

from wallrot import api
from wallrot.frames import from_video
from wallrot.schemas import Claim, Finding, Judgement, Notice, Verdict

client = TestClient(api.app)


def seed():
    f = Finding(
        id="f1",
        notice=Notice(title="<Choking>", text="x", legible=True, box=[0, 0, 1, 1]),
        claim=Claim(text="x", category="first_aid", search_query="q"),
        judgement=Judgement(verdict=Verdict.OUTDATED, source_url="https://heart.org/a",
                            quote="five back blows then thrusts"))
    buf = io.BytesIO()
    Image.new("RGB", (8, 8)).save(buf, "JPEG")
    api.SCANS["s1"] = {"status": "done", "events": [], "findings": {"f1": f},
                       "frames": [buf.getvalue()]}


def test_approve_then_replacement_is_escaped(tmp_path, monkeypatch):
    monkeypatch.setenv("WALLROT_DB_PATH", str(tmp_path / "wallrot.db"))
    monkeypatch.setenv("WALLROT_DRY_RUN", "true")
    api.SCANS.clear()
    seed()
    base = "/api/scans/s1/findings/f1"
    assert client.get(base + "/replacement").status_code == 409
    assert client.post(base + "/approve").status_code == 200
    assert client.post(base + "/approve").status_code == 409
    page = client.get(base + "/replacement").text
    assert "&lt;Choking&gt;" in page and "<Choking>" not in page
    assert client.get("/api/scans/s1/frames/0").status_code == 200
    assert client.get("/api/scans/s1/frames/9").status_code == 404


def test_live_mode_needs_a_token(monkeypatch):
    monkeypatch.setenv("WALLROT_DRY_RUN", "false")
    monkeypatch.delenv("WALLROT_APPROVE_TOKEN", raising=False)
    seed()
    assert client.post("/api/scans/s1/findings/f1/approve").status_code == 401


def test_bad_upload_is_refused():
    r = client.post("/api/scans", files={"file": ("a.jpg", b"not an image", "image/jpeg")})
    assert r.status_code == 415


def test_video_frames(tmp_path):
    clip = tmp_path / "c.mp4"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i",
                    "testsrc=duration=2:size=320x240:rate=10", str(clip)], check=True)
    assert from_video(clip, limit=40)


def test_sample_scan_persistence_and_register(tmp_path, monkeypatch):
    monkeypatch.setenv("WALLROT_DB_PATH", str(tmp_path / "wallrot.db"))
    monkeypatch.setenv("WALLROT_DRY_RUN", "true")
    api.SCANS.clear()

    assert client.get("/api/health").json()["ok"] is True
    assert "US" in client.get("/api/countries").json()["countries"]

    r = client.post("/api/scans/sample")
    assert r.status_code == 201
    scan_id = r.json()["scan_id"]

    # Clear in-memory cache to prove SQLite reload works
    api.SCANS.clear()
    scan = client.get(f"/api/scans/{scan_id}").json()
    assert scan["status"] == "done"
    assert len(scan["findings"]) == 3
    assert client.get(f"/api/scans/{scan_id}/frames/0").status_code == 200

    # Approve outdated sample finding and verify register + replacement
    assert client.post(f"/api/scans/{scan_id}/findings/smp-choke/approve").status_code == 200
    reg = client.get("/api/register").json()["entries"]
    assert len(reg) == 1
    assert reg[0]["finding_id"] == "smp-choke"
    assert client.get(f"/api/scans/{scan_id}/findings/smp-choke/replacement").status_code == 200

    # Dismiss another finding
    assert client.post(f"/api/scans/{scan_id}/findings/smp-canteen/dismiss").status_code == 200
    api.SCANS.clear()
    assert "smp-canteen" in client.get(f"/api/scans/{scan_id}").json()["dismissed"]


def test_unknown_country_and_rate_limit(tmp_path, monkeypatch):
    monkeypatch.setenv("WALLROT_DB_PATH", str(tmp_path / "wallrot.db"))
    monkeypatch.setenv("WALLROT_RATE_LIMIT", "1")
    api._requests_by_ip.clear()

    buf = io.BytesIO()
    Image.new("RGB", (8, 8)).save(buf, "JPEG")

    bad = client.post("/api/scans", files={"file": ("a.jpg", buf.getvalue(), "image/jpeg")},
                      data={"country": "ZZ"})
    assert bad.status_code == 400

    # Consume 1 allowed slot with an invalid image (after rate limit check)
    first = client.post("/api/scans", files={"file": ("a.jpg", b"bad", "image/jpeg")},
                        data={"country": "US"})
    assert first.status_code == 415

    second = client.post("/api/scans", files={"file": ("a.jpg", b"bad", "image/jpeg")},
                         data={"country": "US"})
    assert second.status_code == 429


def test_serves_built_frontend():
    r = client.get("/")
    assert r.status_code == 200
    assert "Wallrot" in r.text
