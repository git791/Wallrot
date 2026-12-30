from types import SimpleNamespace

import pytest
from PIL import Image, ImageDraw

from wallrot.actions import Actions
from wallrot.config import Settings, authorities
from wallrot.evidence import Evidence, on_allowlist
from wallrot.frames import select
from wallrot.gate import gate
from wallrot.llm import TokenFactory
from wallrot.pipeline import Pipeline
from wallrot.schemas import Claim, Finding, Judgement, Notice, Source, Verdict
from wallrot.skills import load_skill

URL = "https://cpr.heart.org/page"
TEXT = "Rescuers should perform cycles of 5 back blows followed by 5 abdominal thrusts."
SRC = [Source(url=URL, text=TEXT)]


def verdict(**kw):
    base = dict(verdict=Verdict.OUTDATED, source_url=URL,
                quote="5 back blows followed by 5 abdominal thrusts")
    return Judgement(**{**base, **kw})


def test_gate_passes_a_real_quote():
    assert gate(verdict(), SRC, ["heart.org"]).verdict is Verdict.OUTDATED


@pytest.mark.parametrize("bad", [
    {"quote": "give five chest thrusts straight away"},
    {"quote": "back blows"},
    {"source_url": "https://cpr.heart.org/other"},
])
def test_gate_rejects_unsupported_verdicts(bad):
    assert gate(verdict(**bad), SRC, ["heart.org"]).verdict is Verdict.UNVERIFIABLE


def test_allowlist_is_not_fooled_by_lookalikes():
    assert on_allowlist(URL, ["heart.org"])
    assert not on_allowlist("https://heart.org.evil.com/x", ["heart.org"])
    assert not on_allowlist("https://notheart.org/x", ["heart.org"])
    assert not on_allowlist("http://heart.org/x", ["heart.org"])


def test_unknown_country_never_searches_open_web(tmp_path):
    assert authorities("ZZ", "first_aid") == []
    assert Evidence(client=object(), cache=tmp_path).search("q", []) == []


def test_frame_selection_drops_duplicates():
    a = Image.new("RGB", (200, 200), "white")
    ImageDraw.Draw(a).rectangle([0, 0, 90, 200], fill="black")
    b = Image.new("RGB", (200, 200), "black")
    ImageDraw.Draw(b).rectangle([0, 0, 90, 200], fill="white")
    assert len(select([a, a.copy(), b, b.copy()], limit=10)) == 2


def test_no_action_without_approval():
    f = Finding(id="1", judgement=verdict(),
                notice=Notice(title="Choking", text="x", legible=True, box=[0, 0, 1, 1]),
                claim=Claim(text="x", category="first_aid", search_query="q"))
    actions = Actions(Settings(dry_run=True))
    with pytest.raises(PermissionError):
        actions.file(f)
    f.approved = True
    done = actions.file(f)
    assert [d["tool"].split("_")[0] for d in done] == ["GOOGLESHEETS", "GMAIL", "GOOGLECALENDAR"]
    assert all(d["dry_run"] for d in done)


class FakeChat:
    """Stands in for Token Factory: answers by which schema was asked for."""
    def __init__(self, upheld=True):
        self.upheld = upheld
        self.chat = SimpleNamespace(completions=self)

    def create(self, **kw):
        props = kw["response_format"]["json_schema"]["schema"]["properties"]
        if "notices" in props:
            body = ('{"notices":[{"title":"Choking","text":"Abdominal thrusts only",'
                    '"legible":true,"box":[0,0,1,1]}]}')
        elif "claims" in props:
            body = ('{"claims":[{"text":"Abdominal thrusts only","category":"first_aid",'
                    '"population":"adult","search_query":"adult choking"}]}')
        elif "upheld" in props:
            body = '{"upheld":%s}' % str(self.upheld).lower()
        else:
            body = verdict().model_dump_json()
        msg = SimpleNamespace(content=body)
        return SimpleNamespace(usage=None, choices=[SimpleNamespace(message=msg)])


class FakeTavily:
    def search(self, query, **kw):
        return {"results": [{"url": URL, "raw_content": TEXT}]}


@pytest.mark.parametrize("upheld,expected", [(True, Verdict.OUTDATED),
                                             (False, Verdict.UNVERIFIABLE)])
def test_pipeline_end_to_end(tmp_path, upheld, expected):
    pipe = Pipeline(TokenFactory(FakeChat(upheld)),
                    Evidence(FakeTavily(), cache=tmp_path), Settings(country="US"))
    [finding] = pipe.run([b"jpeg"])
    assert finding.judgement.verdict is expected


@pytest.mark.parametrize("name", ["read-notice", "extract-claims", "verify-claim",
                                  "challenge-verdict", "draft-correction", "file-actions"])
def test_every_skill_loads(name):
    assert len(load_skill(name)) > 100


def test_a_failing_frame_does_not_end_the_scan(tmp_path):
    class Broken(FakeChat):
        def create(self, **kw):
            raise TimeoutError

    events = []
    pipe = Pipeline(TokenFactory(Broken()), Evidence(FakeTavily(), cache=tmp_path), Settings())
    assert pipe.run([b"a", b"b"], lambda kind, data: events.append(kind)) == []
    assert events == ["error", "error"]
