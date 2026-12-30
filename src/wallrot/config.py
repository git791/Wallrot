import json
import os
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(os.getenv("WALLROT_ROOT", Path(__file__).resolve().parents[2]))
TOKEN_FACTORY_URL = "https://api.tokenfactory.nebius.com/v1/"


def _env(name: str, default: str = ""):
    return field(default_factory=lambda: os.getenv(name, default))


@dataclass(frozen=True)
class Settings:
    vl_model: str = _env("WALLROT_VL_MODEL", "nvidia/Nemotron-3.5-Super-VL")
    fast_model: str = _env("WALLROT_FAST_MODEL", "nvidia/Nemotron-3_5-Lightning")
    country: str = _env("WALLROT_COUNTRY", "US")
    user_id: str = _env("WALLROT_USER_ID", "demo-user")
    sheet_id: str = _env("WALLROT_SHEET_ID")
    owner_email: str = _env("WALLROT_OWNER_EMAIL")
    dry_run: bool = field(
        default_factory=lambda: os.getenv("WALLROT_DRY_RUN", "true").lower() != "false"
    )
    db_path: Path = field(
        default_factory=lambda: Path(os.getenv("WALLROT_DB_PATH", str(ROOT / "runs" / "wallrot.db")))
    )
    rate_limit: int = field(
        default_factory=lambda: int(os.getenv("WALLROT_RATE_LIMIT", "10"))
    )
    max_frames: int = 40
    max_searches: int = 60


def countries() -> list[str]:
    """Country codes configured in data/authorities.json."""
    table = json.loads((ROOT / "data" / "authorities.json").read_text())
    return list(table.keys())


def authorities(country: str, category: str) -> list[str]:
    """Official domains for a country. Unknown country or category -> empty list."""
    table = json.loads((ROOT / "data" / "authorities.json").read_text())
    return table.get(country, {}).get(category, [])
