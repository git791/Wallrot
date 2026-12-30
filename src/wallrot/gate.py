"""L5: the policy gate. Models propose, code disposes."""
import re

from .evidence import on_allowlist
from .schemas import Judgement, Source, Verdict

MIN_QUOTE_WORDS = 4


def _norm(text: str) -> str:
    return re.sub(r"\W+", " ", text).lower().strip()


def gate(j: Judgement, sources: list[Source], domains: list[str]) -> Judgement:
    """A verdict survives only if its quote is really in an official page we fetched."""
    if j.verdict is Verdict.UNVERIFIABLE:
        return j

    def reject(why: str) -> Judgement:
        return Judgement(verdict=Verdict.UNVERIFIABLE, reason=f"Gate: {why}")

    source = next((s for s in sources if s.url == j.source_url), None)
    if source is None:
        return reject("cited page was not retrieved")
    if not on_allowlist(source.url, domains):
        return reject("source is not an official domain")
    quote = _norm(j.quote)
    # phone numbers are short, so a quote with 3+ digits may be shorter
    if len(quote.split()) < MIN_QUOTE_WORDS and sum(c.isdigit() for c in quote) < 3:
        return reject("quote too short to prove anything")
    if f" {quote} " not in f" {_norm(source.text)} ":
        return reject("quote does not appear in the source")
    return j
