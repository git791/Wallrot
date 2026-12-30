"""Record a smooth browser walkthrough of Wallrot and convert it to MP4 via ffmpeg.

Usage:
    pip install playwright
    playwright install chromium
    python scripts/record_demo.py [path/to/poster.jpg]
"""
import subprocess
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:8000"
OUT = Path("runs/wallrot-demo.mp4")


def smooth_scroll(page, target_y: int, steps: int = 20, delay_ms: int = 45) -> None:
    current = page.evaluate("window.scrollY")
    for i in range(1, steps + 1):
        y = current + (target_y - current) * (i / steps)
        page.evaluate(f"window.scrollTo(0, {y})")
        page.wait_for_timeout(delay_ms)


def main() -> None:
    image_path = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None
    OUT.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=False)
            context = browser.new_context(
                viewport={"width": 1280, "height": 720},
                record_video_dir=tmp,
                record_video_size={"width": 1280, "height": 720},
            )
            page = context.new_page()
            page.goto(URL, wait_until="networkidle")
            page.wait_for_timeout(1500)

            # Scroll through the 3D hero story
            smooth_scroll(page, 420, steps=25, delay_ms=55)
            page.wait_for_timeout(900)
            smooth_scroll(page, 840, steps=25, delay_ms=55)
            page.wait_for_timeout(900)

            # Click Poster #3 chip to open its 3D note
            page.get_by_role("button", name="Choking First Aid (Adult)").click()
            page.wait_for_timeout(1800)
            page.get_by_role("button", name="Close note").click()
            page.wait_for_timeout(600)

            smooth_scroll(page, 0, steps=20, delay_ms=35)
            page.wait_for_timeout(600)

            if image_path and image_path.exists():
                page.get_by_role("button", name="Scan your own wall").click()
                page.wait_for_timeout(700)
                page.select_option("#country-select", "US")
                page.set_input_files("#wall-file", str(image_path))
                page.wait_for_timeout(700)
                page.get_by_role("button", name="Start check").click()
                page.get_by_text("Review wall").wait_for(timeout=120000)
            else:
                page.get_by_role("button", name="Try the sample wall").click()
                page.get_by_text("Review wall").wait_for(timeout=15000)

            page.wait_for_timeout(1600)

            # Open the first (Outdated) finding
            page.locator("ul[aria-label='Findings list'] button").first.click()
            page.wait_for_timeout(2200)

            # Approve if in dry-run (no token input visible)
            approve_btn = page.get_by_role("button", name="Approve & file")
            if approve_btn.is_visible() and not page.locator("#approve-token").is_visible():
                approve_btn.click()
                page.wait_for_timeout(1500)

            # Back to wall, then open Register
            page.get_by_role("button", name="← Back to wall").click()
            page.wait_for_timeout(1000)
            page.get_by_role("button", name="Register").click()
            page.wait_for_timeout(2000)

            video_path = page.video.path()
            context.close()
            browser.close()

        subprocess.run(
            ["ffmpeg", "-y", "-i", str(video_path), "-c:v", "libx264", "-pix_fmt", "yuv420p", str(OUT)],
            check=True,
        )
    print(f"Saved demo video to {OUT}")


if __name__ == "__main__":
    main()
