# AI service

`app.py` exposes `GET /health` and `POST /valuate` on port 5001. It returns a property valuation, a four-section report and an advisory recommendation. `AI_MODE=fixture` selects the original synthetic response. Missing models return 503 unless startup fixture fallback is enabled; inference failures always return 503.

- `valuation_model.py` cleans the data and trains the original baseline.
- `service_model.py` trains and loads the house/apartment model, producing an estimate, calibrated range, version, asking-price comparison and model-based LTV.
- `committee.py` validates Core inputs and combines affordability, valuation, market and underwriting results.
- `tests/` checks the models, calculations, API and failure handling; `reports/` stores evaluation results.

Data comes from the [Ireland House Properties Dataset 2024](https://www.kaggle.com/datasets/adnankhalid007/ireland-house-properties-dataset-2024), with its publisher licence recorded as MIT. Inputs are county, floor area, bedrooms, property type and BER; the target is advertised price. `data/DATA_PROFILE.md` records cleaning and provenance. The two trained models are included in Git so a fresh clone can run the service and tests. Raw training data and Python environments stay local.

Affordability uses illustrative prototype rules. Market evidence is unavailable. Every recommendation requires human review; Core owns database writes and application status changes.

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
still use the flagged illustrative defaults when absent, and market evidence
remains explicitly unavailable. Every outcome keeps `humanReviewRequired: true`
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

The full suite now has **52 tests**. To try the examples, use the valuation
commands above with `berRating` set to `B3` and then `C1`. Invalid or missing BER
returns 422 without a proposal. See [UC-EP5](../../docs/use_cases/UC-EP5-Green.md)
for the AI flow and tests. The stress-test endpoint is separate pending work.
