# Use Case UC-EP4: AI Engine Values a Property and Recommends a Decision

| | |
|---|---|
| **Feature** | EP4 AI Valuation and Committee |
| **Owner** | Adam O'Neill |
| **Stories covered** | AI-01, AI-02, AI-03, AI-04, AI-05, AI-07, AI-08, plus the provisional GRN-01 rule |
| **Primary actor** | AL-Core (system), acting for the borrower |
| **Other actors** | Underwriter (reads the result in Sprint 2), Borrower (starts the request through Mobile) |
| **Wireframe** | Not applicable. The AI Engine is a backend service with no screens |

## Goal

Given a property and a loan application, the AI Engine returns a property valuation, a report from four agents, and an advisory recommendation that an underwriter can review.

## Preconditions

- The AI Engine is running on port 5001.
- In model mode, the valuation model has been trained from the documented Irish property dataset **(AI-01, AI-03)**. In fixture mode, no model is needed and a fixed example result is returned.
- Core has already checked the borrower, the property and the application.

## Trigger

Core sends `POST /valuate` after a borrower asks for their application to be valued.

## Main flow

1. Core sends the property details (county, floor area, bedrooms, property type, BER, asking price) and the loan figures (requested amount, term, gross annual income, monthly debt, deposit). No name, email or user id is included. **(AI-02)**
2. The AI Engine checks every field is present and of the right type. **(AI-02)**
3. **Affordability agent.** Works out the monthly repayment at an illustrative 4% rate and a stressed 6% rate, the loan-to-income multiple, the stressed debt-to-income ratio and the monthly surplus. It raises risk flags for a loan above 4 times income, a stressed debt ratio above 40%, a negative surplus, or a deposit below 10%. **(AI-04)**
4. **Valuation agent.** The trained model estimates the property's value with a calibrated price range and its model version, compares the estimate with the asking price, and works out the loan-to-value. It flags the property as overvalued if the asking price is more than 10% above the estimate. **(AI-03, AI-05)**
5. **Market researcher agent.** Returns a placeholder, clearly marked as "not sourced", because no live market data is connected in Sprint 1.
6. **Underwriting strategist agent.** Combines the three results, works out any funding gap, and records whether the BER provisionally qualifies for the Green Mortgage discount. The discount is never applied by the AI. **(AI-07, GRN-01)**
7. The committee makes its recommendation: Decline if affordability fails or the loan-to-value is above 90%, otherwise Conditionally Approve. It adds the conditions an underwriter must check, and a short summary. **(AI-07)**
8. The AI Engine returns one response holding the valuation, one agent report with all four sections, and the committee decision, marked as needing human review. **(AI-08)**
9. Core saves the three parts and moves the application to `AI_Deliberated`.

## Alternative flows

| At step | Condition | What happens |
|---|---|---|
| 1 | The request isn't JSON | Returns 415 |
| 1 | The JSON isn't an object | Returns 400 |
| 1 | The request is larger than 64 KB | Returns 413 |
| 2 | A field is missing, the wrong type, or not a supported value (for example an unknown county or BER) | Returns 422 with the reason. No valuation is produced |
| 4 | The model isn't trained or can't be loaded | Returns 503. No valuation is produced |
| 3 to 8 | Any calculation fails | Returns 503. A partial report is never returned |
| Any | The AI Engine returns an error | Core returns 502 to the borrower and leaves the application `Applied` |

## Postconditions

- **Success:** Core holds a complete valuation, a four-section report and an advisory recommendation for the application.
- **Failure:** nothing is returned that Core could mistake for a result, and the application is unchanged.

## Business rules

- Every recommendation is advisory and is marked `humanReviewRequired: true`. Only an underwriter can approve or decline, through Core.
- The AI Engine never writes to the database or changes an application's status. Core does both.
- No personal details are sent to or stored by the AI Engine.
- Missing evidence is always shown as missing, never filled in. For example, the market rate is marked unavailable rather than shown as zero.
- **Provisional Green Mortgage rule (GRN-01):** a qualifying BER gets a proposed 0.25 percentage point APR discount, so 4.00% becomes 3.75%. Core and the underwriter must check the BER proof first, and the AI always reports `greenDiscountApplied: false`. For now every BER grade qualifies, until the team agrees the cut-off.
- Raw data and trained models stay out of Git. **(AI-01)**

## Design

- **Data and model:** see `services/ai/data/DATA_PROFILE.md` for the dataset record and cleaning steps, and `services/ai/MODEL_CARD.md` for the model, its accuracy (average error about €124k) and its limits.
- **Agents:** see `services/ai/AGENT_APPROACH.md` and `docs/architecture/ai-engine.md`.
- **Contract:** see `shared/contracts/ai-schema.md` for the full request and response format.

## Test cases

Covered by 44 automated tests in `services/ai/tests`, run with `python -m pytest` from `services/ai`.

| ID | Story | Checks |
|---|---|---|
| TC-AI-01 | AI-01, AI-03 | Data cleaning, train and test split, model saves and loads, accuracy metrics reported |
| TC-AI-02 | AI-02 | `/health` responds, `/valuate` returns all three sections |
| TC-AI-03 | AI-02 | Non-JSON, non-object, oversized and invalid requests are rejected with the right code |
| TC-AI-04 | AI-04 | Repayment calculations and each affordability risk flag |
| TC-AI-05 | AI-05 | Estimate, price range, model version, asking price comparison and loan-to-value |
| TC-AI-06 | AI-07 | Decline when affordability fails or LTV is above 90%, Conditionally Approve otherwise |
| TC-AI-07 | AI-08 | One report with all four agent sections, and `humanReviewRequired` is always true |
| TC-AI-08 | AI-02 | A missing or broken model returns 503, never a fake result |
| TC-AI-09 | GRN-01 | Provisional eligibility and the 25 basis point proposal, with the discount never applied |
| TC-AI-10 | COR-05 | Core's 12 valuation tests cover how Core handles each AI success and failure |
