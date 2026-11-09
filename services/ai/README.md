# AI service

`app.py` exposes `GET /health` and `POST /valuate` on port 5001. It returns a property valuation, a four-section report and an advisory recommendation. `AI_MODE=fixture` selects the original synthetic response. Missing models return 503 unless startup fixture fallback is enabled; inference failures always return 503.

- `valuation_model.py` cleans the data and trains the original baseline.
- `service_model.py` trains and loads the house/apartment model, producing an estimate, calibrated range, version, asking-price comparison and model-based LTV.
- `committee.py` validates Core inputs and combines affordability, valuation, market and underwriting results.
- `tests/` checks the models, calculations, API and failure handling; `reports/` stores evaluation results.

Data comes from the [Ireland House Properties Dataset 2024](https://www.kaggle.com/datasets/adnankhalid007/ireland-house-properties-dataset-2024), with its publisher licence recorded as MIT. Inputs are county, floor area, bedrooms, property type and BER; the target is advertised price. `data/DATA_PROFILE.md` records cleaning and provenance. The two trained models are included in Git so a fresh clone can run the service and tests. Raw training data and Python environments stay local.

Affordability uses illustrative prototype rules. Market evidence is unavailable. Every recommendation requires human review; Core owns database writes and application status changes.

## Sprint 1

Covers AI-01/02/03/04/05/07/08 and the provisional GRN-01 rule. All 44 tests passed, covering cleaning, model loading, repayments, reports, invalid inputs and failures. Fresh-environment retraining reproduced the metrics and checksums in [reports](reports/); model limits are in [MODEL_CARD.md](MODEL_CARD.md).

### Use case

Core checks the borrower, property and application, then sends their facts to `/valuate`. AI returns `valuation`, `agentReport` and `committeeDecision`. Core stores them and moves `Applied` to `AI_Deliberated`; on AI failure it returns 502 and leaves `Applied`. The real-model Firestore flow still needs verification. Backend wireframe: n/a.

Known limits: substantial listing-price error, warnings outside the training filters, 503 on unrepresentable calculations, and fixed synthetic fixture data. The four components are plain Python.

### Run

A fresh clone includes `models/service_model.joblib` for the API and
`models/baseline.joblib` for the tests. Install Python 3.11, then run the
following from `services/ai`. No training dataset or separate download is
needed to use the included models.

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
Stop the server with Ctrl+C.

### GRN-01

BER inputs follow [Core's contract](../../shared/contracts/api-contract.md#properties): A1, A2, A3, B1, B2, B3, C1, C2, C3, D1, D2, E1, E2, F and G. The [backlog](../../docs/team_documentation/AL_Product_Backlog.md#ep5-green-mortgage-smart-incentive) specifies a 0.25 percentage-point APR reduction, so 4.00% becomes 3.75% for a qualifying case.

Green use case (Sprint 2): the borrower provides a BER grade and certificate reference; Core/the underwriter checks proof and approves the final APR. The agreed approach stores the reference, with no certificate-file upload. Checks must cover eligible, ineligible and missing-proof cases, plus duplicate submissions that must not repeat the reduction.

**Agreed GRN-01 rule:** B3 or better qualifies: A1, A2, A3, B1, B2 and B3. C1 through G remain valid inputs but do not qualify. `committee.py` proposes 25 basis points for eligible grades or zero otherwise, with `greenDiscountApplied: false`. Core/underwriter proof checks and applying the final APR remain GRN-03/04 Sprint 2 work.
