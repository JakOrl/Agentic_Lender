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
| `tests/` | Automated tests, run with `npm test`. `auth.test.js` covers COR-01. |
| `.env.example` | The settings Core needs. Copy it to `.env` and keep `.env` out of Git. |
| `package.json` | Dependencies and scripts (`dev`, `start`, `test`). |

## Setup

1. `npm install`
2. Copy `.env.example` to `.env`
3. Start the Firebase emulators from the `firebase` folder: `firebase emulators:start`
4. `npm run dev`. Core runs on http://localhost:5000

## Routes so far

| Route | Who | What |
|---|---|---|
| `GET /health` | Anyone | Returns `{ "status": "ok" }` |
| `GET /me` | Any logged-in user | Returns the caller's `uid`, `role` and `email` |

The full planned API is in `shared/contracts/api-contract.md`.

## Tests

With the emulators running:

```
npm test
```

Expect 5 passing tests.