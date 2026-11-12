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
    ECB[Official ECB series] -->|Explicit refresh command| Cache[Dated local evidence snapshot]
    Cache --> Market[Market evidence and freshness check]
    Market --> Strategy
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

AI-06's `market_evidence.py` validates the named ECB series, units, value and
dates before replacing the local JSON snapshot atomically. Python and single-call
Ollama modes only read it: seven-day freshness uses the last successful UTC source-check
date, while missing, invalid and stale evidence remain visible. The report's
`usedForPricing: false` preserves the illustrative repayment and green APR rules.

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

## AI-09 cloud and local agent workflow

The project brief requires an agent framework, sourced market research, two
cloud LLM APIs and local Ollama inference. `AI_LLM_PROVIDER=committee` implements
this in the existing Flask service using LangGraph. Python still supplies the
valuation and financial calculations. The first three graph nodes run in
parallel; the strategist receives their actual analyses before producing the memo.

```mermaid
flowchart LR
    Input[Validated input and calculated report] --> Aff[Groq affordability]
    Input --> Val[Local Qwen valuation analysis]
    Input --> Tool[ECB and CBI research tool]
    Tool --> Market[Gemini market analysis]
    Aff --> Strategy[Groq underwriting synthesis]
    Val --> Strategy
    Market --> Strategy
    Strategy --> Assemble[Policy floor and report assembly]
    Assemble --> Core[Core transaction saves complete results]
```

`provider_client.py` uses native provider APIs and validates bounded JSON output.
Concern, condition and source identifiers map to supplied facts; unknown IDs
are rejected. The most cautious recommendation wins across the calculated
policy and all roles. Missing research requires at least a conditional result.
`agentReport.creditMemo` includes findings, disagreements, mandatory checks and
source provenance. `agentReport.generation` records each model, role, token
count, attempt count and timing. The external schema stays 1.0.0.

`market_research.py` refreshes missing, invalid or stale official snapshots.
The CBI series is new house-purchase lending excluding renegotiations in Table
B.2.1, Rates sheet, column D. Two consecutive monthly observations establish
the recorded trend. Validation checks series headers, dates and units before
atomic replacement. Failed downloads preserve the last successful source check.
Requests to official sources contain no application data.

A shared twenty-five-second deadline fits within Core's thirty-second request
limit. Invalid output or transient provider errors allow one bounded retry per
role. Missing keys, authentication failures, quota errors and timeouts return
503 without a partial report. Core returns 502 and leaves the application
`Applied`. Cloud health checks confirm configuration; a valuation exercises
actual authentication, generation and quota availability.

The default models are `qwen3:1.7b`, Gemini `gemini-3.5-flash-lite` and Groq
`openai/gpt-oss-20b`. Credentials stay in the Git-ignored local `.env`. The
original Python and single-call Ollama modes remain available. Regulatory
eligibility is still unassessed. See
[the approach note](../../services/ai/AGENT_APPROACH.md).

The [AI README](../../services/ai/README.md) contains setup, Terminal comparisons,
the Sprint 1 record and current limitations.
