# AL Shared Contracts, Explained

**Who this is for:** Luka, Victor, Adam (and future me, revisiting this in Sprint 2).
**Purpose:** A plain-language walkthrough of what's in `shared/contracts/` and
`services/core`, what it's for, and how your subsystem should use it. Think of
this as the "comments" for stuff that otherwise doesn't explain itself.

---

## Why any of this exists

We're 4 people building 4 separate pieces (mobile app, web app, AI service,
backend/ledger), and we all need to agree on the same shape of data and the same
way of talking to each other. Otherwise Luka's app might call a field
`incomeAmount` while Adam's service expects `grossAnnualIncome`, and nothing
connects. These files are the single source of truth everyone builds against, so
that kind of mismatch doesn't happen.

There are three things covered below, each answering a different question:

| Thing | Question it answers |
|---|---|
| `firestore-schema.md` | What does our data actually look like? |
| `api-contract.md` | How do we send/request that data over the network? |
| The Core service | Where does that API actually live and run? |

---

## 1. `firestore-schema.md`: what our data looks like

This is the database blueprint. Firestore (our database) stores everything as
documents inside collections, and this file just says: here are the collections
we'll have, and here's exactly what fields go in each one.

### The lifecycle states
Every loan application is always in exactly one stage. This is the master list
of stages, and every subsystem needs to check against this exact list rather
than invent its own wording:

```
Applied → AI_Deliberated → Underwriter_Approved → Funded → Closed
                         ↘ Declined
```

In plain terms: someone applies, the AI committee looks at it, an underwriter
signs off (or declines it), the loan gets minted on the blockchain, and
eventually it's paid off and closed.

### The 3 roles
- **borrower**: the person applying for a mortgage (Luka's app users).
- **broker**: sees only the clients assigned to them (Victor's app, restricted view).
- **underwriter**: sees everything, has final approval power (Victor's app, full view).

### The 8 "entities" (think: database tables)
Each one is a real-world thing our system tracks, in plain terms:

- **User**: anyone with a login. A borrower, broker, or underwriter.
- **Property**: the house or apartment someone wants to buy. Its size,
  location, BER rating, asking price.
- **LoanApplication**: the actual mortgage application. How much they want to
  borrow, their income and debts, and what stage it's currently at.
- **ValuationResult**: the AI's estimate of what a property is actually worth
  (separate from the asking price, which is how we catch overpriced properties).
- **AgentReport**: one grouped record per application holding all 4 AI agents'
  findings together (affordability check, valuation check, market conditions,
  and the strategist's take), not 4 separate records.
- **CommitteeDecision**: the AI's final recommendation: approve, approve with
  conditions, or decline, plus its reasoning so a human can see why.
- **AuditRecord**: proof that a decision happened and wasn't tampered with. A
  cryptographic hash plus the blockchain transaction that recorded it.
- **LoanNote**: the actual minted loan once approved. Principal, interest rate,
  term, represented as a token on the blockchain.

### 3 things the team already decided (so you don't need to ask)
- `CommitteeDecision.conditions` is a structured list of objects (type +
  description), not a plain paragraph of text.
- `AgentReport` groups all 4 agents into one record per application. If you're
  reading agent output, expect one document with 4 sections inside it, not 4
  separate documents to fetch.
- The Green Mortgage interest-rate discount logic isn't built yet. That's
  planned for Sprint 1, not part of this first prototype phase.

---

## 2. `api-contract.md`: how we talk to each other

If the schema file is "what the data looks like sitting in the database," this
file is "what you actually send and receive when your app talks to the Core
backend over the internet."

Every endpoint listed follows the same pattern: what you send it, and what it
sends back, with a real example JSON body so you can copy the shape directly
into your code instead of guessing field names.

### What's in it, in plain terms

- **Creating and viewing applications**: how Luka's app submits a new
  application, and how either Luka's or Victor's app fetches an existing one.
- **The pipeline list**: how Victor's app gets the list of applications an
  underwriter or broker is allowed to see. It's filtered automatically based on
  who's asking, so a broker never sees another broker's clients.
- **Getting a property valuation**: how Luka's fair-price checker screen asks
  for an estimated property value, which under the hood calls Adam's AI service
  and stores the result.
- **Reading the AI's reasoning**: how Victor's audit console pulls the 4-agent
  report and the final decision, so an underwriter can see why the AI
  recommended what it did.
- **Underwriter approval**: how Victor's app records a human decision, and how
  that triggers the loan to actually get minted on the blockchain (handled on
  Jakub's side).

### A couple of ground rules baked into every endpoint
- Every request needs to prove who's asking. You send a Firebase login token
  with every call (Firebase's SDKs mostly handle this for you).
- All dates and times are in one standard format (ISO 8601, UTC). Don't invent
  your own date formatting.
- All money amounts are EUR, as plain numbers (e.g. `280000`, not
  `"€280,000"`). Do any currency formatting or display only in your own app's UI.

---

## 3. The Core service itself

Everything above describes the plan. This part is the actual running thing that
implements it.

`services/core` is a small Node.js/Express app. Right now it's a skeleton: it
runs, and it has one working route (`/health`) that just confirms it's alive.
None of the real endpoints from `api-contract.md` are built yet. That comes in
Sprint 1.

**A few things worth knowing if you're running it locally:**
- Core runs on **port 5000**, not 4000. Port 4000 is taken by the Firebase
  Emulator UI, so if you go looking for Core and land on a Firebase dashboard
  instead, that's why.
- We're using **Firebase Emulators** for local development, meaning Firestore
  and Authentication run entirely on your own machine with no real cloud data
  involved, so it's safe to break things while testing. To run everything
  locally you need two terminals open at once: one running `firebase
  emulators:start`, and one running Core (`npm run dev` inside `services/core`).
- Why Express: all four of us already know Node and Express, and it matches
  Victor's web backend stack too, so there's no new language or framework
  anyone has to pick up just to read or contribute to Core.

---

## What to do with this
- **Luka and Victor**: match your form field names and displayed data to the
  entity field names above (e.g. use `grossAnnualIncome`, not `income`) so your
  screens plug straight into Core without any translation needed.
- **Adam**: your `/valuate` and agent outputs should match the shapes shown
  under "Getting a property valuation" and "Reading the AI's reasoning" above.
- **Everyone**: if something here doesn't match what you assumed, flag it in
  the group chat before you build against it, not after. These files are meant
  to change if the team agrees, just make sure the change lands here first, in
  a PR, not silently in someone's own code.
- **If you need to run Core and the emulators locally yourself**: pull `main`
  after this PR merges, then follow the two-terminal setup described above.
  Ping Jakub if the emulators or Core won't start for you.