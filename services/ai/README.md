# AL-AI Engine - Foundation Prototype

The API now runs the Week 2 service model and four deterministic report
components. The Week 1 baseline and explicit synthetic fixture are preserved.
See [WEEK2_README.md](WEEK2_README.md) for setup, assumptions and handoffs.
Every recommendation requires human review; use synthetic coursework inputs.

## Included

- `app.py` - Flask service with `GET /health` and `POST /valuate`.
- `examples/example_request.json` - request using the current Core/Firestore
  field names.
- `examples/example_response.json` - valuation, grouped four-agent report and
  committee recommendation.
- `tests/test_app.py` - transport, contract, safety and arithmetic checks.
- `data/README.md` - dataset source and future model plan.
- `data/DATA_PROFILE.md` - verified first-pass profile of the downloaded data.
- `../../shared/contracts/ai-schema.md` - AI request/response contract.
- `../../docs/architecture/ai-engine.md` - current and target architecture.

Week 1 model and handoff files:

- [WEEK1_README.md](WEEK1_README.md) - model setup, training and prediction instructions.
- `valuation_model.py` - dataset cleaning, baseline training and local prediction.
- `tests/test_model.py` - cleaning, training validation and saved-model checks.
- `requirements-model.txt` - direct model dependencies.
- `requirements-week1-lock.txt` - pinned environment for the complete Week 1 suite.
- `models/` - ignored local model artifacts; its `.gitignore` keeps binaries out of Git.
- [MODEL_CARD.md](MODEL_CARD.md) - model design, evaluation and limitations.
- [reports/baseline_metrics.json](reports/baseline_metrics.json) - aggregate evaluation results and provenance hashes.
- [reports/WEEK1_VERIFICATION.md](reports/WEEK1_VERIFICATION.md) - dated checks and delivery status.
- [AGENT_APPROACH.md](AGENT_APPROACH.md) - proposed later committee architecture and integration constraints.
- [AI_USE_DECLARATION.md](AI_USE_DECLARATION.md) - AI assistance and the dated review record.

Raw CSVs, trained binaries and virtual environments stay local. The planning
file `WEEK1_COMMIT_PLAN.md` is not part of the committed deliverable.

Week 2 files: `service_model.py` trains/loads the coarse-category model;
`committee.py` validates inputs and builds the four sections; their tests and
`tests/test_week2_api.py` check numerical and API behaviour.
`reports/week2_metrics.json` contains aggregate evaluation evidence;
[WEEK2_COMMIT_PLAN.md](WEEK2_COMMIT_PLAN.md) describes the local review split.
The proposed BER rule is in `../../shared/contracts/green-mortgage-rule.md`.

## Run locally

From `services/ai`:

```bash
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-week1-lock.txt
python valuation_model.py --data data/raw/daft_housing_data.csv
python service_model.py --data data/raw/daft_housing_data.csv
python app.py
```

The service listens on `http://127.0.0.1:5001`. AL-Core uses port 5000.

## Try it

```bash
curl http://127.0.0.1:5001/health

curl -X POST http://127.0.0.1:5001/valuate \
  -H 'Content-Type: application/json' \
  --data @examples/example_request.json
```

Default mode validates the contract and returns model output. Explicit
`AI_MODE=fixture` keeps the original fixed response. See the Week 2 README
for missing-model handling and opt-in startup fallback. No providers are called.

## Test

The setup above trains both saved models before the complete test suite.
The Flask-only `requirements.txt` supports explicit fixture mode only.

```bash
source .venv/bin/activate
python -m unittest discover -s tests -v
```

## Integration responsibilities

- **AL-Core** calls this service, stores the valuation/report/decision and owns
  authentication, persistence, lifecycle changes and underwriter actions.
- **AL-Mobile** and **AL-Web** call Core, not this service directly.
- The AI Engine never writes Firestore and never mints a loan note.
