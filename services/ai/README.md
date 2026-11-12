# AI service

`app.py` exposes `GET /health`, `POST /valuate` and `POST /stress-test` on port 5001. Valuation returns a property estimate, a four-section report and an advisory recommendation. Stress tests return an unsaved interest-rate comparison. `AI_MODE=fixture` selects the original synthetic valuation response; stress tests require the real model. Missing models return 503 unless startup valuation fixture fallback is enabled; inference failures always return 503.

- `valuation_model.py` cleans the data and trains the original baseline.
- `service_model.py` trains and loads the house/apartment model, producing an estimate, calibrated range, version, asking-price comparison and model-based LTV.
- `committee.py` validates Core inputs and combines affordability, valuation, market and underwriting results.
- `market_evidence.py` reads and explicitly refreshes the dated ECB evidence in `evidence/ecb_mro.json`.
- `tests/` checks the models, calculations, API and failure handling; `reports/` stores evaluation results.

Data comes from the [Ireland House Properties Dataset 2024](https://www.kaggle.com/datasets/adnankhalid007/ireland-house-properties-dataset-2024), with its publisher licence recorded as MIT. Inputs are county, floor area, bedrooms, property type and BER; the target is advertised price. `data/DATA_PROFILE.md` records cleaning and provenance. The two trained models are included in Git so a fresh clone can run the service and tests. Raw training data and Python environments stay local.

Affordability uses illustrative prototype rules. The market section reports cached ECB evidence and its freshness. Every recommendation requires human review; Core owns database writes and application status changes.

## Local Qwen explanations

Set `AI_LLM_PROVIDER=ollama` to add local `qwen3:1.7b` explanations to
`POST /valuate`. Python first calculates the property estimate, affordability,
market evidence and advisory recommendation. One Ollama request explains the
four report sections and the committee reasoning. Its input contains qualitative
case facts without borrower identity or request identifiers.

The response retains `mode: "model_demo"` and the existing numerical fields,
recommendations, risk flags, assumptions and human-review conditions. Qwen fills
the sections' `summary` fields, underwriting `notes` and committee
`reasoningSummary`. `agentReport.generation` records `provider`, `model`,
`promptVersion`, `status: "completed"` and `generationTimeMs`; Core saves this
metadata with the report. The workflow trace includes `ollamaExplanations`.

With Ollama running, download the model once if needed:

```bash
ollama pull qwen3:1.7b
```

After installing the existing Python requirements below, start the service
from `services/ai` on macOS/Linux:

```bash
AI_MODE=model AI_ALLOW_FIXTURE_FALLBACK=false AI_LLM_PROVIDER=ollama .venv/bin/python -B app.py
```

Windows PowerShell:

```powershell
$env:AI_MODE = "model"
$env:AI_ALLOW_FIXTURE_FALLBACK = "false"
$env:AI_LLM_PROVIDER = "ollama"
.\.venv\Scripts\python.exe -B app.py
```

Check `http://127.0.0.1:5001/health` for `modelReady: true` and
`llm: {"provider": "ollama", "model": "qwen3:1.7b", "ready": true}`.
The readiness check confirms the model is installed and Ollama responds;
the valuation request exercises generation. Send the bundled example from a
second terminal in `services/ai`:

```bash
curl --silent --show-error http://127.0.0.1:5001/valuate \
  -H "Content-Type: application/json" \
  --data-binary @examples/example_request.json | python3 -m json.tool
```

| Setting | Default | Purpose |
|---|---|---|
| `AI_LLM_PROVIDER` | `none` | `none` uses the existing Python report; `ollama` adds Qwen explanations |
| `AI_OLLAMA_URL` | `http://127.0.0.1:11434` | Ollama base URL |
| `AI_OLLAMA_MODEL` | `qwen3:1.7b` | Installed model tag |
| `AI_OLLAMA_TIMEOUT_SECONDS` | `20` | Positive HTTP timeout, kept below Core's current thirty-second request limit |

Ollama uses schema-constrained JSON, non-streamed output, thinking disabled,
temperature zero, a bounded response and a ten-minute model keep-alive.
Validation checks the model identity, completion status, schema, explanation
length and echoed recommendation. Explanations use plain English without digits
or assurance terms such as `approved`, `verified` or `regulatory`. This limits
known misleading output; generated prose still needs human review.

Stopped/unreachable Ollama, a missing model, timeout or invalid output returns
503 with `ollama_unavailable`, `ollama_model_missing` or
`ollama_invalid_response`. A partial report is not returned. Core's existing
failure path returns 502 and leaves the application `Applied`, allowing a retry
after the service is restored. Ollama requires real-model mode with fixture
fallback disabled. `/stress-test` continues to calculate its comparison in
Python.

The existing test command runs offline with `AI_LLM_PROVIDER=none` and includes
mocked Ollama success, validation and transport failures. Running the curl
example with Ollama selected tests the actual local model. Teammates can run
the same services on their own machine. A shared demo requires their apps and
Firebase setup to point to the host running Core; Flask and Ollama can communicate
locally on that host.

This implements the local-model connection for AI-09. Two cloud providers and
the project-required agent framework remain subsequent work.

## Sprint 1

Covers AI-01/02/03/04/05/07/08 and the provisional GRN-01 rule. The seven AI stories were merged by 25 October, with the remaining implementation in PR #33. GRN-01's cutoff was still provisional at that date; the B3 rule was implemented on 2 November and merged in PR #36 on 6 November. The archived Sprint 1 code and a clean setup with both trained models each passed all 44 tests. Retraining reproduced the metrics and model checksums in [reports](reports/); limits are in [MODEL_CARD.md](MODEL_CARD.md).

### Use case

Core checks the borrower, property and application, then sends their facts to `/valuate`. AI returns `valuation`, `agentReport` and `committeeDecision`. Core stores them and moves `Applied` to `AI_Deliberated`; on AI failure it returns 502 and leaves `Applied`. The real-model Core/Firestore path passed isolated local integration checks on 5 November 2026, including B3/C1 eligibility, duplicate requests and unchanged state on AI failure. This did not test Mobile/Web screens. Backend wireframe: n/a.

Known limits: substantial listing-price error, warnings outside the training filters, 503 on unrepresentable calculations, and fixed synthetic fixture data. The four components are plain Python.

### Recommendation rule (AI-07)

The 9 November 2026 follow-up adds all three advisory outcomes:

- `Decline`: affordability fails (above 4x income, above 40% stressed debt/gross income, or negative surplus with supplied net income and living costs), or model-based LTV is above 90%.
- `Conditionally_Approve`: the decline checks pass, but affordability risk flags, a purchase funding gap, an asking price more than 10% above the model estimate, or property inputs outside the training filters need follow-up.
- `Approve`: those prototype checks pass with no case-specific follow-up.

`Approve` is a positive prototype recommendation. Net income and living costs
still use the flagged illustrative defaults when absent, and missing or stale
market evidence stays visible. Every outcome keeps `humanReviewRequired: true`
and the income, professional valuation, market, BER-proof and underwriter
verification conditions. That follow-up passed 49 tests, including all three
outcomes through the real-model API. It was added after Sprint 1.

### Run

A fresh clone includes `models/service_model.joblib` for the API and
`models/baseline.joblib` for the tests. Install Python 3.11, then run the
following from `services/ai`. No training dataset or separate download is
needed to use the included models. Use `requirements-week1-lock.txt` for the
real model; `requirements.txt` alone only installs Flask for fixture mode.

macOS/Linux:

```bash
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements-week1-lock.txt
.venv/bin/python -B -m unittest discover -s tests -v
AI_MODE=model AI_ALLOW_FIXTURE_FALLBACK=false .venv/bin/python -B app.py
```

Windows PowerShell:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-week1-lock.txt
.\.venv\Scripts\python.exe -B -m unittest discover -s tests -v
$env:AI_MODE = "model"
$env:AI_ALLOW_FIXTURE_FALLBACK = "false"
.\.venv\Scripts\python.exe -B app.py
```

Keep the server terminal open, then visit <http://127.0.0.1:5001/health>.
Expect `modelReady: true` and `mode: "model_demo"`. The bare address has no page;
valuations use POST JSON at `/valuate`. Core uses `AI_URL=http://127.0.0.1:5001`.
With the service running, send the bundled example from a second terminal in
`services/ai`:

macOS/Linux:

```bash
curl http://127.0.0.1:5001/valuate \
  -H "Content-Type: application/json" \
  --data-binary @examples/example_request.json
```

Windows PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:5001/valuate -ContentType 'application/json' -Body (Get-Content -Raw examples/example_request.json)
```

Expect `mode: "model_demo"`, a valuation and `humanReviewRequired: true` in the
committee decision. `127.0.0.1` refers to the computer opening the address, so
each teammate runs their own local service. Stop the server with Ctrl+C when finished.

### GRN-01

BER inputs follow [Core's contract](../../shared/contracts/api-contract.md#properties): A1, A2, A3, B1, B2, B3, C1, C2, C3, D1, D2, E1, E2, F and G. The [backlog](../../docs/team_documentation/AL_Product_Backlog.md#ep5-green-mortgage-smart-incentive) specifies a 0.25 percentage-point APR reduction, so 4.00% becomes 3.75% for a qualifying case.

Green use case (Sprint 2): the borrower provides a BER grade and certificate reference; Core/the underwriter checks proof and approves the final APR. The agreed approach stores the reference, with no certificate-file upload. Checks must cover eligible, ineligible and missing-proof cases, plus duplicate submissions that must not repeat the reduction.

**Agreed GRN-01 rule:** B3 or better qualifies: A1, A2, A3, B1, B2 and B3. C1 through G remain valid inputs but do not qualify. `committee.py` proposes 25 basis points for eligible grades or zero otherwise, with `greenDiscountApplied: false`. The GRN-03 proposal is described below; Core/underwriter proof checks and applying the final APR remain GRN-04 work.

## Sprint 2: provisional Green Mortgage result (GRN-03)

`POST /valuate` includes the proposal in `agentReport.underwritingStrategist`:

| Example | `baselineApr` | `proposedGreenDiscountBasisPoints` | `illustrativeDiscountedApr` |
|---|---:|---:|---:|
| B3, eligible | 4.00 | 25 | 3.75 |
| C1, ineligible | 4.00 | 0 | 4.00 |

APRs are percentages: 25 basis points is a **0.25 percentage-point** reduction.
The baseline is the same illustrative 4% used for the base repayment;
`aprIsIllustrative: true` identifies it as an assumption, not a sourced rate or
approved offer. Core must establish the final APR through its underwriter flow.

Every model response keeps `greenDiscountApplied: false`, human review and BER
proof verification. The proposal does not change repayments or the application
input. Each request calculates from the 4% baseline, so repeating it cannot
compound the discount. Extra client APR/proof/application flags are discarded.
The three-outcome recommendation rules are unchanged, including for declined
applications that have an eligible BER.

GRN-03 was verified with **52 tests**. To try the examples, use the valuation
commands above with `berRating` set to `B3` and then `C1`. Invalid or missing BER
returns 422 without a proposal. See [UC-EP5](../../docs/use_cases/UC-EP5-Green.md)
for the AI flow and tests. Rate scenarios use the separate endpoint below.

## Sprint 2: market evidence (AI-06)

`POST /valuate` includes the ECB main refinancing operations rate in
`agentReport.marketResearcher`, with its source URL, series, unit, effective
date and retrieval date. The bundled snapshot was fetched from the
[official ECB series](https://data.ecb.europa.eu/data/datasets/FM/FM.B.U2.EUR.4F.KR.MRR_FR.LEV).
It records 2.65% effective 16 September 2026, checked on 9 November 2026.

From `services/ai`, refresh it using the prepared environment:

```bash
.venv/bin/python -B market_evidence.py --refresh
```

Windows PowerShell:

```powershell
.\.venv\Scripts\python.exe -B market_evidence.py --refresh
```

Without `--refresh`, the command only prints the cached report. Exit code 0
means fresh evidence; 1 means stale/missing/invalid evidence or a failed refresh.
The refresh uses the [ECB CSV API](https://data.ecb.europa.eu/help/api/data-examples)
with a ten-second timeout, one observation and an end date of today in UTC.
It validates the series, units, value and dates before atomically replacing
the snapshot. A failed download or invalid response preserves the old file.

| `evidenceStatus` | Meaning |
|---|---|
| `fresh` | Valid evidence checked no more than seven calendar days ago; `baseRateAvailable: true` |
| `stale` | Last check was more than seven days ago; historical value/source/dates retained, `baseRateAvailable: false` and refresh warning |
| `missing` | No snapshot; rate unavailable, with a zero numeric sentinel and blank source/dates |
| `invalid` | Unreadable data, wrong source/units, invalid value or future/inconsistent dates; rate unavailable with a warning |

The seven-day window is a project policy, not an ECB requirement. It measures
the last successful source check, not the date the rate changed. Reading the
cached market evidence never refreshes its timestamp or fetches the ECB source. An
offline clone therefore still values properties and clearly flags old evidence.

`usedForPricing: false` identifies the ECB rate as market context. The 4%/6%
repayment assumptions, GRN-03 APR proposal, model and recommendation rules stay
unchanged. `mortgageBenchmarkTrend` remains `not_researched`; a central bank
policy rate alone does not establish a mortgage-market trend. Core should
preserve the source, dates, status and warning when displaying the report.

The AI-06 follow-up brought the suite to **71 tests**, including fresh, stale, missing and invalid
evidence, zero/negative values, failed refreshes, preserved snapshots and the
real-model API with no outbound requests. Success/failure examples are in
`tests/test_market_evidence.py`. Wireframe: n/a; the flow is a backend component.

## Sprint 2: interest-rate stress test (WEB-06 support)

Core can send the usual valuation inputs plus `scenarioApr` to `POST /stress-test`.
The AI compares the illustrative 4% baseline with that exact APR, using the same
valuation for both. Each side returns repayment, surplus, debt/income ratio,
risk flags and an advisory outcome requiring human review. Deltas are scenario minus
baseline. A 6% scenario on the bundled loan returns EUR 1966.53/month versus
EUR 1565.92 at 4%, an increase of EUR 400.61. No extra margin or green discount
is added. The ordinary `/valuate` calculation stays at 4% base and 6% stress.

With the real-model service running, from `services/ai`:

```bash
curl http://127.0.0.1:5001/stress-test \
  -H "Content-Type: application/json" \
  --data-binary @examples/stress_test_request.json
```

Windows PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:5001/stress-test -ContentType 'application/json' -Body (Get-Content -Raw examples/stress_test_request.json)
```

Change top-level `scenarioApr` to try another percentage; zero is valid.
`simulationOnly` and `humanReviewRequired` stay true. Missing/invalid rates
return 422; fixture mode, missing models and calculation failures return 503
without a comparison. No application, saved report, approved APR or evidence
snapshot is changed, and no external call is made.

The [AI contract](../../shared/contracts/ai-schema.md#post-stress-test) is the
handoff for Jakub's Core route and Victor's WEB-06 screen. Core must enforce
staff access, load the application/property and return this result without
saving it. Those components still need their own implementation and integration
check. `tests/test_stress_test.py` covers success/failure, rate-driven risk,
fixed valuation, unchanged results and offline operation. Backend wireframe: n/a.

Verified 10 November 2026: all 83 AI tests passed, including 12 stress-test tests,
in a clean Python 3.11 environment using `requirements-week1-lock.txt`.
