# AI service

`app.py` exposes `GET /health` and `POST /valuate` on port 5001. It returns a property valuation, a four-section report and an advisory recommendation. `AI_MODE=fixture` selects the original synthetic response. Missing models return 503 unless startup fixture fallback is enabled; inference failures always return 503.

- `valuation_model.py` cleans the data and trains the original baseline.
- `service_model.py` trains and loads the house/apartment model, producing an estimate, calibrated range, version, asking-price comparison and model-based LTV.
- `committee.py` validates Core inputs and combines affordability, valuation, market and underwriting results.
- `tests/` checks the models, calculations, API and failure handling; `reports/` stores evaluation results.

Data comes from the [Ireland House Properties Dataset 2024](https://www.kaggle.com/datasets/adnankhalid007/ireland-house-properties-dataset-2024), with its publisher licence recorded as MIT. Inputs are county, floor area, bedrooms, property type and BER; the target is advertised price. `data/DATA_PROFILE.md` records cleaning and provenance. Raw data and trained models stay outside Git.

Affordability uses illustrative prototype rules. Market evidence is unavailable. Every recommendation requires human review; Core owns database writes and application status changes.

## Sprint 1

Covers AI-01/02/03/04/05/07/08 and the provisional GRN-01 rule. All 44 tests passed, covering cleaning, model loading, repayments, reports, invalid inputs and failures. Fresh-environment retraining reproduced the metrics and checksums in [reports](reports/); model limits are in [MODEL_CARD.md](MODEL_CARD.md).

### Use case

Core checks the borrower, property and application, then sends their facts to `/valuate`. AI returns `valuation`, `agentReport` and `committeeDecision`. Core stores them and moves `Applied` to `AI_Deliberated`; on AI failure it returns 502 and leaves `Applied`. The real-model Firestore flow still needs verification. Backend wireframe: n/a.

Known limits: substantial listing-price error, warnings outside the training filters, 503 on unrepresentable calculations, and fixed synthetic fixture data. The four components are plain Python.

### Run

From `services/ai`, with the downloaded CSV at `data/raw/daft_housing_data.csv`:

```bash
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements-week1-lock.txt
.venv/bin/python -B valuation_model.py --data data/raw/daft_housing_data.csv
.venv/bin/python -B service_model.py --data data/raw/daft_housing_data.csv
.venv/bin/python -B -m unittest discover -s tests -v
AI_MODE=model .venv/bin/python -B app.py
```

With the environment and models already present, use the last two commands. In another terminal, check `curl http://127.0.0.1:5001/health` and POST `examples/example_request.json` to `/valuate`. Stop with Control-C.

### GRN-01

BER inputs follow [Core's contract](../../shared/contracts/api-contract.md#properties): A1, A2, A3, B1, B2, B3, C1, C2, C3, D1, D2, E1, E2, F and G. The [backlog](../../docs/team_documentation/AL_Product_Backlog.md#ep5-green-mortgage-smart-incentive) specifies a 0.25 percentage-point APR reduction, so 4.00% becomes 3.75% for a qualifying case.

Green use case (Sprint 2): the borrower provides a BER grade and certificate reference; Core/the underwriter checks proof and approves the final APR. The agreed approach stores the reference, with no certificate-file upload. Checks must cover eligible, ineligible and missing-proof cases, plus duplicate submissions that must not repeat the reduction.

**Provisional GRN-01 rule:** all 15 accepted grades, including G, qualify for now. `committee.py` records this temporary assumption and returns provisional eligibility, a proposed 25-basis-point discount and `greenDiscountApplied: false`. The team's final cutoff still needs confirmation. Core/underwriter proof checks and applying the final APR remain GRN-03/04 Sprint 2 work.
