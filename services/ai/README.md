# AL-AI Engine - Foundation Prototype

This service is Adam's Week 3 walking skeleton for the Agentic Lender AI
subsystem. It exposes a stable integration contract for AL-Core while the real
property model and multi-agent workflow are still being developed.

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

```bash
source .venv/bin/activate
python -m unittest discover -s tests -v
```

## Integration responsibilities

- **AL-Core** calls this service, stores the valuation/report/decision and owns
  authentication, persistence, lifecycle changes and underwriter actions.
- **AL-Mobile** and **AL-Web** call Core, not this service directly.
- The AI Engine never writes Firestore and never mints a loan note.
