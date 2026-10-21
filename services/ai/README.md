# AI service

`app.py` exposes `GET /health` and `POST /valuate` on port 5001. It returns a property valuation, a four-section report and an advisory recommendation. `AI_MODE=fixture` selects the original synthetic response. Missing models return 503 unless startup fixture fallback is enabled; inference failures always return 503.

- `valuation_model.py` cleans the data and trains the original baseline.
- `service_model.py` trains and loads the house/apartment model, producing an estimate, calibrated range, version, asking-price comparison and model-based LTV.
- `committee.py` validates Core inputs and combines affordability, valuation, market and underwriting results.
- `tests/` checks the models, calculations, API and failure handling; `reports/` stores evaluation results.

Data comes from the [Ireland House Properties Dataset 2024](https://www.kaggle.com/datasets/adnankhalid007/ireland-house-properties-dataset-2024), with its publisher licence recorded as MIT. Inputs are county, floor area, bedrooms, property type and BER; the target is advertised price. `data/DATA_PROFILE.md` records cleaning and provenance. Raw data and trained models stay outside Git.

Affordability uses illustrative prototype rules. Market evidence is unavailable. Every recommendation requires human review; Core owns database writes and application status changes.
