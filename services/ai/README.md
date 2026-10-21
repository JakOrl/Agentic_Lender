# AI service

Flask service for property valuation and affordability checks using the Core request fields.

- `valuation_model.py` cleans the property dataset and trains the original listing-price baseline.
- `service_model.py` trains and loads the house/apartment model, returning an estimate, calibrated price range, model version, asking-price comparison and model-based LTV.
- `committee.py` validates inputs and combines affordability, valuation, market and underwriting sections into one report with an advisory recommendation. BER values follow the Core contract.
- `app.py` exposes `GET /health` and `POST /valuate` on port 5001. Model mode returns the calculated report; `AI_MODE=fixture` returns the original synthetic example. Missing models and inference failures return 503; startup fixture fallback requires `AI_ALLOW_FIXTURE_FALLBACK=true`.
- `tests/` checks cleaning, model predictions, repayment maths, input validation, report structure and failure handling.
- `data/` records the dataset source and profile; `reports/` contains aggregate evaluation results. Raw CSVs and trained files in `models/` stay local.
- `requirements*.txt` lists dependencies; `examples/` contains sample request and fixture response JSON.

The model predicts 2024 advertised prices. Affordability uses illustrative 4% base/6% stress APRs, a 4x income limit and a 40% stressed debt-to-gross-income limit. Missing net income defaults to 65% of gross; missing monthly living costs default to EUR 1,500. Market evidence is unavailable and is labelled accordingly.

Every recommendation requires human review. Core owns persistence and application status changes; this service does not write to the database.
