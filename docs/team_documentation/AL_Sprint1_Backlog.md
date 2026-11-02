# AL (Agentic Lender) - Sprint 1 Backlog

**Sprint:** 1 of 3
**Dates:** Mon 5 Oct 2026 to Sun 25 Oct 2026
**Internal freeze:** Fri 23 Oct 2026
**Planned at:** Sprint 1 planning meeting, Mon 5 Oct 2026
**Source:** Agentic_Lender_Product_Backlog.docx (28 Sep 2026)

This sprint backlog supersedes the original product backlog's Sprint 1 allocations; the changes are listed below.

| Member | Subsystem |
|---|---|
| Jakub Orlowski (group leader) | AL-Core and Ledger |
| Adam O'Neill | AL-AI Engine |
| Victor Obiejesi | AL-Web |
| Luka Puskaric | AL-Mobile |

---

## Sprint goal

A borrower can register, enter a property and apply in the mobile app. Core checks every request's identity and role, stores the property and application, calls the AI Engine and saves its valuation, agent report and recommendation, moving the application to `AI_Deliberated`. Brokers and underwriters can log in to the web portal and see only the applications their role allows.

Approving, minting the loan note and showing the AI results on screen are planned for Sprint 2.

---

## Changes from the product backlog

The product backlog planned 23 stories for Sprint 1. At planning the team re-balanced to 20.

**Moved from Sprint 1 to Sprint 2**

| ID | Story | Effect on Sprint 1 |
|---|---|---|
| WEB-05 | Underwriter reads the AI report and recommendation | AI results are stored by Core but not yet shown on the web |
| WEB-07 | Underwriter approves or declines an application | No status change past `AI_Deliberated` in Sprint 1 |
| MOB-04 | Borrower sees the valuation and AI recommendation | Mobile sends the property but does not show the result yet |
| COR-06 | Core mints an approved application as a loan note | Ledger minting is demonstrated in Sprint 2 |

**Pulled forward from Sprint 2 to Sprint 1**

| ID | Story | Reason |
|---|---|---|
| COR-04 | Core returns only the applications each role may see | WEB-03 needs real server-side filtering, not filtering in the browser |

**Done-when adjusted for Sprint 1**

| ID | Change |
|---|---|
| WEB-03 | Sign-off moves to Sprint 2 with WEB-07. Sprint 1 covers what each role can see. |
| WEB-04 | Shows the application and property details. Valuation display moves to Sprint 2 with WEB-05. |
| COR-03 | All status rules are built and unit tested. Only `Applied` to `AI_Deliberated` is used live in Sprint 1, through COR-05. |

**Resulting plan**

| Sprint | Before | After |
|---|---|---|
| Sprint 1 | 23 | 20 |
| Sprint 2 | 9 | 12 |
| Sprint 3 | 7 | 7 |
| Total | 39 | 39 |

---

## Sprint 1 stories

Priority: P0 is needed for the main demo, P1 is useful.

### EP1 Mobile Borrower Journey (Luka)

| ID | Story | Priority | Done when | Depends on |
|---|---|---|---|---|
| MOB-01 | As a borrower, I can sign up and log in. | P0 | The app signs the user in with Firebase and sends the login token to Core. | COR-01 |
| MOB-02 | As a borrower, I can enter my loan and affordability details. | P0 | Core accepts `POST /applications`, saves the details and returns the `Applied` status. | COR-01, COR-02 |
| MOB-03 | As a borrower, I can add the property details and BER rating. | P0 | Mobile sends the property to `POST /properties/:id/valuation` through Core. | COR-02, COR-05 |

### EP2 Web Staff Portal (Victor)

| ID | Story | Priority | Done when | Depends on |
|---|---|---|---|---|
| WEB-01 | As a staff member, I can log in and see the correct dashboard. | P0 | Web sends the Firebase token to Core and shows pages for the user's role. | COR-01 |
| WEB-02 | As a staff member, I can see applications in one list. | P0 | Web uses `GET /applications` and shows the ID, amount and status. | COR-04 |
| WEB-03 | As a broker or underwriter, I only see records allowed for my role. | P0 | Brokers see assigned cases. Underwriters can read all cases. Sign-off follows in Sprint 2 with WEB-07. | COR-01, COR-04 |
| WEB-04 | As an underwriter, I can open an application and its property details. | P0 | Web gets the case from `GET /applications/:id` and shows the application and property details. Valuation display follows in Sprint 2 with WEB-05. | COR-02 |

### EP3 Core Data and Ledger (Jakub)

| ID | Story | Priority | Done when | Depends on |
|---|---|---|---|---|
| COR-01 | As Core, I check each user's Firebase token and role. | P0 | Protected routes reject missing tokens and apply borrower, broker or underwriter access. | Firebase emulators |
| COR-02 | As Core, I create and return loan applications. | P0 | `POST /applications` and `GET /applications/:id` use the agreed fields and UTC dates. | COR-01 |
| COR-03 | As Core, I control the allowed status changes. | P0 | Applications follow `Applied` to `AI_Deliberated` to `Underwriter_Approved` to `Funded` to `Closed`, or end as `Declined`. Proven by unit tests. `Applied` to `AI_Deliberated` runs live through COR-05. | COR-02 |
| COR-04 | As Core, I return only the applications each role may see. | P1, pulled forward | Borrowers see their own case, brokers see assigned cases and underwriters see all cases. | COR-01, COR-02 |
| COR-05 | As Core, I call the AI service and save its result. | P0 | Core calls `POST /valuate` and saves ValuationResult, AgentReport and CommitteeDecision. | COR-02, AI-02 |

**Task under COR-02:** the API contract has no route that creates a Property, but `POST /applications` and `POST /properties/:id/valuation` both need an existing property id. Add a property-creation route to `api-contract.md` and agree it with Luka before MOB-02 and MOB-03 integrate.

### EP4 AI Valuation and Committee (Adam)

| ID | Story | Priority | Done when | Depends on |
|---|---|---|---|---|
| AI-01 | As the AI owner, I keep a clear record of the property data and cleaning steps. | P0 | The source, licence, columns and cleaning choices are recorded. Raw data stays out of Git. | None |
| AI-02 | As Core, I can call a working test version of the AI service. | P0 | `POST /valuate` returns ValuationResult, one AgentReport and CommitteeDecision. | None |
| AI-03 | As the AI owner, I train and test a basic valuation model. | P0 | The model has a saved version and reports MAE, RMSE and R-squared on held-out data. | AI-01 |
| AI-04 | As an underwriter, I can see an affordability check. | P0 | The result uses income, debt, deposit, loan amount and term and shows any risk flags. | AI-02 |
| AI-05 | As an underwriter, I can compare asking price, model value and LTV. | P0 | ValuationResult includes an estimate, range, model version and limits. | AI-03 |
| AI-07 | As an underwriter, I get a recommendation but make the final decision myself. | P0 | The result says approve, approve with conditions or decline, with a short summary. | AI-04, AI-05 |
| AI-08 | As an auditor, I can read the four AI agent sections in one report. | P0 | AgentReport contains affordability, valuation, market research and underwriting sections. | AI-04, AI-05, AI-07 |

In Sprint 1 the AI results are produced by the AI Engine and stored by Core. They are shown on screen in Sprint 2 (WEB-05 and MOB-04).

### EP5 Green Mortgage Smart Incentive (Shared)

| ID | Story | Owner | Priority | Done when | Depends on |
|---|---|---|---|---|---|
| GRN-01 | As the team, we agree which BER ratings qualify for the discount. | Adam | P0 | The rule covers eligible BER values, proof required and the 0.25 percentage point discount. | None |

---

## Stories per member

| Member | Stories | Count |
|---|---|---|
| Jakub | COR-01, COR-02, COR-03, COR-04, COR-05 | 5 |
| Adam | AI-01, AI-02, AI-03, AI-04, AI-05, AI-07, AI-08, GRN-01 | 8 |
| Victor | WEB-01, WEB-02, WEB-03, WEB-04 | 4 |
| Luka | MOB-01, MOB-02, MOB-03 | 3 |
| **Total** | | **20** |

---

## Build order

Core sits between the apps and the AI Engine, so its first stories unblock everyone else.

```mermaid
flowchart LR
    C1[COR-01 auth] --> C2[COR-02 applications]
    C2 --> C4[COR-04 role filtering]
    C2 --> C3[COR-03 status rules]
    C2 --> C5[COR-05 AI call]
    A2[AI-02 test service] --> C5
    C1 --> M1[MOB-01]
    C2 --> M2[MOB-02]
    C5 --> M3[MOB-03]
    C1 --> W1[WEB-01]
    C4 --> W2[WEB-02 and WEB-03]
    C2 --> W4[WEB-04]
```

| Week | Focus |
|---|---|
| 5 to 11 Oct | COR-01 and COR-02 first. AI-01 and AI-03 data and model work. Mobile and web login screens. |
| 12 to 18 Oct | COR-03, COR-04, COR-05. AI-04, AI-05, AI-07, AI-08. Mobile and web connect to Core. |
| 19 to 25 Oct | Integration, tests, evidence, retrospective. Freeze Fri 23 Oct. |

---

## Evidence checklist

Each story needs a wireframe, a test case, a design where appropriate, and implementation evidence. Each feature (epic) needs a use case. Existing Sprint 0 wireframes are noted where they apply. Backend stories have no screen, so their wireframe is marked n/a.

| ID | Wireframe | Test case | Design | Implementation |
|---|---|---|---|---|
| MOB-01 | Done, `login screen.jpg` | ☐ | ☐ | ☐ |
| MOB-02 | Done, `application form.jpg` | ☐ | ☐ | ☐ |
| MOB-03 | Done, `property checker.jpg` | ☐ | ☐ | ☐ |
| WEB-01 | Done, `1a - Sign In.png` | ☐ | ☐ | ☐ |
| WEB-02 | Done, `2a` and `2b` Origination Pipeline | ☐ | ☐ | ☐ |
| WEB-03 | Done, `2a` and `2b` (role variants) | ☐ | ☐ | ☐ |
| WEB-04 | Done, `3a` and `3b` Loan Dossier | ☐ | ☐ | ☐ |
| COR-01 | n/a | ☐ | ☐ | ☐ |
| COR-02 | n/a | ☐ | ☐ | ☐ |
| COR-03 | n/a | ☐ | ☐ | ☐ |
| COR-04 | n/a | ☐ | ☐ | ☐ |
| COR-05 | n/a | ☐ | ☐ | ☐ |
| AI-01 | n/a | [Cleaning tests](../../services/ai/tests/test_model.py) | Data profile / model card | Baseline merged; evidence linked |
| AI-02 | n/a | [API success/failure tests](../../services/ai/tests/test_app.py) | AI architecture | Fixture merged; model mode on AL_AI |
| AI-03 | n/a | [Model/split tests](../../services/ai/tests/test_model.py) | Model card | Baseline and metrics merged |
| AI-04 | n/a | [Repayment/risk tests](../../services/ai/tests/test_committee.py) | AI architecture / use case | AL_AI; review/merge pending |
| AI-05 | n/a | [Service model tests](../../services/ai/tests/test_service_model.py) | Model card | AL_AI; review/merge pending |
| AI-07 | n/a | [Recommendation/failure tests](../../services/ai/tests/test_committee.py) | AI architecture / use case | AL_AI; review/merge pending |
| AI-08 | n/a | [Grouped-report tests](../../services/ai/tests/test_week2_api.py) | AI architecture / use case | AL_AI; review/merge pending |
| GRN-01 | n/a | [Policy tests](../../services/ai/tests/test_committee.py), [API tests](../../services/ai/tests/test_week2_api.py) | [Provisional rule](../../services/ai/README.md#grn-01) | AL_AI; provisional rule recorded, review/merge pending |

AI implementation evidence does not establish full story completion. Input
compatibility checks, the Core integration handoff and known faults are recorded in
[the AI README](../../services/ai/README.md#sprint-1).

**Use cases needed (one per feature)**

| Feature | Owner | Use case |
|---|---|---|
| EP1 Mobile Borrower Journey | Luka | [UC-EP1](../use_cases/UC-EP1-Mobile.md) |
| EP2 Web Staff Portal | Victor | [UC-EP2](../use_cases/UC-EP2-Web.md) |
| EP3 Core Data and Ledger | Jakub | [UC-EP3](../use_cases/UC-EP3-Core.md) |
| EP4 AI Valuation and Committee | Adam | [UC-EP4](../use_cases/UC-EP4-AI.md) |
| EP5 Green Mortgage Smart Incentive | Shared | Covered by UC-EP4 (provisional GRN-01 rule). Full use case in Sprint 2 |
---

## Definition of done

A story is done when:

- Its done-when check passes.
- It has at least one success test and one failure test.
- It is merged to `main` through a pull request reviewed by one teammate.
- Its wireframe and design still match what was built.
- Run instructions are updated if anything changed.
- Anything incomplete is listed in the known-faults register.
- The owner can explain the design, code and tests in the individual interview.

---

## Sprint 1 package

- Sprint backlog (this document)
- A use case for each feature
- For each story: wireframe, test case, design if appropriate, implementation
- Sprint retrospective or review
- Code implementation, without secrets or dependency folders
