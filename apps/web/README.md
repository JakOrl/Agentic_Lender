# How to Run

Open each terminal at the repository root. The AI service requires Python 3.11.

## Terminal 1
```
cd ./firebase/
firebase emulators:start
```
## Terminal 2
```
cd ./services/core
npm run seed
npm run dev
```
## Terminal 3

macOS/Linux:

```bash
cd ./services/ai
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
AI_MODE=model AI_ALLOW_FIXTURE_FALLBACK=false AI_LLM_PROVIDER=none .venv/bin/python -B app.py
```

Windows PowerShell:

```powershell
cd ./services/ai
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:AI_MODE = "model"
$env:AI_ALLOW_FIXTURE_FALLBACK = "false"
$env:AI_LLM_PROVIDER = "none"
.\.venv\Scripts\python.exe -B app.py
```

Keep this terminal running. Check <http://127.0.0.1:5001/health> before using
valuation or stress testing: expect `status: "ok"`, `mode: "model_demo"` and
`modelReady: true`. Core's `.env` must set `AI_URL=http://127.0.0.1:5001`.
The trained model is included; this setup needs no dataset, retraining, Ollama
or cloud API keys. See the [AI README](../../services/ai/README.md#run) for
example requests, tests and optional cloud/model-provider setup.

## Terminal 4
```
cd ./apps/web
npm run dev
```

This does not include the AI. This file will be updated
