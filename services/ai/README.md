# AI service

`app.py` exposes `GET /health`, `POST /valuate` and `POST /stress-test` on port 5001 locally, or the container port when hosted. Valuation returns a property estimate, a four-section report and an advisory recommendation. Stress tests return an unsaved interest-rate comparison. `AI_MODE=fixture` selects the original synthetic valuation response; stress tests require the real model. Missing models return 503 unless startup valuation fixture fallback is enabled; inference failures always return 503.

For local valuation and stress testing, follow [Run](#run). The standard
`requirements.txt` installs Flask and the pinned model libraries. The included
models work without Ollama or cloud API keys.

- `valuation_model.py` cleans the data and trains the original baseline.
- `service_model.py` trains and loads the house/apartment model, producing an estimate, calibrated range, version, asking-price comparison and model-based LTV.
- `committee.py` validates Core inputs and combines affordability, valuation, market and underwriting results.
- `market_evidence.py` reads and explicitly refreshes the dated ECB evidence in `evidence/ecb_mro.json`.
- `provider_client.py` makes bounded, schema-validated JSON requests to Ollama, Gemini and Groq.
- `agent_workflow.py` coordinates the four roles through LangGraph and assembles the credit memo.
- `market_research.py` retrieves official ECB and Central Bank of Ireland evidence and caches validated snapshots.
- `compare_models.py` runs the bundled fictional cases through individual providers or the mixed committee.
- `tests/` checks the models, calculations, API and failure handling; `reports/` stores evaluation results.

Data comes from the [Ireland House Properties Dataset 2024](https://www.kaggle.com/datasets/adnankhalid007/ireland-house-properties-dataset-2024), with its publisher licence recorded as MIT. Inputs are county, floor area, bedrooms, property type and BER; the target is advertised price. `data/DATA_PROFILE.md` records cleaning and provenance. The two trained models are included in Git so a fresh clone can run the service and tests. Raw training data and Python environments stay local.

Affordability uses illustrative prototype rules. The market section reports cached ECB evidence and its freshness. Every recommendation requires human review; Core owns database writes and application status changes.

## Hosted demo on Vercel

The AI Engine is live at **https://agentic-lender-ai.vercel.app**.
The public health check is https://agentic-lender-ai.vercel.app/health.
Core on Render uses that HTTPS base URL without a trailing slash.

The deployed Flask app uses the trained model and Python committee report
(`AI_LLM_PROVIDER=none`). This avoids external LLM quotas and keeps the model
independent of Gemini, Groq and Ollama during the demo. Fixture fallback is
disabled. The health endpoint is public and both POST endpoints require the
shared Core bearer token.

### Vercel project settings

| Setting | Value |
|---|---|
| Project | `agentic-lender-ai` (scope `a0-n`) |
| Framework preset | Flask |
| Entrypoint | `app.py` (exports `app`) |
| Python runtime | 3.12 (`.python-version` in the deployment source) |
| Function region | Dublin (`dub1`) |
| Source root | Staged contents of `services/ai` (see below) |
| Build and output settings | Framework defaults, no custom build command or output directory |
| Production domain | `agentic-lender-ai.vercel.app` |

Set these environment variables for **Production** in the AI project's Vercel
settings before deploying. The original deployment uses a direct source upload
rather than an automatic GitHub deployment, so changes on main require a
redeploy.

| Variable | Value |
|---|---|
| `AI_MODE` | `model` |
| `AI_ALLOW_FIXTURE_FALLBACK` | `false` |
| `AI_LLM_PROVIDER` | `none` |
| `AI_REQUIRE_SERVICE_TOKEN` | `true` |
| `AI_SERVICE_TOKEN` | Existing shared secret (store as a sensitive environment variable) |

Core's Render settings must contain `AI_URL=https://agentic-lender-ai.vercel.app`
and the same `AI_SERVICE_TOKEN` value. Generate a strong shared secret only when
setting up a new instance or rotating the existing token, and update both hosts
together. No Firebase credentials or cloud LLM keys are needed by the hosted AI.
Keep the token in the hosting dashboards and out of Git and client code.

### Redeploy from main

The current deployment was built from the AI files merged in PR #85. To recreate
its source layout, use the commands below from a checkout of the current main
branch. They create a temporary deployment directory from tracked Git files,
keep the local Python 3.11 setup intact and exclude training data, reports, tests,
virtual environments and local secrets from the uploaded source.

```bash
# Run from the repository root with main checked out and up to date.
stage=$(mktemp -d)
git archive HEAD services/ai | tar -xf - -C "$stage"
src="$stage/services/ai"
deploy="$stage/vercel-ai"
mkdir -p "$deploy/models" "$deploy/evidence" "$deploy/examples"
cp "$src"/*.py "$src"/requirements*.txt "$deploy/"
cp "$src"/models/*.joblib "$deploy/models/"
cp "$src"/evidence/*.json "$deploy/evidence/"
cp "$src"/examples/*.json "$deploy/examples/"
# Vercel's Flask detection needs an explicit Flask dependency in requirements.txt.
# Flatten the model lock and additional agent dependencies used by the live build.
{ cat "$src/requirements-week1-lock.txt"; printf '\n'; sed '1d' "$src/requirements-agents.txt"; } > "$deploy/requirements.txt"
printf '3.12\n' > "$deploy/.python-version"
cd "$deploy"
```

With the [Vercel CLI](https://vercel.com/docs/cli/link) installed, sign into an
account with access to the existing Vercel project, then link the temporary
folder to that project and deploy to production:

```bash
vercel link --scope a0-n --project agentic-lender-ai
vercel deploy --prod
```

Check that the deployment status is Ready and the production domain points to
it. If creating an equivalent new project, use the settings above and update
Core's `AI_URL` to the new production domain. Vercel runs Flask as a Python
function using the `app` exported by `app.py`; no Gunicorn start command is needed.
See [Vercel's Flask deployment guide](https://vercel.com/docs/frameworks/backend/flask).

### Verify the live deployment

From the repository root, use the bundled fictional requests (set the matching
`AI_SERVICE_TOKEN` in the current shell privately first):

```bash
export AI_URL=https://agentic-lender-ai.vercel.app
curl -fsS "$AI_URL/health"
curl -fsS "$AI_URL/valuate" -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $AI_SERVICE_TOKEN" \
  --data-binary @services/ai/examples/example_request.json
curl -fsS "$AI_URL/stress-test" -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $AI_SERVICE_TOKEN" \
  --data-binary @services/ai/examples/stress_test_request.json
```

Expect health `ok`, `mode=model_demo`, `modelReady=true`, `fallbackActive=false`,
provider `none` and schema version `1.0.0`. Both authenticated POSTs should return
HTTP 200 and require human review. Calls without the token should return 401.
Vercel scales down idle functions; warm up `/health` and Core's Render health
endpoint before the demo. The initial Vercel health request after deployment
completed in 5.1 seconds. Later live valuation and stress tests also completed
within Core's 30-second limit. Cold-start times can vary.

The Dockerfile is also retained for running the service in a container locally
or on another Docker host. It uses Python 3.11 and Gunicorn, binds to
`0.0.0.0:$PORT` (7860 if unset), and requires `AI_SERVICE_TOKEN`. From the
repository root:

```bash
docker build -t al-ai-demo services/ai
export AI_SERVICE_TOKEN="$(openssl rand -hex 32)"
docker run --rm -p 5001:7860 -e AI_SERVICE_TOKEN al-ai-demo
```

If hosting fails, use the local setup below.

### Provider limits

| Provider | Observed full graph (three fictional cases, 11 Nov) | Limitation |
|---|---:|---|
| Qwen 1.7B via Ollama | 23.6–35.2 seconds | Local RAM/CPU and model availability; can exceed Core's deadline. Remains a local option. |
| Gemini Flash-Lite | 10.6–20.6 seconds | Free-tier quotas, busy responses and model availability. The larger Flash model exceeded the deadline. |
| Groq GPT-OSS 20B | 2.1–4.8 seconds | Free-tier quotas and transient service errors; timing is not guaranteed. |
| Mixed committee | Varies across providers | Depends on all three providers and a local Ollama instance. |

A provider timeout, invalid response or exhausted quota returns 503; Core returns
502 and preserves the application as `Applied`. A retry after fixing the cause
is possible. The service never automatically buys capacity or silently changes
providers. For the integrated hosted demo, use `none`; it still runs the trained
model and Python calculations. If enabling a single cloud provider later, use a
server-side secret (`GROQ_API_KEY` or `GEMINI_API_KEY`) and test the full Core
request first. Keep the 25-second workflow deadline below Core's 30 seconds.

## Cloud models and LangGraph committee (AI-09)

`AI_LLM_PROVIDER=committee` runs a four-role LangGraph workflow. The first three
roles run concurrently. The underwriting strategist reads their actual outputs
and produces the advisory synthesis.

| Role | Default provider/model | Input |
|---|---|---|
| Affordability | Groq, `openai/gpt-oss-20b` | Derived budget, income/debt checks and explicit assumptions |
| Valuation | Ollama, `qwen3:1.7b` | Listing-price comparison, model limitations and professional-assessment requirement |
| Market research | Gemini, `gemini-3.5-flash-lite` | Official ECB/CBI source status and the calculated mortgage trend |
| Underwriting strategist | Groq, `openai/gpt-oss-20b` | All three upstream analyses, calculated policy result and required follow-up checks |

The final recommendation is the most cautious of the calculated policy and
role recommendations. A calculated decline remains a decline. Missing or stale
market evidence requires a conditional result or decline, with an explicit
follow-up condition. The memo records differing recommendations. Python
supplies the numerical fields, provisional green proposal and mandatory human
checks. `regulatoryCheckPerformed` remains false.

Each role returns structured analysis. Concern and condition identifiers map to
supplied calculations, warnings and human checks. Source identifiers map to
retrieved evidence. Unknown identifiers are rejected. Qualitative summaries keep
figures in the numerical/source fields. These checks constrain generated text;
the narrative still requires human review. Python writes the agreement summary
and final decision explanation from the recorded recommendations and checks.
The strategist receives the other agents’ draft analyses. Each returned role
summary uses the agent’s validated recommendation and selected concerns. The
role assessments also retain evidence references and selected follow-up checks.

All providers receive the same qualitative case facts and source references for
each role. Python derives these from the calculated figures. Raw amounts and
rate values remain in the structured report, preventing the small local model
from repeatedly trying to insert figures into a text-only explanation.

The existing `valuation`, `agentReport` and `committeeDecision` objects retain
schema version 1.0.0 and mode `model_demo`. `agentReport.creditMemo` adds the
policy recommendation, final recommendation, role findings, agreement summary,
disagreements, conditions, sources and limitations. `agentReport.generation`
records LangGraph, prompt/workflow versions, role/provider/model details, token
counts and timings. Core already saves these nested fields in the report.

### Setup and run

Install Python 3.11 and Ollama. From `services/ai` on macOS/Linux:

```bash
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements-agents.txt
ollama pull qwen3:1.7b
```

On a fresh clone, create a local `.env` using `.env.example` and enter
`GEMINI_API_KEY` and `GROQ_API_KEY`. Add settings to an existing `.env` through
the editor. The service loads this file without overriding environment variables.
Git ignores `.env`; `.env.example` contains setting names and empty key fields.
Use free-tier projects/accounts for the student demo.

With Ollama running, start the service:

```bash
AI_MODE=model AI_ALLOW_FIXTURE_FALLBACK=false AI_LLM_PROVIDER=committee .venv/bin/python -B app.py
```

Windows PowerShell:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-agents.txt
$env:AI_MODE = "model"
$env:AI_ALLOW_FIXTURE_FALLBACK = "false"
$env:AI_LLM_PROVIDER = "committee"
.\.venv\Scripts\python.exe -B app.py
```

Send the existing `examples/example_request.json` to `/valuate` using the curl
or PowerShell examples below. Inspect `agentReport.creditMemo` and
`agentReport.generation.roles`. Health checks confirm configuration and local
model availability. Cloud authentication and remaining quotas are verified by
explicit requests, rather than inferred from a configured key.

`AI_LLM_PROVIDER=gemini` or `groq` runs the same graph with that provider in all
four roles. `ollama` retains the existing single-call explanation mode, and
`none` retains the Python report. Committee and cloud modes require real-model
operation with fixture fallback disabled. `/stress-test` uses Python calculations.

| Setting | Default |
|---|---|
| `AI_GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `AI_GROQ_MODEL` | `openai/gpt-oss-20b` |
| `AI_WORKFLOW_TIMEOUT_SECONDS` | `25`, positive and below Core's current thirty-second limit |
| `AI_ECB_EVIDENCE_PATH` | `evidence/ecb_mro.json` |
| `AI_MORTGAGE_EVIDENCE_PATH` | `evidence/irish_mortgage.json` |

Flash-Lite was selected after live Gemini Flash requests exceeded the service
deadline. Provider model names are configurable and their free-tier availability
and quotas should be checked when setting up an account. Calls use bounded
outputs and deadlines. A quota error stops the request; the service makes no
automatic paid upgrade or provider substitution.

### Team demo through Core

Run Core, this AI service and the Firebase Auth and Firestore emulators on the
same demo machine. Set `AI_URL=http://127.0.0.1:5001` in Core. Use the same
Firebase project ID for Core and the clients, and seed fictional demo accounts
as described in the [Core README](../core/README.md). The clients reach AI
through Core, and the AI service and Ollama listen on the host’s loopback.

For a client on another machine, make Core (port 5000) and the Auth emulator
(port 9099) reachable from that machine. Web uses `VITE_API_URL` for Core and
the Auth emulator URL in `apps/web/src/firebase.js`. Set Core’s `CORS_ORIGIN` to
the browser app’s origin. Android’s emulator defaults use `10.0.2.2` for Core
and Auth on its own host. For a shared demo host, update both Android addresses
and permit that host in the Android demo network security config. Allow at
least 35 seconds for Android to read a live valuation response so Core can
finish its 30-second request to AI.

Rehearse the exact client flow before the demo and save a successful fictional
report for playback if live inference is unavailable. The report’s decision and
agreement summaries are in `committeeDecision` and `agentReport.creditMemo`.

### Research sources and cache

The market tool checks the existing ECB cache and the CBI mortgage snapshot.
When evidence is missing, invalid or stale, it retrieves the official source
with a bounded request and validates the result before atomic replacement.
Failed refreshes retain the previous bytes and retrieval date, with a warning.
The tool sends no application data to the sources.

The CBI source is Table B.2.1, the `Table B.2.1 - Rates` sheet, column D under
house purchases and new lending excluding renegotiations. Header checks prevent
silently reading a different series. The latest two consecutive monthly
observations determine `rising`, `falling` or `unchanged`, with a basis-point
difference. This describes those monthly observations. Rates are weighted
aggregate statistics and are not an individual mortgage offer.

CBI freshness requires a source check within seven days and a latest observation
within one hundred days of today, accommodating the monthly publication lag.
Reference months and retrieval dates are recorded separately. Missing/invalid
evidence has no available benchmark; stale data retains its historical value.
Neither the ECB rate nor this benchmark sets the illustrative applicant APR.

### Tests and terminal comparison

Run the full offline suite with `AI_LLM_PROVIDER=none`:

```bash
AI_LLM_PROVIDER=none .venv/bin/python -B -m unittest discover -s tests -v
```

Cloud/provider tests use mocked transports. Real calls are explicit through
`/valuate` or this terminal command:

```bash
.venv/bin/python -B compare_models.py --providers committee --cases approve conditional decline
```

To compare providers on identical fictional inputs, use:

```bash
.venv/bin/python -B compare_models.py --providers ollama gemini groq --cases approve conditional decline --pause-seconds 60
```

Each comparison runs the full four-role graph using the selected provider and
prints a JSON line containing the case, provider, elapsed time and full AL
response. Failed runs identify the error and return a nonzero exit code.
`--pause-seconds` adjusts the delay between runs for free-tier quotas, with a
thirty-second default and sixty seconds suggested for all-role Groq comparisons. This
comparison does not write to Core or Firestore. Its standalone deadline defaults
to ninety seconds because four local-model roles can exceed the API budget on
a laptop. `--timeout-seconds` changes that comparison limit up to one hundred
twenty seconds. The service API retains its twenty-five-second default.

Errors include missing keys, rejected authentication/model access, exhausted
quota, missing model, invalid output and workflow timeout. The service returns
503 without a partial report. Core returns 502 and leaves the application
`Applied`, so the request can be retried after the cause is resolved.

### Verification record, updated 19 December 2026

The restored local environment passed 121 automated tests on 11 November.
The later dependency fix (PR #55) passed all 122 tests. On 19 December,
all 124 tests passed in a clean Python 3.11 environment after adding hosted
service-token coverage. Both real-model POSTs returned 200 with the token and
401 without it using the Flask test client. Core’s request-header helper passed
local checks with and without a token. On 19 December, the deployed Vercel
service passed 27 live API checks including both endpoints, all three advisory
outcomes, BER cut-offs, stress comparisons and invalid/authentication requests.
A separate 18-check end-to-end run using local Core, Firebase emulators, the
live Vercel AI and a local Hardhat chain passed through valuation, stress test,
underwriter approval, minting, audit verification and closure. Nine explicit
live comparisons completed using the three bundled cases on each provider.
Each comparison ran all four roles through that provider and retained the
calculated valuation, repayment fields, source records and human-review flag.

| Provider | Positive policy case | Conditional policy case | Decline policy case | Observed full-graph time |
|---|---|---|---|---|
| Qwen | Approve | Conditionally_Approve | Decline | 23.6–35.2 seconds |
| Gemini | Conditionally_Approve | Conditionally_Approve | Decline | 10.6–20.6 seconds |
| Groq | Conditionally_Approve | Conditionally_Approve | Decline | 2.1–4.8 seconds |

The cloud models were more cautious on the positive policy case. The report
records this disagreement. No model upgraded a calculated decline. These are
fictional-case checks and observed timings, rather than lending accuracy or
performance guarantees. The standalone local comparison needs its longer
deadline; the mixed committee calls Qwen for only the valuation role.

Real mixed-committee requests passed through Core and isolated Auth/Firestore
emulators for all three policy cases. Core saved the memo, model provenance and
market evidence, rejected duplicate requests, and retained `Applied` with no
saved result documents after missing-key, quota, malformed-output and timeout
failures. A later retry succeeded. Cold-cache research also fetched and
validated both official sources, including consecutive CBI monthly observations.

Earlier live attempts encountered busy cloud responses, per-minute quotas and
invalid model output. The bounded retry and explicit failure paths remain
necessary with free services. Verification covers the backend and local
emulators; Mobile/Web display needs its own integration checks. Teammate review
and merge remain outstanding for this local cloud/framework implementation.

## Local Qwen explanations

Set `AI_LLM_PROVIDER=ollama` to add local `qwen3:1.7b` explanations to
`POST /valuate`. Python first calculates the property estimate, affordability,
market evidence and advisory recommendation. One Ollama request explains the
four report sections and the committee reasoning. Its input contains qualitative
case facts without borrower identity or request identifiers.

The response retains `mode: "model_demo"` and the existing numerical fields,
recommendations, risk flags, assumptions and human-review conditions. Qwen fills
the sections' `summary` fields, underwriting `notes` and committee
`reasoningSummary`. `agentReport.generation` records `provider`, `model`,
`promptVersion`, `status: "completed"` and `generationTimeMs`; Core saves this
metadata with the report. The workflow trace includes `ollamaExplanations`.

With Ollama running, download the model once if needed:

```bash
ollama pull qwen3:1.7b
```

After installing the existing Python requirements below, start the service
from `services/ai` on macOS/Linux:

```bash
AI_MODE=model AI_ALLOW_FIXTURE_FALLBACK=false AI_LLM_PROVIDER=ollama .venv/bin/python -B app.py
```

Windows PowerShell:

```powershell
$env:AI_MODE = "model"
$env:AI_ALLOW_FIXTURE_FALLBACK = "false"
$env:AI_LLM_PROVIDER = "ollama"
.\.venv\Scripts\python.exe -B app.py
```

Check `http://127.0.0.1:5001/health` for `modelReady: true` and
`llm: {"provider": "ollama", "model": "qwen3:1.7b", "ready": true}`.
The readiness check confirms the model is installed and Ollama responds;
the valuation request exercises generation. Send the bundled example from a
second terminal in `services/ai`:

```bash
curl --silent --show-error http://127.0.0.1:5001/valuate \
  -H "Content-Type: application/json" \
  --data-binary @examples/example_request.json | python3 -m json.tool
```

| Setting | Default | Purpose |
|---|---|---|
| `AI_LLM_PROVIDER` | `none` | `none` uses the existing Python report; `ollama` adds Qwen explanations |
| `AI_OLLAMA_URL` | `http://127.0.0.1:11434` | Ollama base URL |
| `AI_OLLAMA_MODEL` | `qwen3:1.7b` | Installed model tag |
| `AI_OLLAMA_TIMEOUT_SECONDS` | `20` | Positive HTTP timeout, kept below Core's current thirty-second request limit |

Ollama uses schema-constrained JSON, non-streamed output, thinking disabled,
temperature zero, a bounded response and a ten-minute model keep-alive.
Validation checks the model identity, completion status, schema, explanation
length and echoed recommendation. Explanations use plain English without digits
or assurance terms such as `approved`, `verified` or `regulatory`. This limits
known misleading output; generated prose still needs human review.

Stopped/unreachable Ollama, a missing model, timeout or invalid output returns
503 with `ollama_unavailable`, `ollama_model_missing` or
`ollama_invalid_response`. A partial report is not returned. Core's existing
failure path returns 502 and leaves the application `Applied`, allowing a retry
after the service is restored. Ollama requires real-model mode with fixture
fallback disabled. `/stress-test` continues to calculate its comparison in
Python.

The existing test command runs offline with `AI_LLM_PROVIDER=none` and includes
mocked Ollama success, validation and transport failures. Running the curl
example with Ollama selected tests the actual local model. Teammates can run
the same services on their own machine. A shared demo requires their apps and
Firebase setup to point to the host running Core; Flask and Ollama can communicate
locally on that host.

This single-call mode also supports the local explanation demo. The committee
mode above adds the two cloud providers and the agent framework.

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
still use the flagged illustrative defaults when absent, and missing or stale
market evidence stays visible. Every outcome keeps `humanReviewRequired: true`
and the income, professional valuation, market, BER-proof and underwriter
verification conditions. That follow-up passed 49 tests, including all three
outcomes through the real-model API. It was added after Sprint 1.

### Run

A fresh clone includes `models/service_model.joblib` for the API and
`models/baseline.joblib` for the tests. Install Python 3.11, then run the
following from `services/ai`. No training dataset or separate download is
needed to use the included models. `requirements.txt` includes the pinned
Flask and model dependencies from `requirements-week1-lock.txt`.
`AI_LLM_PROVIDER=none` runs the local model and Python report without Ollama
or cloud API keys, including when a local `.env` selects another provider.

macOS/Linux:

```bash
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
AI_MODE=model AI_ALLOW_FIXTURE_FALLBACK=false AI_LLM_PROVIDER=none .venv/bin/python -B app.py
```

Windows PowerShell:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:AI_MODE = "model"
$env:AI_ALLOW_FIXTURE_FALLBACK = "false"
$env:AI_LLM_PROVIDER = "none"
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

For the full offline test suite or cloud/LangGraph features, also install
`requirements-agents.txt`; it includes the same pinned model dependencies:

```bash
.venv/bin/python -m pip install -r requirements-agents.txt
AI_LLM_PROVIDER=none .venv/bin/python -B -m unittest discover -s tests -v
```

Windows PowerShell:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-agents.txt
$env:AI_LLM_PROVIDER = "none"
.\.venv\Scripts\python.exe -B -m unittest discover -s tests -v
```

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

GRN-03 was verified with **52 tests**. To try the examples, use the valuation
commands above with `berRating` set to `B3` and then `C1`. Invalid or missing BER
returns 422 without a proposal. See [UC-EP5](../../docs/use_cases/UC-EP5-Green.md)
for the AI flow and tests. Rate scenarios use the separate endpoint below.

## Sprint 2: market evidence (AI-06)

`POST /valuate` includes the ECB main refinancing operations rate in
`agentReport.marketResearcher`, with its source URL, series, unit, effective
date and retrieval date. The bundled snapshot was fetched from the
[official ECB series](https://data.ecb.europa.eu/data/datasets/FM/FM.B.U2.EUR.4F.KR.MRR_FR.LEV).
It records 2.65% effective 16 September 2026, checked on 9 November 2026.

From `services/ai`, refresh it using the prepared environment:

```bash
.venv/bin/python -B market_evidence.py --refresh
```

Windows PowerShell:

```powershell
.\.venv\Scripts\python.exe -B market_evidence.py --refresh
```

Without `--refresh`, the command only prints the cached report. Exit code 0
means fresh evidence; 1 means stale/missing/invalid evidence or a failed refresh.
The refresh uses the [ECB CSV API](https://data.ecb.europa.eu/help/api/data-examples)
with a ten-second timeout, one observation and an end date of today in UTC.
It validates the series, units, value and dates before atomically replacing
the snapshot. A failed download or invalid response preserves the old file.

| `evidenceStatus` | Meaning |
|---|---|
| `fresh` | Valid evidence checked no more than seven calendar days ago; `baseRateAvailable: true` |
| `stale` | Last check was more than seven days ago; historical value/source/dates retained, `baseRateAvailable: false` and refresh warning |
| `missing` | No snapshot; rate unavailable, with a zero numeric sentinel and blank source/dates |
| `invalid` | Unreadable data, wrong source/units, invalid value or future/inconsistent dates; rate unavailable with a warning |

The seven-day window is a project policy, not an ECB requirement. It measures
the last successful source check, not the date the rate changed. Reading the
cached market evidence never refreshes its timestamp or fetches the ECB source. An
offline clone therefore still values properties and clearly flags old evidence.

`usedForPricing: false` identifies the ECB rate as market context. The 4%/6%
repayment assumptions, GRN-03 APR proposal, model and recommendation rules stay
unchanged. `mortgageBenchmarkTrend` remains `not_researched`; a central bank
policy rate alone does not establish a mortgage-market trend. Core should
preserve the source, dates, status and warning when displaying the report.

The AI-06 follow-up brought the suite to **71 tests**, including fresh, stale, missing and invalid
evidence, zero/negative values, failed refreshes, preserved snapshots and the
real-model API with no outbound requests. Success/failure examples are in
`tests/test_market_evidence.py`. Wireframe: n/a; the flow is a backend component.

## Sprint 2: interest-rate stress test (WEB-06 support)

Core can send the usual valuation inputs plus `scenarioApr` to `POST /stress-test`.
The AI compares the illustrative 4% baseline with that exact APR, using the same
valuation for both. Each side returns repayment, surplus, debt/income ratio,
risk flags and an advisory outcome requiring human review. Deltas are scenario minus
baseline. A 6% scenario on the bundled loan returns EUR 1966.53/month versus
EUR 1565.92 at 4%, an increase of EUR 400.61. No extra margin or green discount
is added. The ordinary `/valuate` calculation stays at 4% base and 6% stress.

With the real-model service running, from `services/ai`:

```bash
curl http://127.0.0.1:5001/stress-test \
  -H "Content-Type: application/json" \
  --data-binary @examples/stress_test_request.json
```

Windows PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:5001/stress-test -ContentType 'application/json' -Body (Get-Content -Raw examples/stress_test_request.json)
```

Change top-level `scenarioApr` to try another percentage; zero is valid.
`simulationOnly` and `humanReviewRequired` stay true. Missing/invalid rates
return 422; fixture mode, missing models and calculation failures return 503
without a comparison. No application, saved report, approved APR or evidence
snapshot is changed, and no external call is made.

The [AI contract](../../shared/contracts/ai-schema.md#post-stress-test) is the
handoff for Jakub's Core route and Victor's WEB-06 screen. Core must enforce
staff access, load the application/property and return this result without
saving it. Those components still need their own implementation and integration
check. `tests/test_stress_test.py` covers success/failure, rate-driven risk,
fixed valuation, unchanged results and offline operation. Backend wireframe: n/a.

Verified 10 November 2026: all 83 AI tests passed, including 12 stress-test tests,
in a clean Python 3.11 environment using `requirements-week1-lock.txt`.
