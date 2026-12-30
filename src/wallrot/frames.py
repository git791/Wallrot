"""L0: deterministic ingest. No model sees a blurry or duplicate frame."""
import io
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps, ImageStat

_LAPLACIAN = ImageFilter.Kernel((3, 3), [0, 1, 0, 1, -4, 1, 0, 1, 0], scale=1, offset=128)


def sharpness(img: Image.Image) -> float:
    return ImageStat.Stat(img.convert("L").filter(_LAPLACIAN)).var[0]


def dhash(img: Image.Image) -> int:
    px = img.convert("L").resize((9, 8)).tobytes()
    bits = 0
    for row in range(8):
        for col in range(8):
            bits = (bits << 1) | (px[row * 9 + col] > px[row * 9 + col + 1])
    return bits


def to_jpeg(img: Image.Image, side: int = 1600) -> bytes:
    img = ImageOps.exif_transpose(img).convert("RGB")
    img.thumbnail((side, side))
    out = io.BytesIO()
    img.save(out, "JPEG", quality=88)
    return out.getvalue()


def select(images: list[Image.Image], limit: int, max_distance: int = 6) -> list[Image.Image]:
    """Keep the sharpest of each run of near-identical frames, in film order."""
    groups: list[tuple[int, Image.Image]] = []
    for img in images:
        h = dhash(img)
        if groups and bin(groups[-1][0] ^ h).count("1") <= max_distance:
            if sharpness(img) > sharpness(groups[-1][1]):
                groups[-1] = (h, img)
        else:
            groups.append((h, img))
    kept = [g[1] for g in groups]
    if len(kept) > limit:
        step = len(kept) / limit
        kept = [kept[int(i * step)] for i in range(limit)]
    return kept


def from_video(path: Path, limit: int, fps: int = 2) -> list[bytes]:
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(
            ["ffmpeg", "-nostdin", "-loglevel", "error", "-i", str(path.resolve()),
             "-t", "180", "-vf", f"fps={fps}", f"{tmp}/%05d.jpg"],
            check=True, timeout=180,
        )
        images = [Image.open(p).copy() for p in sorted(Path(tmp).glob("*.jpg"))]
    return [to_jpeg(i) for i in select(images, limit)]
