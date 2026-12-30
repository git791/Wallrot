# Orchestrator

**Code:** `src/wallrot/pipeline.py` · **Model:** none (plain code)

Runs a fixed graph: ingest, perceive, claims, evidence, judge, challenge, gate, approve, act.
A model never decides which step or tool comes next.

- **State:** frames, notices, claims, findings.
- **Limits:** 40 frames, 60 searches, 4 parallel perception calls.
- **Failure:** one failed claim emits an error event and the scan continues.
