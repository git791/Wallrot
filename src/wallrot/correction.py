"""Printable replacement notice. No model writes safety text: only the official quote is used."""
from datetime import date
from html import escape

from .schemas import Finding, Verdict


def render(f: Finding, today: date | None = None) -> str:
    if f.judgement.verdict is not Verdict.OUTDATED or not f.approved:
        raise PermissionError("only approved, outdated findings get a replacement")
    j, day = f.judgement, (today or date.today()).isoformat()
    return (
        '<!doctype html><meta charset="utf-8"><title>Replacement notice</title>'
        '<style>body{font:20px/1.5 system-ui;max-width:40rem;margin:3rem auto;color:#12283A}'
        "blockquote{font-size:28px;border-left:8px solid #A63D22;margin:0;padding-left:1rem}</style>"
        f"<h1>{escape(f.notice.title)}</h1><blockquote>{escape(j.quote)}</blockquote>"
        f"<p>Source: {escape(j.source_url)}<br>Checked {day}</p>"
        "<p>Check the source before relying on this notice.</p>"
    )
