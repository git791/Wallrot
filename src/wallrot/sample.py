"""Preloaded sample wall so anyone can try the full review flow without API keys."""
import io
import uuid

from PIL import Image, ImageDraw

from .schemas import Claim, Finding, Judgement, Notice, Verdict


def _sample_wall_jpeg() -> bytes:
    img = Image.new("RGB", (1200, 800), "#F1E9DC")
    draw = ImageDraw.Draw(img)

    cards = [
        (60, 70, 560, 390, "#FFFFFF", "#A63D22", "CHOKING FIRST AID (ADULT)",
         ["1. Give 5 abdominal thrusts.", "2. Repeat until airway clears.", "Do not give back blows."]),
        (620, 70, 1140, 390, "#FFFFFF", "#2F6B4F", "MENTAL HEALTH CRISIS LINE",
         ["Call or text 988", "Free, confidential, 24/7", "988 Suicide & Crisis Lifeline"]),
        (60, 430, 560, 730, "#FFFFFF", "#59616B", "CANTEEN OPENING HOURS",
         ["Mon-Fri: 8:00 AM - 2:30 PM", "Building B, Ground Floor", "Ask Meera for keys"]),
    ]
    for x0, y0, x1, y1, bg, pin, title, lines in cards:
        draw.rounded_rectangle([x0, y0, x1, y1], radius=10, fill=bg, outline="#D8CFC0", width=2)
        cx = (x0 + x1) // 2
        draw.ellipse([cx - 10, y0 + 14, cx + 10, y0 + 34], fill=pin)
        draw.text((x0 + 28, y0 + 54), title, fill="#12283A")
        for idx, line in enumerate(lines):
            draw.text((x0 + 28, y0 + 104 + idx * 36), line, fill="#4A5B68")

    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=90)
    return buf.getvalue()


def build_sample_scan() -> tuple[str, list[bytes], list[Finding]]:
    scan_id = f"sample-{uuid.uuid4().hex[:8]}"
    jpeg = _sample_wall_jpeg()
    findings = [
        Finding(
            id="smp-choke",
            notice=Notice(
                frame=0,
                title="Choking First Aid (Adult)",
                text="1. Give 5 abdominal thrusts. 2. Repeat until airway clears. Do not give back blows.",
                legible=True,
                box=[0.05, 0.0875, 0.4667, 0.4875],
            ),
            claim=Claim(
                text="Give 5 abdominal thrusts only; do not give back blows for a choking adult.",
                category="first_aid",
                population="adult",
                search_query="adult choking first aid guidelines",
            ),
            judgement=Judgement(
                verdict=Verdict.OUTDATED,
                source_url="https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-basic-life-support",
                quote="Rescuers should perform cycles of 5 back blows followed by 5 abdominal thrusts.",
                reason="AHA 2025 adult basic life support guidance pairs 5 back blows with 5 abdominal thrusts.",
            ),
        ),
        Finding(
            id="smp-988",
            notice=Notice(
                frame=0,
                title="Mental Health Crisis Line",
                text="Call or text 988. Free, confidential, 24/7. 988 Suicide & Crisis Lifeline.",
                legible=True,
                box=[0.5167, 0.0875, 0.95, 0.4875],
            ),
            claim=Claim(
                text="Call or text 988 for the Suicide & Crisis Lifeline, free and confidential 24/7.",
                category="helpline",
                population="any",
                search_query="988 suicide crisis lifeline number",
            ),
            judgement=Judgement(
                verdict=Verdict.CURRENT,
                source_url="https://988lifeline.org/",
                quote="Call or text 988. Free, confidential, available 24/7.",
                reason="Matches current official 988 Lifeline information.",
            ),
        ),
        Finding(
            id="smp-canteen",
            notice=Notice(
                frame=0,
                title="Canteen Opening Hours",
                text="Mon-Fri: 8:00 AM - 2:30 PM. Building B, Ground Floor.",
                legible=True,
                box=[0.05, 0.5375, 0.4667, 0.9125],
            ),
            claim=Claim(
                text="Canteen is open Mon-Fri 8:00 AM - 2:30 PM in Building B.",
                category="other",
                population="any",
                search_query="canteen opening hours building B",
            ),
            judgement=Judgement(
                verdict=Verdict.UNVERIFIABLE,
                reason="Local schedule; no official public authority source applies.",
            ),
        ),
    ]
    return scan_id, [jpeg], findings
