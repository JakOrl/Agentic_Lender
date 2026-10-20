# Week 2 local delivery — 20 October 2026

AI-05: `/valuate` now uses a separately trained `house`/`apartment` model, with an estimate, calibrated range, version, asking-price comparison and model-based LTV.
AI-04: independent affordability maths uses loan, term, income, monthly debt and deposit. AI-07/AI-08: four sequential Python components produce one grouped report and an advisory decision; human review is always required.
GRN-01 is documented in `shared/contracts/green-mortgage-rule.md` as a proposal awaiting team agreement. No green discount is applied by AI.

## Run from the repository root

Use Python 3.11 and the existing `services/ai/.venv`; for a fresh environment follow the service README. Acquire the local CSV as documented in `data/README.md`.

```bash
services/ai/.venv/bin/python -m pip install -r services/ai/requirements-week1-lock.txt
services/ai/.venv/bin/python services/ai/valuation_model.py --data services/ai/data/raw/daft_housing_data.csv
services/ai/.venv/bin/python services/ai/service_model.py --data services/ai/data/raw/daft_housing_data.csv
services/ai/.venv/bin/python -m unittest discover -s services/ai/tests -v
services/ai/.venv/bin/python services/ai/app.py
```

Call `GET http://127.0.0.1:5001/health` and POST `examples/example_request.json` to `/valuate`. No cloud account or new subscription is required.
Default mode is `model_demo`. Set `AI_MODE=fixture` for the original synthetic response. `AI_MODEL_PATH` selects a trusted local artifact. Missing/corrupt models return 503 by default; `AI_ALLOW_FIXTURE_FALLBACK=true` explicitly permits startup fallback, labelled `synthetic_fixture` with `fallbackActive` and `fallbackReason`. Inference errors always return 503, never a successful fixture.

## Model and evidence

The Week 1 baseline is preserved. For this service model, detailed dwelling categories map to house, Apartment/Studio to apartment, and 101 ambiguous Duplex records are excluded. Generic house is never silently treated as Detached.
Training/calibration/test contain 4,790/1,591/1,591 rows with no normalised-title group overlap. Preprocessing fits only training data. The separate calibration residual rank ceil((n+1)×0.9) supplies the constant interval radius, EUR 280,794.99; lower bounds clip to zero.
Held-out MAE: EUR 123,806.60; RMSE: EUR 206,663.60; R²: 0.6440; observed interval coverage: 89.88%. These substantial errors concern 2024 advertised prices. This reuses the Week 1 source dataset, not a new independent benchmark. Grouped random splits are not temporal validation; comparable/exchangeable listings are assumed and per-property or future coverage is not guaranteed.
`reports/week2_metrics.json` records aggregate results and source/artifact hashes. The existing pinned Week 1 environment is reused. CSVs and both saved model binaries remain ignored. Load only locally generated trusted joblib files.

## Policy and compatibility

4% base APR, 6% stress APR, 4x income, 40% stressed debt/gross ratio and 90% model LTV are illustrative prototype settings, not current rates or regulatory eligibility. Negative surplus causes an advisory decline when both optional net income and costs are supplied; otherwise assumptions and risks remain visible.
Optional `netMonthlyIncome` and `monthlyLivingCosts` are EUR/month; otherwise net income uses 65% of gross and costs EUR 1,500. Inputs still require human verification. Deposit affects declared funds, flags and the purchase-funding gap; transaction costs need separate review.
Market evidence is explicitly unavailable. Zero confidence, approval likelihood and base rate are sentinels with availability flags, not measured probabilities or rates. Legacy `verifiedLtv` is an unverified model ratio; `withinRegulatoryCap=false` with `regulatoryCheckPerformed=false` means eligibility was not established. See the amended AI contract before consuming these fields.
No unconditional approval is emitted with incomplete evidence. The workflow is deterministic Python, not LLM deliberation or an adopted LangGraph graph. LangGraph remains a later team decision; cloud/Ollama and sourced market research are outside this Week 2 build.

## Handoff and verification

The suite has 38 passing cases: 23 Week 1 plus 15 Week 2 tests, including invalid inputs, a known amortisation result, safe/high-risk cases, BER boundaries, privacy filtering, no outbound network, corrupt/missing models and labelled fallback.
Model artifacts are loaded once at startup; restart the service after retraining.
Real loopback HTTP checks passed: health/model report and funded/high-risk cases returned 200; invalid contract returned 422. The ephemeral test server was stopped.
Before merge: Jakub must review optional flags and legacy sentinel meanings, and the team must agree the BER proposal. No messages have been sent. Core still owns authentication, persistence and lifecycle transitions; its current routes do not yet call this service. No Core/Firestore end-to-end completion is claimed.
See `WEEK2_COMMIT_PLAN.md` for the local commit split and review order, and `AI_USE_DECLARATION.md` for assistance. Adam's manual-typing override permits local editing here; it is not evidence of university permission or team approval.
