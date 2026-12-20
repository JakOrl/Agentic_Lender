# AL (Agentic Lender)

An educational mortgage origination platform. Borrowers apply on an Android app, an AI engine values the property and a committee of AI agents recommends a decision, a human underwriter approves or declines on a web portal, and approved loans are minted on a blockchain as a loan note with a verifiable audit hash. Green Mortgages give a 0.25 point discount for energy-efficient homes (BER A1 to B3).

It can be used live, through the deployed version, or run entirely on your own machine. Either way there is no real money and no real customer data: the live ledger is Sepolia, a free Ethereum test network, and the local ledger is a Hardhat chain.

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

## Two ways to run it

| | Live | Local |
|---|---|---|
| What it is | The deployed version, already running online | Every service running on your own PC |
| Setup | None, open the website | Install the tools and start each service |
| Ledger | LoanNote contract on Sepolia (test network) | Hardhat chain, through Docker Compose or `npm run node` |
| Database | Firebase project `al-agentic-lender` | Firebase emulators, wiped on every restart |
| Good for | Trying the system and the demo | Development, running the tests, and a backup for the demo |

## Option 1: Use the live deployment

Nothing needs to be installed to use the web portal.

| Service | Where it runs | Address |
|---|---|---|
| AL-Web | Vercel | https://agentic-lender-jval.vercel.app |
| AL-Core | Render (free tier) | https://agentic-lender.onrender.com (check `/health`) |
| AL-AI Engine | Vercel | https://agentic-lender-ai.vercel.app (check `/health`) |
| Ledger | Ethereum Sepolia test network | LoanNote contract `0x2fAA18e81Ad6194f921cf5142D6489753f9AE026`, viewable at https://sepolia.etherscan.io/address/0x2fAA18e81Ad6194f921cf5142D6489753f9AE026 |
| Auth and database | Firebase | Project `al-agentic-lender` |

### Using it

1. **Wake Core first.** Core is on Render's free tier, which sleeps when idle. Open https://agentic-lender.onrender.com/health and wait until it shows `ok`. The first request after a quiet spell takes about 50 seconds.
2. **Web portal.** Open https://agentic-lender-jval.vercel.app and log in as an underwriter or broker.
3. **Mobile app.** Open `apps/mobile` in Android Studio and press Run. The app is already pointed at the live Core.
4. Follow the demo walkthrough below. Minting on Sepolia takes about 15 to 30 seconds, because the transaction has to be confirmed in a block.

Live logins are not published in this repository, because anyone with the link could use them. They are provided with the project submission.

### How the live version is configured

The secrets live only in each host's settings, never in this repository.

| Host | Settings |
|---|---|
| Render (Core) | `FIREBASE_SERVICE_ACCOUNT`, `CORS_ORIGIN`, `AI_URL`, `AI_SERVICE_TOKEN`, `LEDGER_RPC_URL`, `LEDGER_CHAIN_ID` (`11155111`), `LOAN_NOTE_ADDRESS`, `LEDGER_PRIVATE_KEY` |
| Vercel (Web) | `VITE_API_URL`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` |
| Vercel (AI) | The same service token as Core's `AI_SERVICE_TOKEN` |
| Firebase | The web address is listed under Authentication, Authorised domains |

URLs in these settings have no trailing slash. To redeploy the contract to Sepolia, see `blockchain/README.md`.

## Option 2: Run it locally

### What you need installed

| Tool | Version | Used by |
|---|---|---|
| Node.js | 20 or newer | Core, Web, Ledger |
| Java | 21 | Firebase emulators |
| Firebase CLI | `npm install -g firebase-tools` | Emulators |
| Python | 3.11 exactly | AI Engine |
| Android Studio | with an emulator (API 35 or newer) | Mobile |
| Docker Desktop | any recent version | Ledger, optional (`npm run node` works too) |

On Windows, if Python 3.11 is missing: `winget install Python.Python.3.11`. If the emulators complain about Java, check `java -version` says 21.

### First-time setup

From the repository root:

```powershell
cd services/core;  npm install;  copy .env.example .env;  cd ../..
cd blockchain;     npm install;  cd ..
cd apps/web;       npm install;  cd ../..
cd services/ai;    py -3.11 -m venv .venv;  .\.venv\Scripts\python.exe -m pip install -r requirements.txt;  cd ../..
```

macOS or Linux: use `cp` instead of `copy`, `python3.11` instead of `py -3.11`, and `.venv/bin/python` instead of `.\.venv\Scripts\python.exe`.

### Running everything

Open one terminal per step, each starting at the repository root, and leave them running. Start them in this order.

**1. Firebase emulators**
```powershell
cd firebase
firebase emulators:start
```
Emulator UI: http://localhost:4000. The emulators keep nothing when they stop, so seed again after every restart (step 5).

**2. Local blockchain**

With Docker Desktop running, from the repository root:
```powershell
docker compose up --build
```
This starts the Hardhat node and deploys the loan note contract, so skip step 3. It is ready when the log shows `LoanNote deployed to: 0x5FbDB2315678afecb367f032d93F642f64180aa3`.

Without Docker:
```powershell
cd blockchain
npm run node
```

**3. Deploy the loan note contract** (only without Docker, in a new terminal once the node is up)
```powershell
cd blockchain
npm run deploy:local
```

Either way, put these in `services/core/.env`:
```
LOAN_NOTE_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
LEDGER_PRIVATE_KEY=<Account #0's private key>
```
The node prints 20 test accounts when it starts. With Docker, see them with `docker compose logs ledger`. These are Hardhat's public test keys. Never use a real key and never commit `.env`.

The chain forgets everything when it stops. Docker Compose deploys again on every start; without Docker, run step 3 again. The first deploy on a fresh chain always gets the same address, so `.env` doesn't change, but loans minted before a restart will no longer verify (KF-02).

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
The app points at the live system by default. To use your local setup, make the two changes in "Run against a local Core" in `apps/mobile/README.md`: set `BASE_URL` to `http://10.0.2.2:5000/`, and connect to the Auth emulator in `MainActivity.kt`. Then open `apps/mobile` in Android Studio, start an emulator and press Run. Change both back to use the live system again.

### Test logins

For the local setup only, created by `npm run seed`. Password for all of them: `password123`.

| Email | Role | Use on |
|---|---|---|
| `borrower1@al.test`, `borrower2@al.test` | Borrower | Mobile |
| `broker1@al.test`, `broker2@al.test` | Broker | Web |
| `underwriter1@al.test` | Underwriter | Web (decide, mint, add staff) |

## Demo walkthrough

The same for live and local.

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
| `docker-compose.yml` | Starts the local Hardhat chain and deploys the LoanNote contract in one command |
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
| `docker compose up` can't connect to Docker | Start Docker Desktop and wait until it says it's running |
| Port 8545 already in use | A Hardhat node is already running, from `npm run node` or an earlier `docker compose up`. Stop it first (`docker compose down`) |
| Audit check says the note isn't on the chain | The Hardhat node was restarted. Deploy again and mint a new application |
| Valuation returns 502 | The AI Engine isn't running, or `/health` isn't `ok` |
| Live: the first request hangs or fails | Core on Render was asleep. Open its `/health` page, wait for `ok`, then try again |
| Live: the web portal shows `Request failed (404)` | A URL setting has a trailing slash, so requests go to `//applications`. Remove the slash in the host's settings and redeploy |
| Live: mint takes a long time | Normal on Sepolia, it waits for the transaction to be confirmed. Core allows up to 60 seconds |