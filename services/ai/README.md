# AL-AI Engine - Foundation Prototype

This folder contains the standalone Week 1 listing-price baseline alongside
the original Flask walking skeleton. The API exposes a stable integration
contract for AL-Core; the trained baseline is not connected to the API yet.

The current response is a reviewed **synthetic fixture**. It is not a trained
valuation, a live LLM result, financial advice, or a lending decision. A human
underwriter always retains final authority.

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

## Run locally

From `services/ai`:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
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

During this foundation phase, any JSON object receives the same deterministic
fixture. Non-JSON input is rejected. Real request validation, model inference
and provider calls belong to later sprints.

## Test

For all Week 1 tests, first follow [WEEK1_README.md](WEEK1_README.md) to install
the model dependencies and train the saved baseline. The Flask requirements
alone cover only the API fixture.

```bash
source .venv/bin/activate
python -m unittest discover -s tests -v
```

## Integration responsibilities

- **AL-Core** calls this service, stores the valuation/report/decision and owns
  authentication, persistence, lifecycle changes and underwriter actions.
- **AL-Mobile** and **AL-Web** call Core, not this service directly.
- The AI Engine never writes Firestore and never mints a loan note.
