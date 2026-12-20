# How to Run

## Live

The portal is deployed on Vercel at https://agentic-lender-jval.vercel.app and rebuilds from `main` on every merge. Vercel builds this folder (`apps/web`), and `vercel.json` sends every page to `index.html` so refreshing a page doesn't give a 404.

Its settings are Vercel environment variables, set as Config, not Secret, because Vite builds them into the page:

| Variable | Value |
|---|---|
| `VITE_API_URL` | `https://agentic-lender.onrender.com`, no trailing slash |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | From the Firebase console, Project settings, the web app's config |

After changing a variable, redeploy, because the values are fixed when the page is built.

## Local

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
## apps\web\public Files
A collection of fonts, images and videos that are displayed in the web application.

## Main application files

| Path | What it does |
|---|---|
| `apps\web\src\main.jsx` | The first file the browser runs. Loads the global styles and mounts the App component into the #root element of index.html. |
| `apps/web/src/App.jsx` | Root of the React app. Sets up routing, sidebar and light/dark toggle. Declares all page routes and applies access guards for signed-in users, underwriters and brokers. Unknown paths redirect to the landing page. |
| `apps/web/src/index.css` | Global stylesheet. Imports Tailwind CSS and defines the colour palette, fonts, type scale, custom utilities and page/component styles. |

## Components

| Path | What it does |
|---|---|
| `apps/web/src/components/agentCarousel.jsx` | Landing page carousel introducing the four AI agents: Affordability, Valuation, Market & Macro Researcher and Underwriting Strategist. Includes animated portraits, descriptions and navigation buttons. |
| `apps/web/src/components/agentPanel.jsx` | Shared Audit Console components displaying AI agent outputs, animated portraits, reasoning and raw saved output. |
| `apps/web/src/components/canvasFrame.jsx` | Handles frame-by-frame animations by loading numbered `.webp` images onto an HTML canvas. Used for AI agent portraits. Animations loop and can reverse on hover. |
| `apps/web/src/components/countyMap.jsx` | Displays an embedded Google Map of an Irish county to show a property's location. |
| `apps/web/src/components/footer.jsx` | Landing page footer displaying the project name, team credits, LinkedIn links and GitHub link. |
| `apps/web/src/components/lifecycle.jsx` | Displays the loan application lifecycle: Applied, AI Deliberated, Underwriter Approved, Funded and Closed. Highlights the current stage and supports declined applications. |
| `apps/web/src/components/lightDarkToggle.jsx` | Allows users to switch between light and dark themes. Saves the preference in the browser and hides the control when printing. |
| `apps/web/src/components/notes.jsx` | Displays short text notes as a bulleted list, such as AI agent concerns and risk flags. |
| `apps/web/src/components/priceRange.jsx` | Displays a valuation range bar comparing the asking price with the model's estimated property value and low-to-high range. |
| `apps/web/src/components/sidebar.jsx` | Main navigation panel displaying the logo, signed-in user's name and role-dependent navigation links. Remembers the last opened application. |
| `apps/web/src/components/table.jsx` | Provides reusable Card and Row components for two-column tables used on the Loan Dossier and Audit Console pages. |

## Pages

| Path | What it does |
|---|---|
| `apps/web/src/pages/AuditConsole.jsx` | Read-only page allowing underwriters to inspect how an application was assessed. Displays the decision trail, AI agent reasoning, committee consensus, evidence, generation history and limitations. |
| `apps/web/src/pages/DecisionAction.jsx` | Allows underwriters to approve or decline applications. Displays the AI committee recommendation, decision form and Green Mortgage eligibility confirmation. Shows the final APR and discount after submission. |
| `apps/web/src/pages/ExportSummary.jsx` | Generates a print-ready case summary containing application, property, valuation, AI report, decisions, APR breakdown, loan note and blockchain audit check. Automatically opens the browser print dialog. |
| `apps/web/src/pages/LandingPage.jsx` | Public homepage displaying the hero section, navigation, About and Features sections, AI agent carousel and footer. |
| `apps/web/src/pages/LoanDossier.jsx` | Full overview of a mortgage application. Displays application details, property, valuation, affordability, DTI, decision, APR breakdown and loan note. Supports minting and verifying loan notes and links to the Audit Console and Stress Test. |
| `apps/web/src/pages/Login.jsx` | Staff login page using Firebase Authentication. Supports password reset and navigation back to the homepage. |
| `apps/web/src/pages/MessageBorrower.jsx` | Broker messaging page for communicating with a borrower about a specific application. Loads message history, refreshes periodically and allows brokers to send messages. |
| `apps/web/src/pages/Pipeline.jsx` | Displays the origination pipeline containing applications, requested amounts, statuses, model-based LTV and creation dates. Brokers also see borrower messages, with applications awaiting replies prioritised. |
| `apps/web/src/pages/Signup.jsx` | Add Staff Member page, accessible only to underwriters. Creates new broker or underwriter accounts through Core's `/users` endpoint and validates passwords. |
| `apps/web/src/pages/StressTest.jsx` | Allows staff to simulate interest-rate increases and compare affordability and recommendations. Supports individual application testing and portfolio-wide stress testing. Results are not saved. |

## Services

| Path | What it does |
|---|---|
| `apps/web/src/services/api.jsx` | Front-end API client and only connection to Core's REST API. Waits for Firebase authentication, attaches the user's ID token as a Bearer header and handles failed responses. |
| `apps/web/src/services/firebase.jsx` | Configures Firebase Authentication and Firestore. Uses local Firebase emulators during development. |

## Utilities

| Path | What it does |
|---|---|
| `apps/web/src/utils/auditLogic.jsx` | Contains pure functions that transform saved AI reports and decisions into objects for the Audit Console. Handles optional report fields and missing information with placeholders. |
| `apps/web/src/utils/dossierLogic.jsx` | Contains pure functions that transform valuation, affordability and APR data into display-ready objects for the Loan Dossier. Handles missing data using the 'Not valued yet' placeholder. |
| `apps/web/src/utils/format.jsx` | Provides formatting helpers that convert raw Core data into readable screen values. Uses 'Not valued yet' when information is missing. |
| `apps/web/src/utils/handleLoadError.jsx` | Shared error-handling utility for application loading. Redirects signed-out users to login and displays readable error messages for other failures. |
| `apps/web/src/utils/requireBroker.jsx` | Route guard restricting access to broker-only pages. Redirects signed-out users to login and users with other roles to the pipeline. |
| `apps/web/src/utils/requireUnderwriter.jsx` | Route guard restricting access to underwriter-only pages. Redirects signed-out users to login and users with other roles to the pipeline. |
| `apps/web/src/utils/ScrollToTop.jsx` | Automatically scrolls the page to the top whenever the URL path changes. |
| `apps/web/src/utils/stressLogic.jsx` | Contains constants and pure functions for the Stress Test feature (UTL-04). Handles interest-rate shock settings, scenario comparisons and portfolio totals. |
| `apps/web/src/utils/useRole.jsx` | React hook that determines whether the signed-in user is a broker or underwriter. Follows Firebase authentication state and retrieves the user's role from Core's `/me` endpoint. |