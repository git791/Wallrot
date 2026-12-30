# Wallrot

**Film a wall. Every notice is checked against current official sources.**

Live demo: https://wallrot.onrender.com/

Wallrot reads printed posters and notices, checks each claim against official sources for your country, shows the exact proof, and helps you replace what is outdated. When it cannot prove something, it marks it **unverifiable**.

---

## Demo

![Wallrot walkthrough](assets/demo.gif)

| Interactive 3D Wall | Review Wall (Sorted Outdated First) |
| --- | --- |
| ![Interactive 3D Wall](assets/landing.png) | ![Review Wall](assets/review.png) |

| Side-by-Side Official Quote | Persistent Notice Register |
| --- | --- |
| ![Side-by-Side Official Quote](assets/finding.png) | ![Persistent Notice Register](assets/register.png) |

---

## The Problem

Printed notices outlive the facts on them. First-aid steps, crisis helpline numbers, workplace rules, and government form editions change, while the poster on the wall keeps stating old advice. Nobody is assigned to re-read every corridor noticeboard, and even careful staff rarely notice when a poster goes stale.

Guidance also depends on location. For example, US adult choking guidance pairs 5 back blows with 5 abdominal thrusts, while Australian guidance uses chest thrusts, and helpline numbers differ by country. A checker must know which country the wall is in.

## Who It Is For

- **School administrators**: Check safety and helpline posters before inspections.
- **Clinic and hostel managers**: Stop giving residents and patients outdated phone numbers or instructions.
- **Safety officers and facility teams**: Keep dated proof that noticeboards were checked and replaced.

## The Solution

Wallrot turns a phone video or photo of a noticeboard into a verified checklist:

1. **Choose the country** so only that country's official websites are searched.
2. **Film the wall slowly or upload a photo** (avoiding faces and personal details).
3. **Review findings sorted outdated first**, with the printed words beside the highlighted official quote.
4. **Approve or dismiss**. Nothing is filed or drafted without human approval.
5. **Print the replacement notice** generated from the verified official quote.

## Why This Approach

**Models propose, code disposes.**

AI models are good at reading messy photos and comparing wording, but they should never be trusted to invent safety facts or trigger external tools on their own. Wallrot separates model reasoning from deterministic Python code:

- **No open-web search**: Tavily queries are restricted to an allowlist of official domains (`data/authorities.json`) over HTTPS.
- **No unsupported verdicts**: A `current` or `outdated` verdict survives only if `gate.py` finds the exact normalized quote inside a fetched official page.
- **Second-pass challenge**: Every `outdated` verdict is challenged by a second model call to catch country, age-group, or wording mistakes before a person sees it.
- **`unverifiable` is a feature**: If no official quote proves or disproves a claim, Wallrot refuses to guess and disables filing.
- **Human-in-the-loop actions**: Emails are only drafted (never sent), and actions run only after explicit approval.

---

## Architecture and Layers

```mermaid
flowchart LR
  V[Video or photo] --> I[L0 Ingest: sharpness and dedupe]
  I --> R[L1 Reader: Nemotron 3.5 Super VL]
  R --> C[L2 Claimer: Nemotron 3.5 Lightning]
  C --> E[L3 Evidence: Tavily allowlist]
  E --> J[L4 Verifier and Challenger: Super VL]
  J --> G[L5 Policy gate: Python code]
  G --> H[L6 Human approval]
  H --> A[L7 Actions: Composio]
```

| Layer | Module | Role | If it fails |
| --- | --- | --- | --- |
| L0 Ingest | `frames.py` | Extracts frames via `ffmpeg`, drops duplicates (`dhash`), keeps sharpest | Returns `415` for unreadable upload |
| L1 Reader | `pipeline.py`, `llm.py` | Transcribes legible notices verbatim with bounding boxes | Emits error event, continues scan |
| L2 Claimer | `pipeline.py`, `llm.py` | Splits notice text into checkable claims with category and population | Emits error event, continues scan |
| L3 Evidence | `evidence.py` | Searches country-allowlisted official domains via Tavily (cached) | Verdict becomes `unverifiable` |
| L4 Verifier and Challenger | `pipeline.py`, `llm.py` | Compares claim to official text, then challenges any `outdated` verdict | Disputed verdict becomes `unverifiable` |
| L5 Policy gate | `gate.py` | Verifies cited URL is allowlisted and quote exists verbatim in source text | Downgrades verdict to `unverifiable` |
| L6 Human approval | `api.py` | Requires explicit click (and token in live mode) before filing | No action runs |
| L7 Actions | `actions.py`, `correction.py` | Appends Google Sheet row, creates Gmail draft, books 180-day Calendar re-check, renders HTML replacement | Dry-run preview when `WALLROT_DRY_RUN=true` |

---

## User Experience and Workflow

1. **Landing page**: Interactive 3D noticeboard (`Hero.tsx`) with scroll-linked story and a one-click **Try the sample wall** button (works with no signup and no API keys).
2. **Capture**: Drag-and-drop photo/video upload, country selector (`US`, `AU`, `GB`, `IN`), and filming guidance.
3. **Scanning**: Live Server-Sent Events (SSE) stream frames and findings onto the board as they finish.
4. **Review wall**: Interactive bounding boxes on the wall photo synchronized with a findings list sorted `Outdated`, `Unverifiable`, then `Current` (always shown with icon plus text, never colour alone).
5. **Finding detail**: Side-by-side comparison of the printed claim and the highlighted official quote, link to the official page, **Approve & file**, **Dismiss**, and **Open printable replacement**.
6. **Notice Register**: Persistent SQLite-backed table of approved checks and 180-day re-check dates with verdict filtering and CSV export.

---

## Status

| Part | State |
| --- | --- |
| Pipeline, gate, API, CLI, SQLite store, replacement notice | Built; 24 offline tests pass (`pytest -q`) |
| Live run against Nebius, Tavily, Composio | Verified (`wallrot doctor`, live scan, structured JSON, Composio toolkit lookup) |
| Web app | Built in `frontend/` (React 19, Vite, Tailwind CSS 4, React Three Fiber) |
| Accuracy evaluation (100+ claim set) | Pending (`docs/PRD.md` section 7) |

---

## Tech Stack

| Area | Choice |
| --- | --- |
| Inference | Nebius Token Factory, direct OpenAI-compatible calls (`https://api.tokenfactory.nebius.com/v1/`) |
| Models | `nvidia/Nemotron-3.5-Super-VL` (vision + reasoning) and `nvidia/Nemotron-3_5-Lightning` (fast text) |
| Search | Tavily (`include_domains` allowlist, markdown raw content) |
| Actions | Composio (Google Sheets, Gmail draft, Google Calendar) |
| Backend | Python 3.11+, FastAPI, Pydantic, SQLite, Pillow, `ffmpeg` |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS 4, React Three Fiber, drei |

---

## Heart of the Project (Key Code)

**1. Direct Token Factory call with structured JSON schema (`src/wallrot/llm.py`)**
```python
res = self.client.chat.completions.create(
    model=model,
    messages=messages,
    temperature=0,
    response_format={
        "type": "json_schema",
        "json_schema": {"name": schema.__name__, "schema": spec},
    },
)
```

**2. Official sources only (`src/wallrot/evidence.py`)**
```python
res = self.client.search(query, include_domains=domains, max_results=4,
                         search_depth="basic", include_raw_content="markdown")
sources = [
    Source(url=r["url"], title=r.get("title", ""),
           text=(r.get("raw_content") or r.get("content") or "")[:6000])
    for r in res.get("results", [])
    if on_allowlist(r["url"], domains)
]
```

**3. Search, verify, challenge, and gate (`src/wallrot/pipeline.py`)**
```python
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
```

**4. The policy gate (`src/wallrot/gate.py`)**
```python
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
```

**5. Human-approved Composio action with pinned version (`src/wallrot/actions.py`)**
```python
res = self._client.tools.execute(
    slug, arguments, user_id=self.s.user_id,
    version=os.environ[f"COMPOSIO_VERSION_{toolkit}"],
)
```

---

## Technical Glossary

- **Policy Gate (`gate.py`)**: Deterministic Python check that rejects any `current` or `outdated` verdict unless the cited URL was retrieved from the allowlist and contains the exact normalized quote.
- **Domain Allowlist (`data/authorities.json`)**: Per-country list of official government and health domains. Unknown countries return an empty list and never trigger open-web search.
- **Challenger Pass (`skills/challenge-verdict/SKILL.md`)**: Second-pass Super VL review that tries to overturn an `outdated` verdict if the source covers a different country, age group, or wording-only difference.
- **Difference Hash (`dhash`) and Laplacian Sharpness (`frames.py`)**: Perceptual hash used to group near-identical video frames, keeping only the sharpest frame in each group.
- **Structured Output (`json_schema`)**: Enforces Pydantic schemas at the Nebius Token Factory endpoint with one automatic repair retry on validation failure.
- **Dry Run (`WALLROT_DRY_RUN=true`)**: Safe default mode that previews Composio tool payloads without touching Gmail, Google Sheets, or Google Calendar.
- **Pinned Toolkit Version (`COMPOSIO_VERSION_*`)**: Explicit Composio toolkit version string required for manual tool execution.
- **SSE (Server-Sent Events)**: Live event stream (`GET /api/scans/{id}/events`) that pushes notices and findings to the browser as they complete.

---

## Setup and Commands

Needs Python 3.11+, `ffmpeg`, and Node 20+ (only if rebuilding the frontend).

```bash
python -m venv .venv
pip install -e ".[dev]"
pytest -q                                # offline suite, no keys needed
cp .env.example .env                     # add your keys
wallrot doctor                           # confirms Nebius model IDs
wallrot scan corridor.mp4                # CLI scan
uvicorn wallrot.api:app --reload         # web app + API docs at http://127.0.0.1:8000/docs
```

To rebuild the frontend:
```bash
cd frontend && npm install && npm run build
```

---

## Project Layout

```text
AGENTS.md          rules for coding agents
agents/            role contracts
skills/            runtime prompts (SKILL.md), one per model step
src/wallrot/       pipeline, gate, SQLite store, API, CLI
data/              official domains by country (authorities.json)
docs/              PRD, technical design, frontend design
frontend/          React + Vite + Tailwind app, tokens, 3D hero
scripts/           automated demo recording script
tests/             offline unit and API tests
Dockerfile         multi-stage container build (Node + Python + ffmpeg)
```

---

## How Nebius Token Factory Is Used

All model inference goes straight to `https://api.tokenfactory.nebius.com/v1/` with no router or fallback provider:
- `nvidia/Nemotron-3.5-Super-VL` reads noticeboard frames, compares printed claims against official source text, and runs the challenger pass on `outdated` verdicts.
- `nvidia/Nemotron-3_5-Lightning` splits transcribed notice text into single checkable claims with category, population, and neutral search query.

---

## Limits and Licence

Wallrot gives no medical or legal advice. Always check the linked official source before acting. The built-in domain lists are a starting set; review `data/authorities.json` for your country before relying on results. Uploaded frames are sent to Nebius Token Factory for reading, and claim text shapes Tavily search queries.

MIT Licence (`LICENSE`).
