# AL-AI Engine Architecture

## Implemented service

The Sprint 1 AI implementation was merged into main on 25 October. The B3
eligibility update was merged on 6 November 2026.

Flask exposes `GET /health` and `POST /valuate` on localhost port 5001.
Default model mode combines a trained listing-price model with four deterministic
Python components. The explicit fixture mode retains the original synthetic response.

```mermaid
flowchart LR
    Core[AL-Core] -->|POST /valuate| API[Flask API]
    API --> Validate[Validate contract inputs]
    Validate --> Afford[Affordability calculations]
    Validate --> Model[House/apartment valuation model]
    Model --> Value[Estimate, range and model LTV]
    Afford --> Strategy[Underwriting recommendation]
    Value --> Strategy
    Market[Explicit unavailable market evidence] --> Strategy
    Strategy --> Response[Valuation + grouped report + decision]
    Response -->|Store all three results| Core
```

`service_model.py` trains on separate title-grouped training, calibration and
test partitions. `committee.py` validates inputs, computes repayments and risk
flags, then assembles all four sections. The model is loaded once at startup.
The schema remains 1.0.0; optional additions and unavailable-value meanings are
listed in [the AI contract](../../shared/contracts/ai-schema.md) for Core review.

Missing models return 503 unless startup fixture fallback is explicitly enabled.
Inference failure always returns 503 without a partial valuation. `/health`
identifies model, fixture, fallback and unavailable states.

## Responsibility boundary

AI returns advisory data and always requires human review. Core authenticates
callers, checks ownership, stores the three result objects and controls status
changes. COR-05 implements those calls and transactional writes. The real-model
Core/Firestore path passed isolated local integration checks on 5 November,
including saved results, duplicates and AI failures. This did not test the
Mobile/Web screens; result display is planned for Sprint 2.

The two trained models are included in Git so a fresh clone can run the service
and tests. Raw training data, Python environments and credentials remain local.
Unknown request fields are discarded; only pseudonymous IDs and
numerical/property facts are needed. Model limitations, illustrative policy
assumptions and missing market evidence remain visible to consumers.

## Later-sprint design

The project brief requires an agent framework, sourced market research, two
cloud LLM APIs and local Ollama inference. The current plain-Python components
are the Sprint 1 implementation; LangGraph remains the proposed later wrapper.
No live framework, provider calls, market retrieval or regulatory eligibility
check is claimed. See [the approach note](../../services/ai/AGENT_APPROACH.md).

The [AI README](../../services/ai/README.md#sprint-1) contains the short Sprint 1
record, use case, run commands and current limitations.
