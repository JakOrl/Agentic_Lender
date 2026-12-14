# AL (Agentic Lender)

An educational mortgage origination platform. Borrowers apply on an Android app, an AI engine values the property and a committee of AI agents recommends a decision, a human underwriter approves or declines on a web portal, and approved loans are minted on a local blockchain as a loan note with a verifiable audit hash. Green Mortgages give a 0.25 point discount for energy-efficient homes (BER A1 to B3).

Everything runs locally. No real money, no real network, no real customer data.

| Member | Subsystem | Folder |
|---|---|---|
| Jakub Orlowski (group leader) | AL-Core and Ledger | `services/core`, `blockchain`, `firebase`, `shared/contracts` |
| Adam O'Neill | AL-AI Engine | `services/ai` |
| Victor Obiejesi | AL-Web | `apps/web` |
| Luka Puskaric | AL-Mobile | `apps/mobile` |

## How it fits together

Apart from logging in with Firebase Auth, Mobile and Web only ever talk to Core. Core is the only service that talks to Firestore, the AI Engine and the blockchain.

| Service | Tech | Port |
|---|---|---|
| Firebase emulators (Auth, Firestore) | Firebase CLI | 9099, 8080, UI on 4000 |
| AL-Core | Node, Express | 5000 |
| AL-AI Engine | Python 3.11, Flask | 5001 |
| AL-Web | React, Vite | 5173 |
| Ledger | Hardhat | 8545 |
| AL-Mobile | Kotlin, Android emulator | reaches Core at `10.0.2.2:5000` |

See `docs/architecture/architecture.md` for diagrams.

## What you need installed

| Tool | Version | Used by |
|---|---|---|
| Node.js | 20 or newer | Core, Web, Ledger |
| Java | 21 | Firebase emulators |
| Firebase CLI | `npm install -g firebase-tools` | Emulators |
| Python | 3.11 exactly | AI Engine |
| Android Studio | with an emulator (API 35 or newer) | Mobile |

On Windows, if Python 3.11 is missing: `winget install Python.Python.3.11`. If the emulators complain about Java, check `java -version` says 21.

## First-time setup

From the repository root:

```powershell
cd services/core;  npm install;  copy .env.example .env;  cd ../..
cd blockchain;     npm install;  cd ..
cd apps/web;       npm install;  cd ../..
cd services/ai;    py -3.11 -m venv .venv;  .\.venv\Scripts\python.exe -m pip install -r requirements.txt;  cd ../..
```

macOS or Linux: use `cp` instead of `copy`, `python3.11` instead of `py -3.11`, and `.venv/bin/python` instead of `.\.venv\Scripts\python.exe`.

## Running everything

Open one terminal per step, each starting at the repository root, and leave them running. Start them in this order.

**1. Firebase emulators**
```powershell
cd firebase
firebase emulators:start
```
Emulator UI: http://localhost:4000. The emulators keep nothing when they stop, so seed again after every restart (step 5).

**2. Local blockchain**
```powershell
cd blockchain
npm run node
```
It prints 20 test accounts. Copy **Account #0's private key**.

**3. Deploy the loan note contract** (new terminal, once the node is up)
```powershell
cd blockchain
npm run deploy:local
```
Then put these in `services/core/.env`:
```
LOAN_NOTE_ADDRESS=<address printed by the deploy>
LEDGER_PRIVATE_KEY=<Account #0 private key from step 2>
```
These are Hardhat's public test keys. Never use a real key and never commit `.env`. The chain forgets everything when the node stops, so after restarting step 2, deploy again and update `LOAN_NOTE_ADDRESS`. Loans minted before a restart will no longer verify.

**4. AI Engine**
```powershell
cd services/ai
$env:AI_MODE = "model"
$env:AI_ALLOW_FIXTURE_FALLBACK = "false"
$env:AI_LLM_PROVIDER = "none"
.\.venv\Scripts\python.exe -B app.py
```
Check http://127.0.0.1:5001/health shows `"status": "ok"`. This uses the trained model with no API keys. If the model won't load, use `$env:AI_MODE = "fixture"` for synthetic results. Cloud and Ollama providers are optional and described in `services/ai/README.md`.

**5. Core**
```powershell
cd services/core
npm run seed
npm run dev
```
Check http://localhost:5000/health.

**6. Web portal**
```powershell
cd apps/web
npm run dev
```
Open http://localhost:5173.

**7. Mobile app**
Open `apps/mobile` in Android Studio, start an emulator and press Run. The app reaches Core at `10.0.2.2:5000`, which is the emulator's address for your PC.

## Test logins

Created by `npm run seed`. Password for all of them: `password123`.

| Email | Role | Use on |
|---|---|---|
| `borrower1@al.test`, `borrower2@al.test` | Borrower | Mobile |
| `broker1@al.test`, `broker2@al.test` | Broker | Web |
| `underwriter1@al.test` | Underwriter | Web (decide, mint, add staff) |

## Demo walkthrough

1. On Mobile as `borrower1@al.test`: add a property with BER `A2` and certificate `BER102345678`, apply, and request the valuation.
2. On Web as `underwriter1@al.test`: open the application, read the AI report, approve it with the BER certificate box ticked. The APR drops from 4.00% to 3.75%.
3. Mint the loan note. The status becomes `Funded`.
4. The dossier shows the audit check against the blockchain. Mobile shows the final APR.

## Running the tests

| Folder | Command | Needs |
|---|---|---|
| `services/core` | `npm test` | Firebase emulators running |
| `blockchain` | `npm test` | Nothing |
| `services/ai` | Once: `.\.venv\Scripts\python.exe -m pip install -r requirements-agents.txt`, then `$env:AI_LLM_PROVIDER = "none"` and `.\.venv\Scripts\python.exe -B -m unittest discover -s tests -v` | Nothing |
| `apps/mobile` | Run the unit tests in Android Studio | Nothing |

## Repository layout

| Path | What's in it |
|---|---|
| `apps/mobile` | AL-Mobile, the borrower app |
| `apps/web` | AL-Web, the staff portal |
| `services/core` | AL-Core, the API that everything goes through |
| `services/ai` | AL-AI Engine, valuation and the agent committee |
| `blockchain` | The LoanNote contract and Hardhat setup |
| `firebase` | Emulator config and Firestore rules |
| `shared/contracts` | The API contract, Firestore schema and AI response schema all teams build against |
| `docs` | Architecture, use cases, wireframes, backlogs, retrospectives and meeting notes |

Each app and service folder has its own README.

## Common problems

| Problem | Fix |
|---|---|
| `No suitable Python runtime found` | Python 3.11 isn't installed. See "What you need installed" |
| `Cannot find package '@tailwindcss/vite'` | Run `npm install` in `apps/web` |
| Emulators fail to start or mention Java | Java 21 isn't the active version. Check `java -version` |
| Port 4000 in use | Something else is using the Emulator UI port. Close it, nothing else should run on 4000 |
| Web or Mobile shows 401 after a restart | The emulators were restarted, so old logins are gone. Run `npm run seed` and log in again |
| Mint returns 502 | Step 2 isn't running, or `LOAN_NOTE_ADDRESS` or `LEDGER_PRIVATE_KEY` is missing or out of date in `services/core/.env`. Restart Core after changing `.env` |
| Audit check says the note isn't on the chain | The Hardhat node was restarted. Deploy again and mint a new application |
| Valuation returns 502 | The AI Engine isn't running, or `/health` isn't `ok` |