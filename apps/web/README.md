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
# apps\web\public Files
A collection of fonts, images and videos that are displayed in the web application.

# apps\web\src Files

## apps\web\src (root)

### apps\web\src\main.jsx

Main (entry point)
The first file the browser runs. Loads the global styles and mounts the App component into the #root element of index.html.

### apps\web\src\App.jsx

App (COR-web root)
The root of the React app. Sets up the router, the sidebar and the light/dark toggle, and declares every page route.
Routes are wrapped in guards so that only signed-in users, underwriters or brokers can reach the pages meant for them. 
Unknown paths go to the landing page.

### apps\web\src\index.css

Global styles 
The app's single stylesheet. 
It imports Tailwind CSS, defines the colour palette, font and type scale, then holds the custom utilities, the page level overrides and one class for every component and page, grouped by area.

## apps\web\src\components

### apps\web\src\components\agentCarousel.jsx

AgentCarousel (landing page component)
The sliding carousel on the landing page that introduces the four AI agents: Affordability, Valuation, Market & Macro Researcher and Underwriting Strategist. Each card pairs an animated portrait (drawn by CanvasFrame) with the agent's name and a plain-English description. Previous and next buttons slide between the cards, wrapping round at either end.

### apps\web\src\components\agentPanel.jsx

AgentPanel (audit console building blocks)
Small shared pieces used by the Audit Console to display what each AI agent produced: an animated agent portrait next to a table card, rows that list the agent's reasoning, and a row that dumps its raw saved output. The portraits are looked up by agent number (1 to 4) and drawn by CanvasFrame.

### apps\web\src\components\canvasFrame.jsx

CanvasFrame (frame-by-frame animation)
Plays an animation by loading a numbered folder of .webp frames and drawing them one after another onto an HTML canvas, looping forever. Used for the AI agent portraits on the landing page and the Audit Console. The animation starts only once every frame has loaded, and it plays backwards while the mouse hovers over it (unless reverseOnHover is turned off).

### apps\web\src\components\countyMap.jsx

CountyMap (embedded Google map)
Shows an embedded Google Map of an Irish county, used to show where a property is located. Shows nothing if no county is given.

### apps\web\src\components\footer.jsx

Footer (page footer)
The footer shown at the bottom of the landing page. Shows the project name, credits for each part of the team (Mobile, Web, Core and AI Engine) with links to their LinkedIn profiles, and a link to the project's GitHub page.

### apps\web\src\components\lifecycle.jsx

Lifecycle (application progress tracker)
Shows how far a loan application has got through its lifecycle as a row of steps: Applied, AI Deliberated, Underwriter Approved, Funded and Closed. The current step is highlighted. A declined application shows a shorter path that ends at Declined.

### apps\web\src\components\lightDarkToggle.jsx

LightDarkToggle (theme switch)
The sun and moon switch that lets the user choose between the light and dark theme. The choice is remembered in the browser and applied by adding or removing a "light" class on the page, which the stylesheet reacts to. It is hidden when printing.

### apps\web\src\components\notes.jsx

Notes (bulleted list)
A tiny component that shows a list of short text notes as bullet points. Used for things like an agent's concerns and risk flags.

### apps\web\src\components\priceRange.jsx

PriceRange (valuation range bar)
A small bar chart that shows where the asking price sits compared with the valuation model's estimate and its low to high range. The shaded band is the model's range, the solid line is its estimate and the dashed line is the asking price. It also carries a plain-text description for screen readers.

### apps\web\src\components\sidebar.jsx

Sidebar (main navigation)
The navigation panel down the left side of the app. Shows the logo, the signed-in person's name and links to each page. Which links appear depends on the person's role (broker or underwriter), fetched from the backend. It remembers the last application opened so the links for that application stay available as the user moves between pages. It is hidden on the login, signup, landing and export pages, and when printing.

### apps\web\src\components\table.jsx

Table (card and row)
Two small building blocks for the two-column tables used on the dossier and audit pages: a Card that wraps a table with a heading, and a Row that shows a label beside its value.

## apps\web\src\pages

### apps\web\src\pages\AuditConsole.jsx

Audit Console (page)
The read-only page where an underwriter inspects exactly how an application was assessed. It loads the application, valuation, AI committee report, committee decision and loan note, then shows the decision trail, how the AI run was produced, the committee consensus, each agent's reasoning, and the extended record (evidence, generation trail and limitations). From here the user can go back to the Loan Dossier or, if they are an underwriter and the application is awaiting sign-off, on to the Decision Action page.

### apps\web\src\pages\DecisionAction.jsx

Decision Action (page)
The page where an underwriter signs off an application. It shows the AI committee's advisory recommendation and a form to approve or decline with notes, plus a green proof confirmation when the property may qualify for the Green Mortgage discount. Submitting sends the decision to the server, which returns the final APR and discount, shown in place of the form. Once approved, a button leads back to the dossier to mint the loan note.

### apps\web\src\pages\ExportSummary.jsx

Export Summary (page)
A print-ready case summary for one application. It loads the application, property, valuation, AI report, decision, loan note and, once the note is minted, the audit check against the blockchain. It lays them out as plain sections (application, property, valuation, AI report, decisions, APR breakdown, loan note, audit check) and opens the browser print dialog automatically so the user can print or save a PDF.

### apps\web\src\pages\LandingPage.jsx

LandingPage (page)
The public homepage. Shows the hero tagline, the top navigation with a login button, the About and Features sections, the agent carousel and the footer. If someone is signed in, their name is shown in the top bar.

### apps\web\src\pages\LoanDossier.jsx

Loan Dossier (page)
The full read-out for one mortgage application, opened from the Pipeline. It loads the application, its property, the AI valuation, the agent report, the committee decision and the loan note, then lays them out as cards: overview, valuation, loan breakdown, affordability and DTI, decision, APR breakdown and the minted loan note. It also lets an underwriter mint the loan note once approved, lets anyone verify the note against the ledger, and links to the Audit Console and Stress Test pages.

### apps\web\src\pages\Login.jsx

Login (page)
The sign-in page. Staff log in with email and password through Firebase Authentication and are sent to the pipeline on success. Also offers a password reset email and a link back to the homepage.

### apps\web\src\pages\MessageBorrower.jsx

MessageBorrower (page)
A chat page for a broker to message the borrower on one application. Loads the application and its message history from Core, refreshes the messages every few seconds, and lets the broker send new messages.

### apps\web\src\pages\Pipeline.jsx

Pipeline (page)
The origination pipeline: a table of every application the signed-in user can see, with its requested amount, status, model-based LTV and creation date. Clicking a row opens that application's Loan Dossier. Brokers also get a messages column, with applications where the borrower is waiting for a reply sorted to the top, and the list refreshes every few seconds so new messages show up. A button links to the portfolio Stress Test.

### apps\web\src\pages\Signup.jsx

Signup (page)
The Add Staff Member page, reachable only by underwriters. Creates a new broker or underwriter account by posting to Core's /users endpoint. Checks the password length and that both passwords match before sending.

### apps\web\src\pages\StressTest.jsx

Stress Test (page)
Lets staff simulate an interest-rate shock. A slider picks how many basis points to add to the baseline APR, and the backend re-runs the affordability and recommendation for each application at that rate. Opened for a single application (/stress-test/:applicationId) it shows a baseline versus scenario comparison; opened without an id it runs every active application and shows portfolio totals plus a row per application. Nothing is saved and borrowers cannot use it.

## apps\web\src\services

### apps\web\src\services\api.jsx

API client
The front end's only door to Core's REST API. Every request waits for Firebase to finish restoring the signed-in user, attaches their ID token as a Bearer header, and turns failed responses into Errors that carry the HTTP status. Pages use these helpers instead of calling fetch themselves.

### apps\web\src\services\firebase.jsx

Firebase setup
Creates the single Firebase app for the front end and exports its Auth and Firestore handles. The config is a demo one because the project runs against the local Firebase emulators; in dev mode both services are pointed at them.

## apps\web\src\utils

### apps\web\src\utils\auditLogic.jsx

Audit logic
Pure functions that reshape the saved AI reports and decisions into plain objects for the Audit Console page. Nothing here touches the network or React. Because the shape of some report sections is not fully fixed, most functions read fields defensively and fall back to placeholders. The first half covers the optional credit memo and generation details; the second half covers the fields the schema guarantees.

### apps\web\src\utils\dossierLogic.jsx

Dossier logic
Pure functions that turn the raw valuation, affordability and APR data of a loan into ready-to-display objects for the Loan Dossier page. Every function copes with missing parts, showing the 'Not valued yet' placeholder rather than failing.

### apps\web\src\utils\format.jsx

Display formatters
Small helpers that turn raw values from Core into text for the screen. Each one returns the 'Not valued yet' placeholder instead of crashing or printing nonsense when a value is missing, so pages can show any value safely.

### apps\web\src\utils\handleLoadError.jsx

Load error handler
One shared way for pages to react when loading an application fails. It sends signed-out users to the login page and otherwise puts a readable message into the page's error state.

### apps\web\src\utils\requireBroker.jsx

RequireBroker (route guard)
Wraps a page that only a broker may see. It asks Core who the current user is and only then shows the page. Signed-out users go to the login page and signed-in users with a different role go to the pipeline.

### apps\web\src\utils\requireUnderwriter.jsx

RequireUnderwriter (route guard)
Wraps a page that only a underwriter may see. It asks Core who the current user is and only then shows the page. Signed-out users go to the login page and signed-in users with a different role go to the pipeline.

### apps\web\src\utils\ScrollToTop.jsx

ScrollToTop (route helper)
A component with no visual output. Placed inside the router, it scrolls the window back to the top each time the URL path changes, so a new page never opens part-way down.

### apps\web\src\utils\stressLogic.jsx

Stress logic (UTL-04)
Constants and pure functions for the Stress Test page. They hold the interest-rate shock settings, format the changes between baseline and shocked scenarios, and turn a stress-test result from Core into a comparison. They also total results across the whole portfolio.

### apps\web\src\utils\useRole.jsx

useRole (hook)
A React hook that tells a component which role the signed-in user has (broker or underwriter) and whether that is still being looked up. It follows Firebase's login state and fetches the role from Core's /me endpoint. Used where the interface differs by role, such as the sidebar.