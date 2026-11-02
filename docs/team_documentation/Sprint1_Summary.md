# AL (Agentic Lender) - Sprint 1 Summary

**Sprint:** 1 of 3, Mon 5 Oct to Sun 25 Oct 2026
**Team:** Jakub Orlowski (Core and Ledger, group leader), Adam O'Neill (AI Engine), Victor Obiejesi (Web), Luka Puskaric (Mobile)

## Sprint goal

A borrower can sign up, add a property and apply in the mobile app. Core checks who is calling and what their role allows, stores the property and application, sends them to the AI Engine and saves the valuation, agent report and recommendation. Brokers and underwriters can log in to the web portal and only see the applications their role allows.

## What was built

### Core (Jakub)

Core is the backend that Mobile and Web talk to. It checks every request, stores the data and calls the AI Engine.

- **Login and roles (COR-01).** Every protected request needs a Firebase login token. Core reads the user's role from the database. New users become borrowers automatically. Staff accounts (broker and underwriter) are created by the seed script.
- **Properties and applications (COR-02).** Borrowers can create properties and apply for a loan on their own property. Each new application is given a broker automatically, taking turns between the brokers (round robin).
- **Role-filtered lists (COR-04).** Borrowers see only their own applications, brokers only the ones assigned to them, and underwriters see everything. Lists can be filtered by status.
- **Status rules (COR-03).** The application lifecycle is defined in one place. Statuses can only move forward one step at a time: Applied, AI_Deliberated, Underwriter_Approved, Funded, Closed. An application can be Declined only after the AI has run.
- **AI valuation (COR-05).** Core sends the property and loan figures to the AI Engine, then saves the valuation, agent report and committee decision and moves the application to AI_Deliberated. If the AI fails, nothing is saved and the application stays Applied. No personal details are sent to the AI.
- **Security.** The database blocks all direct access from apps. Everything goes through Core.
- **Test logins.** A seed script creates fixed accounts for every role plus sample data.

### AI Engine (Adam)

- **Data record (AI-01).** The Irish property dataset, its licence, columns and cleaning steps are documented. Raw data stays out of Git.
- **Working service (AI-02).** `POST /valuate` returns a valuation, one report with all four agent sections and a committee recommendation.
- **Valuation model (AI-03, AI-05).** A trained model estimates the property value with a price range and compares it to the asking price and loan-to-value.
- **Affordability check (AI-04).** Uses income, debt, deposit, loan amount and term, and shows risk flags.
- **Recommendation (AI-07, AI-08).** The committee returns approve, approve with conditions or decline, with a short summary. Every recommendation is marked as needing human review.
- **Green Mortgage rule (GRN-01).** A provisional rule is recorded: a 0.25 percentage point APR discount, BER proof checked by Core and the underwriter, and the discount never applied automatically. For now every BER grade qualifies, until the team agrees the cut-off.
- The AI now accepts the same property values as Core, so the two no longer reject different inputs.

### Web (Victor)

- **Login and dashboards (WEB-01).** Staff log in with Firebase and see the pages for their role.
- **Pipeline (WEB-02, WEB-03).** Shows the applications Core returns for the logged-in role. Core does the filtering, so brokers only ever receive their own cases.
- **Loan dossier (WEB-04).** Opens an application from Core and shows it with its property details.
- A landing page was also added. The sign-up page is a form only. Staff accounts come from the seed for now.

### Mobile (Luka)

- **Login (MOB-01).** Borrowers sign up and log in with Firebase, and the app registers them with Core.
- **Application form (MOB-02).** The form collects the loan and affordability details and sends them to Core.
- **Property form (MOB-03).** The form collects the property details and BER, creates the property in Core, and requests a valuation.
- The app is connected to Core over the network, with the emulator address and permissions set up.

## Story status

| Story | Owner | Status |
|---|---|---|
| COR-01 Login and roles | Jakub | Done |
| COR-02 Properties and applications | Jakub | Done |
| COR-03 Status rules | Jakub | Done |
| COR-04 Role-filtered lists | Jakub | Done |
| COR-05 AI valuation | Jakub | Done |
| AI-01 Data record | Adam | Done |
| AI-02 Working AI service | Adam | Done |
| AI-03 Valuation model | Adam | Done |
| AI-04 Affordability check | Adam | Done |
| AI-05 Asking price, model value and LTV | Adam | Done |
| AI-07 Recommendation | Adam | Done |
| AI-08 Four-section report | Adam | Done |
| GRN-01 Green Mortgage BER rule | Adam | Partly done. Rule recorded, BER cut-off still to be agreed |
| WEB-01 Login and dashboards | Victor | Done |
| WEB-02 Application list | Victor | Done |
| WEB-03 Role-based views | Victor | Done. Sign-off follows in Sprint 2 |
| WEB-04 Loan dossier | Victor | Done. Valuation display follows in Sprint 2 |
| MOB-01 Login | Luka | Done |
| MOB-02 Application form | Luka | Partly done. See known issues |
| MOB-03 Property and valuation | Luka | Partly done. See known issues |

## Known issues carried into Sprint 2

- **Mobile uses placeholder ids.** The application form always sends `propertyId: "prop_123"`, and the property screen always asks for a valuation on `applicationId: "app_456"`. Neither exists for a real user, so Core answers 404 and the full borrower flow doesn't complete yet. The fix is to pass the real `propertyId` from the property screen into the application form, then the real `applicationId` into the valuation call, in that order: property, then application, then valuation.
- **Green Mortgage cut-off.** The provisional rule lets every BER grade qualify, including G. The team needs to agree which grades qualify before GRN-03 and GRN-04.
- **Staff sign-up.** Staff accounts only come from the seed. A proper way for an underwriter to add staff is planned for Sprint 2.
- **AI results on screen.** The results are saved, but Web and Mobile don't show them yet (WEB-05 and MOB-04).
- **Model accuracy.** The valuation model's average error is about €124k, so its price range is wide. It's good enough for the prototype but worth improving.
- **READMEs.** The Web README is still the default Vite template, and the Mobile README is a placeholder. Both need a short description of their files.
- **Web dependencies are in Git.** `apps/web/node_modules` (about 1,700 files) was committed early in the sprint. It should be removed with `git rm -r --cached apps/web/node_modules`.
- **Dependency warnings.** `npm install` in Core reports 3 warnings in third-party packages. These need looking at before any real deployment.

---

## How to run everything together

### What you need

- Node.js
- Java 21 or newer (needed by the Firebase emulators)
- Firebase CLI: `npm install -g firebase-tools`
- Python 3 (for the AI Engine)
- Android Studio (for Mobile)

### Ports

| Part | Address |
|---|---|
| Firebase Emulator UI | http://127.0.0.1:4000 |
| Firebase Auth emulator | 127.0.0.1:9099 |
| Firestore emulator | 127.0.0.1:8080 |
| Core | http://localhost:5000 |
| AI Engine | http://127.0.0.1:5001 |
| Web | http://localhost:5173 |

The Android emulator reaches your PC at `10.0.2.2` instead of `localhost`.

### Start-up order

Each step runs in its own terminal window. Keep each one open.

**1. Firebase emulators**

From the `firebase` folder:

```
firebase emulators:start
```

Wait until it says all emulators are ready.

**2. Core**

From `services/core`. The first time only:

```
npm install
copy .env.example .env
```

Then:

```
npm run dev
```

**3. Test logins**

In another window, from `services/core`:

```
npm run seed
```

Run this again every time the emulators are restarted, because the emulators lose their data when they stop.

**4. AI Engine**

From `services/ai`. The first time only:

```
pip install -r requirements.txt
```

Then, in PowerShell:

```
$env:AI_MODE = "fixture"
python app.py
```

Fixture mode returns a fixed example result and doesn't need the trained model. To use the real model, train it first (see `services/ai/README.md`, which needs the Kaggle dataset), then start it without setting `AI_MODE`.

**5. Web**

From `apps/web`. The first time only:

```
npm install
```

Then:

```
npm run dev
```

Open http://localhost:5173. No settings file is needed. Web connects to the Auth emulator and to Core on `localhost:5000` by default.

**6. Mobile**

Open `apps/mobile` in Android Studio, let Gradle sync, and run the app on an Android emulator on the same PC.

### Test logins

| Email | Password | Role |
|---|---|---|
| borrower1@al.test | password123 | Borrower (Mobile) |
| borrower2@al.test | password123 | Borrower (Mobile) |
| broker1@al.test | password123 | Broker (Web) |
| broker2@al.test | password123 | Broker (Web) |
| underwriter1@al.test | password123 | Underwriter (Web) |

`broker1` is assigned two sample applications (`app_seed_1` and `app_seed_3`) and `broker2` one (`app_seed_2`). The underwriter sees all three.

### A run-through

1. Log in on Web as `broker1`. The pipeline shows `app_seed_1` and `app_seed_3` only.
2. Log in as `broker2`. The pipeline shows `app_seed_2` only.
3. Log in as `underwriter1`. The pipeline shows all three. Open one to see its dossier and property.
4. Log in on Mobile as `borrower1`, or sign up a new borrower. Fill in the property form. The property is created in Core.

You can also browse all stored data in the Emulator UI at http://127.0.0.1:4000, under Firestore.

---

## Running the tests

### Core

The Firebase emulators must be running. From `services/core`:

```
npm test
```

Expect 62 passing tests:

| File | Story | Tests |
|---|---|---|
| `auth.test.js` | COR-01 | 5 |
| `applications.test.js` | COR-02, COR-04 | 28 |
| `status.test.js` | COR-03 | 17 |
| `valuation.test.js` | COR-05 | 12 |

The valuation tests use a fake AI inside the test, so the AI Engine doesn't need to be running.

The tests remove the staff accounts from the database, so run `npm run seed` again afterwards.

The full list of Core test cases is in `services/core/README.md`.

### AI Engine

From `services/ai`:

```
python -m pytest
```

Expect 44 passing tests, covering data cleaning, model loading, repayments, reports, the Green Mortgage rule, invalid inputs and failures.

### Web and Mobile

Tested by hand in Sprint 1, using the run-through above.
