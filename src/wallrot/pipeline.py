"""The orchestrator. A fixed graph, so every run is traceable and repeatable."""
import uuid
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor

from .config import Settings, authorities
from .evidence import Evidence
from .gate import gate
from .llm import TokenFactory
from .schemas import (Challenge, Claim, Claims, Finding, Judgement, Notice, Notices,
                      Source, Verdict)
from .skills import load_skill


class Pipeline:
    def __init__(self, llm: TokenFactory, evidence: Evidence, settings: Settings):
        self.llm, self.evidence, self.s = llm, evidence, settings

    def perceive(self, frame_no: int, jpeg: bytes) -> list[Notice]:  # L1
        out = self.llm.structured(self.s.vl_model, load_skill("read-notice"),
                                  "Read every notice in this frame.", Notices, [jpeg])
        return [n.model_copy(update={"frame": frame_no}) for n in out.notices if n.legible]

    def claims(self, notice: Notice) -> list[Claim]:  # L2
        return self.llm.structured(self.s.fast_model, load_skill("extract-claims"),
                                   f"<notice>{notice.text}</notice>", Claims).claims

    def judge(self, claim: Claim, sources: list[Source], jpeg: bytes) -> Judgement:  # L4
        docs = "\n\n".join(f'<source url="{s.url}">\n{s.text}\n</source>' for s in sources)
        user = (f"Country: {self.s.country}\nPopulation: {claim.population}\n"
                f"Printed claim: {claim.text}\n\n{docs}")
        first = self.llm.structured(self.s.vl_model, load_skill("verify-claim"),
                                    user, Judgement, [jpeg])
        if first.verdict is not Verdict.OUTDATED:
            return first
        second = self.llm.structured(
            self.s.vl_model, load_skill("challenge-verdict"),
            f"{user}\n\nProposed: {first.model_dump_json()}", Challenge, [jpeg])
        if not second.upheld:
            return Judgement(verdict=Verdict.UNVERIFIABLE, reason=f"Disputed: {second.reason}")
        return first

    def check(self, notice: Notice, claim: Claim, jpeg: bytes) -> Finding:
        domains = authorities(self.s.country, claim.category)
        sources = self.evidence.search(claim.search_query, domains)
        if sources:
            judgement = gate(self.judge(claim, sources, jpeg), sources, domains)
        else:
            judgement = Judgement(verdict=Verdict.UNVERIFIABLE,
                                  reason="No official source found")
        return Finding(id=uuid.uuid4().hex[:8], notice=notice, claim=claim,
                       judgement=judgement)

    def run(self, frames: list[bytes],
            emit: Callable[[str, object], None] = lambda *_: None) -> list[Finding]:
        findings: list[Finding] = []
        seen: set[str] = set()
        def safe(step, label, *args):  # a bad frame or notice must not end the scan
            try:
                return step(*args)
            except Exception as exc:
                emit("error", {"step": label, "error": type(exc).__name__})
                return []

        tasks: list[tuple[Notice, Claim, bytes]] = []
        with ThreadPoolExecutor(max_workers=4) as pool:
            for frame_no, notices in enumerate(pool.map(
                    lambda i: safe(self.perceive, "read", i, frames[i]), range(len(frames)))):
                for notice in notices:
                    emit("notice", notice)
                    for claim in safe(self.claims, "claims", notice):
                        key = f"{claim.category}|{claim.population}|{claim.text.lower()}"
                        if key in seen:
                            continue
                        seen.add(key)
                        tasks.append((notice, claim, frames[frame_no]))

            futures = [pool.submit(self.check, n, c, jpg) for n, c, jpg in tasks]
            for (_, claim, _), fut in zip(tasks, futures):
                try:
                    finding = fut.result()
                except Exception as exc:  # one bad claim must not end the scan
                    emit("error", {"claim": claim.text, "error": type(exc).__name__})
                    continue
                findings.append(finding)
                emit("finding", finding)
        return findings
