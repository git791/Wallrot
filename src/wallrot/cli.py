import argparse
import json
import sys
from pathlib import Path

from PIL import Image

from .config import Settings
from .evidence import Evidence
from .frames import from_video, to_jpeg
from .llm import TokenFactory
from .pipeline import Pipeline


def main():
    ap = argparse.ArgumentParser(prog="wallrot")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("doctor", help="check the model IDs exist on Token Factory")
    scan = sub.add_parser("scan", help="scan a photo or video")
    scan.add_argument("path", type=Path)
    args = ap.parse_args()
    s = Settings()
    if args.cmd == "doctor":
        ids = {m.id for m in TokenFactory().client.models.list()}
        for model in (s.vl_model, s.fast_model):
            print("ok     " if model in ids else "MISSING", model)
        sys.exit(0 if {s.vl_model, s.fast_model} <= ids else 1)
    is_image = args.path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}
    frames = [to_jpeg(Image.open(args.path))] if is_image else from_video(args.path, s.max_frames)
    findings = Pipeline(TokenFactory(), Evidence(budget=s.max_searches), s).run(frames)
    print(json.dumps([f.model_dump() for f in findings], indent=2))
