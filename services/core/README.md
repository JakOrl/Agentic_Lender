# AL-Core

The backend for Agentic Lender. Mobile and Web only talk to Core. Core checks who is calling, stores data in Firestore, and talks to the AI Engine and the ledger.

Owner: Jakub

## Files and folders

| Path | What it does |
|---|---|
| `index.js` | Starts the server. Loads `.env` first, then runs the app on `PORT` (5000). |
| `src/app.js` | Builds the Express app: CORS, JSON parsing, the routes and the error handler. Does not start the server, so tests can load it. |
| `src/firebase.js` | Connects Core to Firebase Auth and Firestore. Uses the local emulators when the emulator settings in `.env` are set. |
| `src/middleware/auth.js` | `authenticate` checks the login token, finds the user's role (creating new users as `borrower`) and attaches them to the request. `requireRole` limits a route to certain roles. |
| `src/routes/properties.js` | `POST /properties` and `GET /properties/:id`. |
| `src/routes/application.js` | Every `/applications` route: create, list and read applications, the AI result routes, the underwriter decision, stress test, mint, loan note and messages. |
| `src/routes/feedback.js` | `POST /feedback`. Saves support requests and feedback from any signed-in user. |
| `src/assignBroker.js` | Picks the next broker by round robin, using the `meta/brokerAssignment` counter. |
| `src/greenDiscount.js` | GRN-04. Works out the base APR, the Green Mortgage discount, the final APR and the reason, when an underwriter approves. |
| `src/aiEngine.js` | Shared helpers for the AI Engine. Builds the property and loan figures sent to the AI, with no identity data, for both the valuation and the stress test. |
| `src/ledger.js` | COR-06. The only file that talks to the blockchain. Signs with Core's wallet and calls `LoanNote.mintNote` on the local Hardhat chain. Also reads a note's audit hash back for COR-07. Tests swap it for a fake. |
| `src/audit.js` | COR-06. Builds the record of what was approved and its SHA-256 hash. The same hash goes in Firestore and on-chain. |
| `src/status.js` | The application lifecycle. Lists every status and which status each one may move to next. Every route that changes a status checks it here. |
| `.env.example` | The settings Core needs. Copy it to `.env` and keep `.env` out of Git. |
| `package.json` | Dependencies and scripts (`dev`, `start`, `test`). |
| `scripts/seed.js` | Creates fixed test logins for every role, plus sample properties and applications, in the emulators. Run with `npm run seed`. |
| `tests/valuation.test.js` | Tests for COR-05. Runs a fake AI server inside the test, so Python and the real model aren't needed. |
| `tests/auth.test.js` | Tests for COR-01, login tokens and roles. |
| `tests/emulatorGuard.js` | Loaded first by every test file that uses Firebase. Stops the tests if the emulator settings are missing, so they can never touch a real project. |
| `tests/mint.test.js` | Tests for COR-06 minting, the loan note route, COR-07 audit verify and KF-03 closing, with a fake ledger. |
| `tests/audit.test.js` | Unit tests for the audit hash. No emulators needed. |
| `tests/greenDiscount.test.js` | Unit tests for the Green Mortgage discount rules. No emulators needed. |
| `tests/applications.test.js` | Tests for COR-02. Seeds borrowers, brokers and an underwriter, then tests every property and application route. |
| `src/routes/users.js` | `POST /users`. Lets an underwriter create broker and underwriter accounts |
| `tests/users.test.js` | Tests for staff account creation |
| `tests/messages.test.js` | Tests for the messages routes (MOB-06, WEB-09). |
| `tests/feedback.test.js` | Tests for the feedback route (MOB-08). |
| `tests/rules.test.js` | Checks the Firestore rules block apps from reading or writing directly. |
| `tests/status.test.js` | Tests for COR-03, every allowed and blocked status change. No emulators needed. |

## Setup

1. `npm install`
2. Copy `.env.example` to `.env`
3. Start the Firebase emulators from the `firebase` folder: `firebase emulators:start`
4. `npm run dev`. Core runs on http://localhost:5000
5. For minting (COR-06), start the local blockchain and deploy the contract, then fill in the `LEDGER_` and `LOAN_NOTE_ADDRESS` settings in `.env`. The steps are in `blockchain/README.md`. Everything else works without it.

## Test logins

Start the emulators, then run `npm run seed`. Run it again after every emulator restart, and after `npm test`.

| Email | Password | Role |
|---|---|---|
| borrower1@al.test | password123 | borrower |
| borrower2@al.test | password123 | borrower |
| broker1@al.test | password123 | broker |
| broker2@al.test | password123 | broker |
| underwriter1@al.test | password123 | underwriter |

`broker1` is assigned `app_seed_1` and `app_seed_3`, and `broker2` is assigned `app_seed_2`. The underwriter sees all three.

## Routes

| Route | Who | What |
|---|---|---|
| `GET /health` | Anyone | Returns `{ "status": "ok" }` |
| `GET /me` | Any logged-in user | Returns the caller's `uid`, `role` and `email` |
| `GET /properties/:id` | Any logged-in user | Borrowers see their own, brokers see properties on their assigned applications, underwriters see all |
| `POST /applications` | Borrower | Creates an application on one of the caller's properties. A broker is assigned automatically by round robin |
| `GET /applications/:id` | Any logged-in user | Borrowers see their own, brokers see their assigned ones, underwriters see all |
| `GET /applications` | Any logged-in user | Lists applications: borrowers get their own, brokers get their assigned ones, underwriters get all. Optional `?status=` filter |
| `POST /properties` | Borrower | Creates a property owned by the caller |
| `POST /properties/:id/valuation` | Borrower | Sends the property and application to the AI Engine, saves the valuation, agent report and committee decision, and moves the application to `AI_Deliberated`. Returns 502 and leaves it `Applied` if the AI fails |
| `GET /applications/:id/valuation` | Any logged-in user | The saved AI valuation: estimate, range and model version. Owner borrower, assigned broker or any underwriter. 404 if not valued yet |
| `GET /applications/:id/agent-report` | Any logged-in user | The saved four-section agent report. Same access rules |
| `GET /applications/:id/decision` | Any logged-in user | The saved committee recommendation, summary and conditions. Same access rules |
| `POST /applications/:id/underwriter-decision` | Underwriter | Approves or declines an `AI_Deliberated` application. Saves the underwriter, notes and time. Notes required when declining. On approval, works out the final APR and the Green Mortgage discount (GRN-04) |
| `POST /applications/:id/stress-test` | Underwriter, assigned broker | Recalculates the application at a different APR through the AI Engine. Nothing is saved |
| `POST /applications/:id/mint` | Underwriter | COR-06. Mints an `Underwriter_Approved` application on the blockchain, saves the LoanNote and AuditRecord, and moves it to `Funded`. Once per application |
| `GET /applications/:id/loan-note` | Any logged-in user | The minted loan note, with the final APR. Owner borrower, assigned broker or any underwriter. 404 until minted |
| `GET /applications/:id/audit/verify` | Any logged-in user | COR-07. Rehashes the saved decision and compares it with the AuditRecord and the hash on-chain. Same access rules. 404 until minted, 502 if the ledger can't be reached |
| `POST /applications/:id/close` | Underwriter | KF-03. Closes a `Funded` loan with a reason (`repaid`, `refinanced` or `other` with notes). The loan note is closed too. 409 if it isn't `Funded` |
| `POST /users` | Underwriter | Creates a broker or underwriter account with a temporary password. Borrowers still sign up on Mobile |
| `GET /applications/:id/messages` | Any logged-in user | The message thread for an application, oldest first. Owner borrower, assigned broker or any underwriter |
| `POST /applications/:id/messages` | Borrower, assigned broker | Sends a message. Underwriters can read but not send. Also marks the application with who sent last |
| `POST /feedback` | Any logged-in user | Saves a support request or feedback. Stored only |

The full API is in `shared/contracts/api-contract.md`.

## Tests

Run with the emulators running, from `services/core`:


```
npm test
```

Test files run one at a time (`--test-concurrency=1`), because `applications.test.js` and `valuation.test.js` both create brokers and would otherwise race on the round robin counter.
Expect 210 passing tests. The contract has its own 8 tests in `blockchain` (`npm test` there).


### `auth.test.js` (COR-01, 7 tests)

| Test | Expected |
|---|---|
| No token | 401 |
| Invalid token | 401 |
| Database fails while checking the user | 500 JSON error, never an empty 200 |
| Malformed JSON body | 400 `Request body is not valid JSON` |
| `requireRole` with a role that is not allowed | 403 |
| Valid emulator token, new user | 200, user auto-created as `borrower` |
| `requireRole` with an allowed role | Request passes through |

### `applications.test.js` (COR-02 and COR-04, 70 tests)

Before it runs, this file deletes all broker and underwriter `users` docs and the round robin counter, then creates 2 borrowers, 2 brokers and 1 underwriter. Run it before seeding the team's fixed staff logins, or re-import the seed afterwards.

**Properties**

| Test | Expected |
|---|---|
| Borrower creates a property | 201, `borrowerId` is the caller |
| Bad BER rating | 400 |
| Broker tries to create a property | 403 |
| Owner reads their property | 200 |
| Another borrower reads it | 403 |
| Assigned broker reads it | 200 |
| Unassigned broker reads it | 403 |
| Underwriter reads any property | 200 |
| Property does not exist | 404 |

**AI result routes** (each test runs once for `valuation`, `agent-report` and `decision`)

| Test | Expected |
|---|---|
| Owner borrower reads the result | 200, matching `applicationId` |
| Assigned broker reads it | 200 |
| Underwriter reads it | 200 |
| Another borrower reads it | 403 |
| Unassigned broker reads it | 403 |
| Application not valued yet | 404 |
| Application does not exist | 404 |

**Applications**

| Test | Expected |
|---|---|
| Borrower creates an application | 201, status `Applied`, UTC `createdAt` |
| Missing fields | 400 |
| Property does not exist | 404 |
| Property belongs to another borrower | 403 |
| Broker tries to create an application | 403 |
| Two applications in a row | Assigned to broker 1, then broker 2 |
| Owner reads their application | 200, fields match |
| Another borrower reads it | 403 |
| Assigned broker reads it | 200 |
| Unassigned broker reads it | 403 |
| Underwriter reads any application | 200 |
| Application does not exist | 404 |
| List without a token | 401 |
| Borrower lists applications | Only their own |
| Broker lists applications | Only their assigned ones |
| Underwriter lists applications | All |
| List item fields | `status`, `requestedAmount`, UTC `createdAt` |
| Underwriter filters by status | Only matching applications |
| Invalid status filter | 400 |

### `status.test.js` (COR-03, 17 tests)

Unit tests for `src/status.js`. They don't use Firebase, so they run without the emulators.

**Allowed changes**

| From | To | Expected |
|---|---|---|
| `Applied` | `AI_Deliberated` | Allowed |
| `AI_Deliberated` | `Underwriter_Approved` | Allowed |
| `AI_Deliberated` | `Declined` | Allowed |
| `Underwriter_Approved` | `Funded` | Allowed |
| `Funded` | `Closed` | Allowed |

**Forbidden changes**

| From | To | Why it is blocked |
|---|---|---|
| `Applied` | `Funded` | Skips the AI and the

### `valuation.test.js` (COR-05 and stress test, 29 tests)

Starts a fake AI server on a random port and points `AI_URL` at it.

| Test | Expected |
|---|---|
| Missing `applicationId` | 400 |
| Broker requests a valuation | 403 |
| Another borrower's property | 403 |
| Property does not exist | 404 |
| Application does not exist | 404 |
| Application uses a different property | 409 |
| AI returns an error | 502, status stays `Applied` |
| AI returns a broken response | 502, status stays `Applied` |
| AI not running | 502, status stays `Applied` |
| AI response with a negative valuation | 502, status stays `Applied` |
| AI response with an empty price range | 502, status stays `Applied` |
| AI response with a price range in the wrong order | 502, status stays `Applied` |
| AI response with an agent section that is a list | 502, status stays `Applied` |
| AI response with the wrong schema version | 502, status stays `Applied` |
| AI response with conditions that are not a list | 502, status stays `Applied` |
| Successful valuation | 200, `AI_Deliberated`, one valuation, agent report and decision saved, `aiRun` records the AI mode and request id |
| Data sent to the AI | No uid, `borrowerId` or email |
| Valuing the same application again | 409 |

**Underwriter decision**

| Test | Expected |
|---|---|
| Broker makes a decision | 403 |
| Borrower makes a decision | 403 |
| Invalid decision value | 400 |
| Decline without notes | 400 |
| Application still `Applied` | 409 |
| Application does not exist | 404 |
| Underwriter approves | 200, `Underwriter_Approved`, underwriter id, notes and BER confirmation saved |
| Deciding twice | 409 |
| Underwriter declines with notes | 200, `Declined` |

**Number checks**

| Test | Expected |
|---|---|
| Property with `sizeSqm: 1e400` (Infinity) | 400 |
| Application with `requestedAmount: 1e400` (Infinity) | 400 |

**BER certificate reference**

| Test | Expected |
|---|---|
| Property with a certificate reference | 201, saved and returned |
| Property without one | 201, stored as `null` |
| Invalid reference | 400 |

**Green Mortgage discount at approval (GRN-04)**

| Test | Expected |
|---|---|
| Eligible, certificate, proof confirmed | `finalApr` 3.75, 25 basis points, reason `applied` |
| Proof not confirmed | `finalApr` 4.00, reason `not_confirmed` |
| No certificate | `finalApr` 4.00, reason `no_certificate` |
| BER outside the cut-off | `finalApr` 4.00, reason `ber_not_eligible` |
| Declined | No APR saved |
| Approved again with the proof unticked (GRN-06) | 409, the first APR and discount are kept |

### `users.test.js` (staff accounts, 11 tests)

| Test | Expected |
|---|---|
| No token | 401 |
| Underwriter creates a broker | 201, role saved, `createdBy` set, no password returned |
| New broker logs in | `GET /me` shows role `broker` |
| Underwriter creates an underwriter | 201 |
| Broker adds staff | 403 |
| Borrower adds staff | 403 |
| Role `borrower` | 400 |
| Invalid email | 400 |
| Password under 6 characters | 400 |
| Missing name | 400 |
| Email already in use | 409 |

### `greenDiscount.test.js` (GRN-04, 9 tests)

Unit tests for `src/greenDiscount.js`. They don't use Firebase.

| Test | Expected |
|---|---|
| Eligible, certificate, confirmed | Base 4.00, 25 basis points, final 3.75, `applied` |
| AI says not eligible | Final 4.00, `ber_not_eligible` |
| Grade outside A1 to B3, even if the AI says eligible | No discount, `ber_not_eligible` |
| No certificate | Final 4.00, `no_certificate` |
| Underwriter didn't confirm the proof | Final 4.00, `not_confirmed` |
| No AI report | Base 4.00, no discount |
| AI base APR of 4.5 | Final 4.25 |
| Invalid AI base APR | Falls back to 4.00 |
| AI proposes a different discount | Core still uses 25 basis points |

### Stress test (in `valuation.test.js`, 11 tests)

Uses the same fake AI server, with a fake `/stress-test` endpoint.

| Test | Expected |
|---|---|
| Borrower runs it | 403 |
| Broker not assigned to the application | 403 |
| Missing `scenarioApr` | 400 |
| Negative or above 25 | 400 |
| Application does not exist | 404 |
| Underwriter runs it | 200, `simulationOnly`, status and saved valuations unchanged |
| Data sent to the AI | `scenarioApr` included, no uid or `borrowerId` |
| Assigned broker runs it | 200 |
| AI returns an error | 502 |
| AI returns a broken response | 502 |
| AI not running | 502 |

### `mint.test.js` (COR-06, COR-07, GRN-06 and KF-03, 34 tests)

Replaces `ledger.mintLoanNote` and `ledger.readAuditHash` with fakes, so Hardhat doesn't need to be running.

| Test | Expected |
|---|---|
| Broker mints | 403 |
| Borrower mints | 403 |
| Application does not exist | 404 |
| Application not `Underwriter_Approved` | 409 |
| Approved but no final APR | 409 |
| Ledger down | 502, nothing saved, status stays `Underwriter_Approved` |
| Ledger says the note already exists | 409, status unchanged |
| Ledger not configured in `.env` | 502, status unchanged |
| Underwriter mints | 201, `Funded`, ledger called with principal in cents, 375 basis points, the term and the audit hash |
| Saved records | LoanNote with the APR and token id, AuditRecord with the same hash |
| Minting again | 409, ledger not called |
| Owner borrower reads the loan note | 200 |
| Underwriter reads it | 200 |
| Another borrower reads it | 403 |
| Not minted yet | 404 |
| No green discount (GRN-06) | Mints at 400 basis points, loan note has no discount |
| Untouched loan, verify (COR-07) | `match: true`, no changed fields |
| Owner borrower verifies | 200, `match: true` |
| APR changed in Firestore after minting | `match: false`, `recordMatch: false`, `chainMatch: true`, `changedFields: ["finalApr"]` |
| Saved audit hash changed | `recordMatch` and `chainMatch` both false |
| Note missing on-chain | `match: false`, `chainHash: null` |
| Ledger down while verifying | 502 |
| Verify before minting | 404 |
| Underwriter closes a funded loan (KF-03) | 200, application and loan note `Closed`, reason and closer saved |
| Verify after closing | Still `match: true` |
| Close with reason `other` and notes | 200, notes trimmed |
| Close twice | 409 |
| Close before funding | 409, status unchanged |
| Reason `other` without notes | 400 |
| Unknown reason | 400 |
| Broker closes | 403 |
| Borrower closes their own loan | 403 |
| Application doesn't exist | 404 |
| Another borrower verifies | 403 |

### `messages.test.js` (MOB-06 and WEB-09, 17 tests)

Creates two borrowers, two brokers and an underwriter, and an application owned by the first borrower and assigned to the first broker.

| Test | Expected |
|---|---|
| Borrower sends on their own application | 201, text trimmed, saved, application marked `lastMessageRole: borrower` |
| Assigned broker replies | 201, application marked `lastMessageRole: broker` |
| Underwriter sends | 403 |
| Another borrower sends | 403 |
| A broker who isn't assigned sends | 403 |
| Empty text | 400 |
| Missing text | 400 |
| Text over 1000 characters | 400 |
| Application doesn't exist (send) | 404 |
| No token | 401 |
| Borrower reads the thread | 200, both messages, oldest first |
| Assigned broker reads | 200 |
| Underwriter reads | 200 |
| Another borrower reads | 403 |
| A broker who isn't assigned reads | 403 |
| Application doesn't exist (read) | 404 |
| Assigned broker lists applications | 200, the item has `lastMessageRole` and `lastMessageAt`, used by the pipeline marker |

### `feedback.test.js` (MOB-08, 6 tests)

| Test | Expected |
|---|---|
| Borrower sends a support request | 201, saved with user, role, category and trimmed message |
| Broker sends feedback | 201 |
| Unknown category | 400 |
| Empty message | 400 |
| Message over 1000 characters | 400 |
| No token | 401 |

### `rules.test.js` (security, 4 tests)

Calls the Firestore emulator's REST API directly, the way an app would, without the Admin SDK. Needs the emulators started from `firebase/` so `firestore.rules` is loaded.

| Test | Expected |
|---|---|
| No login reads | 403 |
| Logged-in user lists applications | 403 |
| Logged-in user reads their own user record | 403 |
| Logged-in user writes an application | 403 |

### `audit.test.js` (COR-06, 6 tests)

| Test | Expected |
|---|---|
| Canonical JSON | Keys sorted at every level |
| Same data, different key order | Same hash |
| Hash format | 64 hex characters |
| Final APR changed | Different hash |
| AI valuation changed | Different hash |
| Audit payload | Includes the decision, APR and AI results |

## Live deployment

Core runs on Render at https://agentic-lender.onrender.com, from `main`. Render's free tier sleeps when idle, so the first request after a quiet spell takes about 50 seconds. Check `/health` first.

Its settings live in Render's environment variables, never in this repository:

| Variable | Live value |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | The Firebase service account JSON, on one line |
| `CORS_ORIGIN` | The web portal's address, comma-separated with any others, no trailing slash |
| `AI_URL`, `AI_SERVICE_TOKEN` | The hosted AI Engine, see below |
| `LEDGER_RPC_URL` | A Sepolia RPC URL, such as `https://ethereum-sepolia-rpc.publicnode.com` |
| `LEDGER_CHAIN_ID` | `11155111` (Sepolia) |
| `LOAN_NOTE_ADDRESS` | The LoanNote contract on Sepolia, see `blockchain/README.md` |
| `LEDGER_PRIVATE_KEY` | The key of the wallet that deployed the contract |
| `LEDGER_TIMEOUT_MS` | Optional. How long a mint may take, 60000 by default |

The emulator variables (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`) are left out on Render, so Core uses the real Firebase project.

## Hosted AI Engine

For the deployed demo, set `AI_URL` to the AI service's HTTPS base URL and
`AI_SERVICE_TOKEN` to the exact secret configured on the AI host. Both valuation
and stress-test requests attach the server-side token. Local setups leave the
token empty. See [AI deployment and smoke checks](../ai/README.md#hosted-demo-on-render-or-hugging-face-spaces).
