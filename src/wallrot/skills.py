"""Skills are Markdown files; their body is the system prompt for one step."""
from functools import lru_cache

from .config import ROOT


@lru_cache
def load_skill(name: str) -> str:
    raw = (ROOT / "skills" / name / "SKILL.md").read_text()
    if raw.startswith("---"):
        raw = raw.split("---", 2)[2]
    return raw.strip()
