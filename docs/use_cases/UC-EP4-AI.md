# Use Case UC-EP4: AI Engine Values a Property and Recommends a Decision

| | |
|---|---|
| **Feature** | EP4 AI Valuation and Committee |
| **Owner** | Adam O'Neill |
| **Stories covered** | AI-01 through AI-09, plus GRN-01 eligibility and the GRN-03 provisional APR result |
| **Primary actor** | AL-Core (system), acting for the borrower |
| **Other actors** | Underwriter (reads the result in Sprint 2), Borrower (starts the request through Mobile) |
| **Wireframe** | Not applicable. The AI Engine is a backend service with no screens |

## Goal

Given a property and a loan application, the AI Engine returns a property valuation, a report from four agents, and an advisory recommendation that an underwriter can review.

## Preconditions

- The AI Engine is running on port 5001.
- In model mode, the service loads the trained model included in the repository, built from the documented Irish property dataset **(AI-01, AI-03)**. In fixture mode, no model is needed and a fixed example result is returned.
- Core has already checked the borrower, the property and the application.
- For AI-09 committee mode, the agent dependencies, local Ollama model and two
  free-tier cloud API keys are configured. Fixture fallback is disabled.

## Trigger

Core sends `POST /valuate` after a borrower asks for their application to be valued.

## Main flow

1. Core sends the property details (county, floor area, bedrooms, property type, BER, asking price) and the loan figures (requested amount, term, gross annual income, monthly debt, deposit). No name, email or user id is included. **(AI-02)**
2. The AI Engine checks every field is present and of the right type. **(AI-02)**
3. **Affordability agent.** Works out the monthly repayment at an illustrative 4% rate and a stressed 6% rate, the loan-to-income multiple, the stressed debt-to-income ratio and the monthly surplus. It raises risk flags for a loan above 4 times income, a stressed debt ratio above 40%, a negative surplus, or a deposit below 10%. **(AI-04)**
4. **Valuation agent.** The trained model estimates the property's value with a calibrated price range and its model version, compares the estimate with the asking price, and works out the loan-to-value. It flags the property as overvalued if the asking price is more than 10% above the estimate. **(AI-03, AI-05)**
5. **Market researcher agent.** Reads the saved ECB main refinancing rate with its source, effective date and last-check date. Marks it fresh, stale, missing or invalid and includes warnings. It uses no application data in the separate refresh request. The ECB rate is market context; repayment APRs stay illustrative. **(AI-06)**
6. **Underwriting strategist agent.** Combines the three results, works out any funding gap, and records whether the BER provisionally qualifies for the Green Mortgage discount. It returns the illustrative normal APR, proposed discount and adjusted APR, with `aprIsIllustrative: true` and `greenDiscountApplied: false`. See [UC-EP5](UC-EP5-Green.md). **(AI-07, GRN-01, GRN-03)**
7. The committee recommends Decline if affordability fails or model-based loan-to-value is above 90%. Otherwise it recommends Conditionally Approve if affordability risk flags, a funding gap, an asking price more than 10% above the estimate, or inputs outside the training filters need follow-up. With none of those issues, it recommends Approve. All three retain human verification conditions and a short reasoning summary. See [the recommendation rule](../../services/ai/README.md#recommendation-rule-ai-07). **(AI-07)**
8. The AI Engine returns one response holding the valuation, one agent report with all four sections, and the committee decision, marked as needing human review. **(AI-08)**
9. Core saves the three parts and moves the application to `AI_Deliberated`.

With `AI_LLM_PROVIDER=committee`, LangGraph runs affordability analysis through
Groq, valuation analysis through local Qwen, and market analysis through Gemini
concurrently. The market tool retrieves and caches official ECB and CBI data
when a snapshot needs refreshing. Groq's underwriting role then reads all three
analyses and the calculated policy. Assembly preserves the numerical facts and
required human checks, chooses the most cautious recommendation, and records
the credit memo, disagreements, source references and per-role model/timing
metadata. Core saves these nested fields with the complete report. **(AI-09)**

## Alternative flows

| At step | Condition | What happens |
|---|---|---|
| 1 | The request isn't JSON | Returns 415 |
| 1 | The JSON isn't an object | Returns 400 |
| 1 | The request is larger than 64 KB | Returns 413 |
| 2 | A field is missing, the wrong type, or not a supported value (for example an unknown county or BER) | Returns 422 with the reason. No valuation is produced |
| 4 | The model file is missing or can't be loaded | Returns 503. No valuation is produced |
| 5 | Evidence is missing, unreadable or last checked more than seven days ago | Returns the valuation with an explicit missing/invalid/stale market status and warning; does not invent fresh evidence |
| AI-09 | A source refresh fails | Retains the old snapshot and its original check date; missing or stale research requires a conditional result or decline with a follow-up condition |
| AI-09 | A key is missing/rejected, quota is exhausted, output remains invalid, or the shared deadline expires | Returns 503 with no partial report; Core leaves the application `Applied` and can retry later |
| 3 to 8 | Any calculation fails | Returns 503. A partial report is never returned |
| Any | The AI Engine returns an error | Core returns 502 to the borrower and leaves the application `Applied` |

## Postconditions

- **Success:** Core holds a complete valuation, a four-section report and an advisory recommendation for the application.
- **Failure:** nothing is returned that Core could mistake for a result, and the application is unchanged.

## Business rules

- Every recommendation is advisory and is marked `humanReviewRequired: true`. Only an underwriter can approve or decline, through Core.
- `Approve` means the prototype financial checks pass, including any flagged assumptions. Income, valuation, market evidence and BER proof still need human verification; missing market data remains explicitly unavailable.
- The AI Engine never writes to the database or changes an application's status. Core does both.
- Core sends pseudonymous application/property IDs and the required financial/property facts. Cloud prompts omit those IDs, names, email addresses and user IDs. Fictional data is used for the demo.
- Missing/invalid ECB evidence is marked unavailable with a numeric zero sentinel. Stale evidence retains its historical value, source and dates with `baseRateAvailable: false` and a warning. A successfully checked source stays fresh for seven calendar days, based on retrieval date rather than rate-change date. Python and single-call Ollama valuation modes only read the cache. AI-09 can refresh it from the actual source before analysis.
- The CBI benchmark uses the latest two consecutive monthly observations, with a check no more than seven days old and a latest observation no more than one hundred days old. It describes a historical aggregate trend and never sets the applicant's APR.
- In AI-09, no model can upgrade a calculated decline or remove mandatory human checks. Unknown source, concern or condition identifiers are rejected. Generated prose remains subject to human review.
- **Green Mortgage rule (GRN-01, GRN-03):** B3 or better qualifies: A1, A2, A3, B1, B2 and B3. The AI proposes 25 basis points for those grades and zero for C1 through G. The normal APR is the illustrative 4.00% used for the base repayment; the adjusted proposal is 3.75% when eligible, otherwise 4.00%. Eligibility remains provisional until Core/the underwriter verifies BER proof; `greenDiscountApplied` stays false and repayments remain unchanged. Core owns final APR application. At Sprint 1 close the cutoff was still unagreed; the B3 change was implemented on 2 November and merged on 6 November 2026.
- The two trained models are included in Git. Raw training data and Python environments stay local. **(AI-01)**

## Design

- **Data and model:** see `services/ai/data/DATA_PROFILE.md` for the dataset record and cleaning steps, and `services/ai/MODEL_CARD.md` for the model, its accuracy (average error about €124k) and its limits.
- **Agents:** see `services/ai/AGENT_APPROACH.md` and `docs/architecture/ai-engine.md`.
- **Contract:** see `shared/contracts/ai-schema.md` for the full request and response format.
- **AI-06 design:** explicit official ECB fetch -> validate and atomically save `evidence/ecb_mro.json` -> read and check freshness during `/valuate` -> include source/status/warnings in the grouped report. Refresh failures preserve the last valid snapshot. See [the market evidence guide](../../services/ai/README.md#sprint-2-market-evidence-ai-06).

## Test cases

Automated tests are in `services/ai/tests`. From `services/ai`, install
`requirements-agents.txt` and use the
prepared environment's Python with `-B -m unittest discover -s tests -v`.
Windows/macOS setup and a real-model HTTP request example are in
[the AI README](../../services/ai/README.md#run).

| ID | Story | Checks |
|---|---|---|
| TC-AI-01 | AI-01, AI-03 | Data cleaning, train and test split, model saves and loads, accuracy metrics reported |
| TC-AI-02 | AI-02 | `/health` responds, `/valuate` returns all three sections |
| TC-AI-03 | AI-02 | Non-JSON, non-object, oversized and invalid requests are rejected with the right code |
| TC-AI-04 | AI-04 | Repayment calculations and each affordability risk flag |
| TC-AI-05 | AI-05 | Estimate, price range, model version, asking price comparison and loan-to-value |
| TC-AI-06 | AI-07 | Approve, Conditionally_Approve and Decline through the real-model API; threshold boundaries, specific follow-up conditions and human review |
| TC-AI-07 | AI-08 | One report with all four agent sections, and `humanReviewRequired` is always true |
| TC-AI-08 | AI-02 | A missing or broken model returns 503, never a fake result |
| TC-AI-09 | GRN-01, GRN-03 | All BER grades, normal/adjusted APRs, invalid grades, repeated requests and unchanged repayments/application input; the discount is never applied |
| TC-AI-10 | COR-05 | Core's 12 valuation tests cover how Core handles each AI success and failure |
| TC-AI-11 | AI-06 | Source/date and fresh/stale/missing/invalid cases; freshness boundary; official CSV validation; failed refresh preserves old data; offline valuation and unchanged pricing |
| TC-AI-12 | WEB-06 AI support | Exact-rate repayment/risk comparison; zero/lower/equal/higher rates; invalid input and model failures; one shared valuation; unchanged original report, application input and evidence |
| TC-AI-13 | AI-09 | Real graph ordering and upstream synthesis; same cases across provider assignments; unchanged numerical fields; conservative policy floor and human review |
| TC-AI-14 | AI-09 | Provider transport/schema/completion validation, bounded output/deadlines, missing keys, authentication, quota and malformed responses |
| TC-AI-15 | AI-09 | CBI workbook headers and series; consecutive months; trend direction; source freshness; failed refresh preserves evidence; unknown citations rejected |

## Interest-rate scenario (Sprint 2 supporting task)

Core sends the usual application/property inputs and `scenarioApr` to
`POST /stress-test`. AI validates them, values the property once, and compares
the illustrative 4% baseline with the supplied rate. Each side returns its
repayment, surplus, debt/income ratio, risk flags and advisory decision. The
response is marked `simulationOnly: true`; human review remains required.
Neither the input nor any saved report, application status or rate is changed.

Invalid fields return 422; fixture/missing-model or failed calculations return
503 without a partial result. See [the contract](../../shared/contracts/ai-schema.md#post-stress-test)
and [example request](../../services/ai/examples/stress_test_request.json).
Jakub's Core route supplies access checks and trusted data; Victor's WEB-06
screen displays the comparison. Their integration is separate from this AI flow.

## Verification update - 6 November 2026

The seven AI stories were merged through PR #33 on 25 October. The archived
closing-day code and a clean model setup each passed 44 tests. The real-model
Core/Firestore path passed isolated local integration checks on 5 November,
covering saved results, duplicate requests and unchanged state on AI failure.
These later checks are not evidence that integration had been verified at the
Sprint 1 deadline.

**9 November follow-up:** the three-outcome recommendation policy was added
after Sprint 1. All 49 tests passed, including API cases for each outcome and
checks that human review and unverified BER/market evidence remain visible.
