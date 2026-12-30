"""L3: retrieval, restricted to official domains, cached to save Tavily credits."""
import hashlib
import json
import os
import threading
from pathlib import Path
from urllib.parse import urlparse

from tavily import TavilyClient

from .schemas import Source


def on_allowlist(url: str, domains: list[str]) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return urlparse(url).scheme == "https" and any(
        host == d or host.endswith("." + d) for d in domains
    )


class Evidence:
    def __init__(self, client: TavilyClient | None = None, cache: Path = Path("runs/cache"),
                 budget: int = 60):
        self.client = client or TavilyClient(api_key=os.environ["TAVILY_API_KEY"])
        self.cache = cache
        self.budget = budget
        self._lock = threading.Lock()

    def search(self, query: str, domains: list[str]) -> list[Source]:
        if not domains:
            return []  # never fall back to the open web
        key = hashlib.sha256(json.dumps([query, sorted(domains)]).encode()).hexdigest()
        hit = self.cache / f"{key}.json"
        with self._lock:
            if hit.exists():
                return [Source(**s) for s in json.loads(hit.read_text())]
            if self.budget <= 0:
                return []
            self.budget -= 1
        res = self.client.search(query, include_domains=domains, max_results=4,
                                 search_depth="basic", include_raw_content="markdown")
        sources = [
            Source(url=r["url"], title=r.get("title", ""),
                   text=(r.get("raw_content") or r.get("content") or "")[:6000])
            for r in res.get("results", [])
            if on_allowlist(r["url"], domains)
        ]
        with self._lock:
            self.cache.mkdir(parents=True, exist_ok=True)
            hit.write_text(json.dumps([s.model_dump() for s in sources]))
        return sources
