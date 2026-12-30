# Wallrot technical design

## 1. Principle
**Models propose, code disposes.** A fixed graph controls the run. Models read and judge. Code decides what counts as proof and what may act.

## 2. Layers
```mermaid
flowchart TB
  U[Phone video or photo] --> L0[L0 Ingest: sharpness, dedupe]
  L0 --> L1[L1 Reader: Nemotron 3.5 Super VL]
  L1 --> L2[L2 Claimer: Nemotron 3.5 Lightning]
  L2 --> L3[L3 Evidence: Tavily, official domains only]
  L3 --> L4a[L4 Verifier: Super VL]
  L4a -- outdated --> L4b[L4 Challenger: Super VL]
  L4a -- other --> L5
  L4b --> L5[L5 Policy gate: plain code]
  L5 --> L6[L6 Human approval]
  L6 --> L7[L7 Actions: Composio]
```

| Layer | Module | Fails to |
| --- | --- | --- |
| L0 | `frames.py` | 415 for unreadable input |
| L1, L2 | `pipeline.py`, `llm.py` | error event, scan status |
| L3 | `evidence.py` | unverifiable |
| L4 | `pipeline.py` | unverifiable if disputed |
| L5 | `gate.py` | unverifiable |
| L6, L7 | `api.py`, `actions.py` | nothing happens without approval |

Cross-cutting: skills as versioned prompts, token usage log, search budget, disk cache.

The gate proves that a quote exists on an official page. It cannot prove the quote really contradicts the claim. The challenger and the person cover that part.

## 3. Request sequence
```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant N as Token Factory
  participant T as Tavily
  participant C as Composio
  B->>A: POST /api/scans
  A-->>B: scan_id
  B->>A: GET events (SSE)
  A->>N: read frames
  A->>N: extract claims
  A->>T: search allowlisted domains
  A->>N: verify, challenge
  A-->>B: finding
  B->>A: approve
  A->>C: sheet, draft, calendar
```

## 4. API
| Method and path | Returns | Errors |
| --- | --- | --- |
| `POST /api/scans` (multipart `file`) | 202 `{scan_id, frames}` | 413, 415, 429 |
| `GET /api/scans/{id}` | status, findings | 404 |
| `GET /api/scans/{id}/events` | SSE: notice, finding, error, done or failed | 404 |
| `GET /api/scans/{id}/frames/{n}` | JPEG | 404 |
| `POST .../findings/{fid}/approve` | actions run or planned | 401, 404, 409 |
| `GET .../findings/{fid}/replacement` | printable HTML | 404, 409 |

The country is set per deployment (`WALLROT_COUNTRY`). A per-scan country field is still to add.

## 5. Data model
`Notice(frame, title, text, legible, box)` to `Claim(text, category, population, search_query)` to `Judgement(verdict, source_url, quote, reason)`, joined as `Finding(id, notice, claim, judgement, approved)`. See `schemas.py`.

## 6. Models
| Step | Model ID (configurable) | Why |
| --- | --- | --- |
| Read, verify, challenge | `nvidia/Nemotron-3.5-Super-VL` | needs the image |
| Claim extraction | `nvidia/Nemotron-3_5-Lightning` | cheap text work |

IDs come from a [third-party listing](https://llmmodels.org/api-providers/nebius/); run `wallrot doctor` first. Calls use the [OpenAI-compatible endpoint](https://docs.tokenfactory.nebius.com/) with [`json_schema` output](https://docs.tokenfactory.nebius.com/ai-models-inference/json), one repair retry, temperature 0. Whether these two models accept that mode must be checked on the first live run.

## 7. Cost and limits
- Estimate: 40 frames x about 1,500 image tokens is 60k input tokens, about $0.02 at the listed $0.30 per million. Judging adds more. Measure from `TokenFactory.usage`.
- Tavily basic search: 1 credit; raw content is requested in the same call. Free plan: 1,000 a month. A scan is capped at 60 searches.
- Composio free platform plan: 100K tool calls a month.

## 8. Security and privacy
| Threat | Control |
| --- | --- |
| Instructions printed on a poster or web page | Treated as data; models cannot choose tools or recipients |
| Look-alike domain | Exact host or subdomain match, HTTPS only |
| Public demo sends real mail | `DRY_RUN=true` by default; live mode needs a token |
| Script injection in replacement page | All text escaped |
| Large or hostile upload | Size, duration and concurrency limits |
| Faces and names in footage | Skill forbids transcription; nothing written to disk except search cache |

Frames do go to Token Factory, and claim text shapes Tavily queries. Say so in the app. Scan IDs are unguessable but there are no user accounts: do not use for private sites until accounts exist.

## 9. Deployment
One service serves API and built frontend. Any container host works. To show Nebius AI Cloud as well, run the container as a [serverless endpoint](https://docs.nebius.com/serverless/overview); this is optional, since Token Factory alone meets the rules.

```dockerfile
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg
WORKDIR /app
COPY . .
RUN pip install --no-cache-dir -e .
CMD ["uvicorn", "wallrot.api:app", "--host", "0.0.0.0", "--port", "8000"]
```
The Dockerfile has not been built or tested.

## 10. Testing
`pytest -q` runs 21 offline tests with fake model and search clients: gate, allowlist, frame selection, approval, escaping, live-mode token, upload refusal, video frames, pipeline with and without a successful challenge, and skill loading. They do not measure model accuracy; use the set in `PRD.md` section 7.

## 11. Known gaps
In-memory scans; no accounts or rate limit; one upload is one video or one photo; claims checked one after another; no frontend yet; Composio argument names and versions unverified against a live account.
