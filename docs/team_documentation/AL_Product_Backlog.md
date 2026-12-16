# AL (Agentic Lender) - Product Backlog

**Created:** 28 September 2026, from Jakub's Sprint 0 handoff
**Updated:** 5 October 2026, at Sprint 1 planning

This is our working list for the project. Each section shows what needs to be built, who owns it, when we expect to do it and the basic check for calling it done.

## Team areas

| Epic | Name | Owner | Stories | Sprint 1 | Sprint 2 | Sprint 3 |
|---|---|---|---|---|---|---|
| EP1 | Mobile Borrower Journey | Luka | 8 | 3 | 2 | 3 |
| EP2 | Web Staff Portal | Victor | 9 | 4 | 3 | 2 |
| EP3 | Core Data and Ledger | Jakub | 8 | 5 | 2 | 1 |
| EP4 | AI Valuation and Committee | Adam | 9 | 7 | 1 | 1 |
| EP5 | Green Mortgage Smart Incentive | Shared | 6 | 1 | 4 | 1 |
| **Total** | | | **40** | **20** | **12** | **8** |

## How we use it

- P0 means we need it for the main demo. P1 is useful. P2 can wait until later.
- The sprint numbers are our current plan and can change when we plan each sprint.
- Each sprint has its own sprint backlog. Where a story is only partly delivered in a sprint, the sprint backlog gives that sprint's done-when check.

## Main rules from Sprint 0

- Mobile and Web use Core. Core calls the AI and ledger services. Core runs on port 5000 and port 4000 stays free for Firebase.
- Users sign in with Firebase as a borrower, broker or underwriter. Core checks what each role is allowed to see and do.
- Application statuses are Applied, AI_Deliberated, Underwriter_Approved, Funded and Closed. Declined ends the application.
- We use the shared User, Property, LoanApplication, ValuationResult, AgentReport, CommitteeDecision, AuditRecord and LoanNote records.
- AgentReport contains all four AI sections. The Green Mortgage work starts after Sprint 0.

Reference: Jakub's Sprint 0 handoff in the repository.

## Change log

| Date | Change |
|---|---|
| 28 Sep 2026 | Backlog created: 5 epics, 39 stories. Planned 23 for Sprint 1, 9 for Sprint 2, 7 for Sprint 3. |
| 5 Oct 2026 | Sprint 1 planning. WEB-05, WEB-07, MOB-04 and COR-06 moved from Sprint 1 to Sprint 2. COR-04 moved from Sprint 2 to Sprint 1. Plan is now 20, 12 and 7. |
| 16 Nov 2026 | Sprint 3 planning. COR-07 and WEB-06 carried over from Sprint 2. MOB-07 removed, as the team decided not to build payments. WEB-09 added for the broker side of messaging. |
| 14 Dec 2026 | Final code. KF-03 fixed, so Core can close a funded loan. The pending-mint fix (KF-01) is future work. |

---

## EP1 Mobile Borrower Journey

**Owner Luka.** The borrower can apply, add property details, see the result and track the application.

| ID | Story | Owner | Priority | Sprint | Done when |
|---|---|---|---|---|---|
| MOB-01 | As a borrower, I can sign up and log in. | Luka | P0 | 1 | The app signs the user in with Firebase and sends the login token to Core. |
| MOB-02 | As a borrower, I can enter my loan and affordability details. | Luka | P0 | 1 | Core accepts `POST /applications`, saves the details and returns the Applied status. |
| MOB-03 | As a borrower, I can add the property details and BER rating. | Luka | P0 | 1 | Mobile sends the property, including the BER rating, to Core with `POST /properties`. |
| MOB-04 | As a borrower, I can see the valuation and AI recommendation. | Luka | P0 | 2 (moved from 1) | The result shows the value range, any conditions and that a human must review it. |
| MOB-05 | As a borrower, I can track my application status. | Luka | P1 | 2 | The app shows the status returned by Core using the agreed status names. |
| MOB-06 | As a borrower, I can contact my assigned broker. | Luka | P2 | 3 | The message is linked to the application and only the right people can read it. |
| MOB-07 | As a borrower, I can make a test payment. | Luka | P2 | Removed in Sprint 3 | A sandbox payment records success or failure without charging real money. |
| MOB-08 | As a borrower, I can send a support request or feedback. | Luka | P2 | 3 | The message is saved and the app shows a confirmation. |

## EP2 Web Staff Portal

**Owner Victor.** Brokers and underwriters can review applications, check the AI result and make a decision.

| ID | Story | Owner | Priority | Sprint | Done when |
|---|---|---|---|---|---|
| WEB-01 | As a staff member, I can log in and see the correct dashboard. | Victor | P0 | 1 | Web sends the Firebase token to Core and shows pages for the user's role. |
| WEB-02 | As a staff member, I can see applications in one list. | Victor | P0 | 1 | Web uses `GET /applications` and shows the ID, amount and status. |
| WEB-03 | As a broker or underwriter, I only see records allowed for my role. | Victor | P0 | 1 and 2 | Brokers see assigned cases. Underwriters can read all cases and sign them off. |
| WEB-04 | As an underwriter, I can open an application and its property details. | Victor | P0 | 1 and 2 | Web gets the case from `GET /applications/:id` and shows the application and valuation. |
| WEB-05 | As an underwriter, I can read the AI report and recommendation. | Victor | P0 | 2 (moved from 1) | Web uses the agent-report and decision routes and shows the four agent sections. |
| WEB-06 | As a manager, I can test a change in interest rates. | Victor | P1 | 2 | The test recalculates the case without changing the original result. |
| WEB-07 | As an underwriter, I can approve or decline an application. | Victor | P0 | 2 (moved from 1) | Web uses `POST /applications/:id/underwriter-decision` and Core saves the decision. |
| WEB-08 | As a staff member, I can export a case summary. | Victor | P1 | 3 | The export includes the application, valuation, AI report and final human decision. |
| WEB-09 | As an assigned broker, I can message the borrower. | Victor | P2 | 3 (added) | The assigned broker reads and replies to the borrower's messages, and the pipeline marks applications waiting on a reply. |

**Split across sprints:**
- **WEB-03:** Sprint 1 delivers the role-based views. Sign-off is completed with WEB-07 in Sprint 2.
- **WEB-04:** Sprint 1 shows the application and property details. The valuation is added with WEB-05 in Sprint 2.

## EP3 Core Data and Ledger

**Owner Jakub.** Core controls access, stores applications and connects the mobile, web, AI and ledger parts.

| ID | Story | Owner | Priority | Sprint | Done when |
|---|---|---|---|---|---|
| COR-01 | As Core, I check each user's Firebase token and role. | Jakub | P0 | 1 | Protected routes reject missing tokens and apply borrower, broker or underwriter access. |
| COR-02 | As Core, I create and return loan applications. | Jakub | P0 | 1 | `POST /applications` and `GET /applications/:id` use the agreed fields and UTC dates. |
| COR-03 | As Core, I control the allowed status changes. | Jakub | P0 | 1 | Applications follow Applied to AI_Deliberated to Underwriter_Approved to Funded to Closed, or end as Declined. |
| COR-04 | As Core, I return only the applications each role may see. | Jakub | P1 | 1 (moved from 2) | Borrowers see their own case, brokers see assigned cases and underwriters see all cases. |
| COR-05 | As Core, I call the AI service and save its result. | Jakub | P0 | 1 | Core calls `POST /valuate` and saves ValuationResult, AgentReport and CommitteeDecision. |
| COR-06 | As Core, I mint an approved application as a loan note. | Jakub | P0 | 2 (moved from 1) | `POST /applications/:id/mint` runs once, saves LoanNote and AuditRecord and returns Funded. |
| COR-07 | As an auditor, I can check the saved decision against its blockchain hash. | Jakub | P1 | 2 | Core saves a SHA-256 hash and can verify the same record later. |
| COR-08 | As the team, we can run the full system locally. | Jakub | P1 | 3 | The setup starts Firebase, Core on port 5000 and Hardhat. Port 4000 stays free for Firebase. |

**Sprint notes:**
- **COR-03:** in Sprint 1 all status rules are built and unit tested. Only Applied to AI_Deliberated runs live, through COR-05. The later transitions are used from Sprint 2.
- **COR-02 task:** add a property-creation route to the API contract. Both `POST /applications` and `POST /properties/:id/valuation` need a property that already exists.

## EP4 AI Valuation and Committee

**Owner Adam.** The AI service values the property and returns a recommendation that an underwriter can review.

| ID | Story | Owner | Priority | Sprint | Done when |
|---|---|---|---|---|---|
| AI-01 | As the AI owner, I keep a clear record of the property data and cleaning steps. | Adam | P0 | 1 | The source, licence, columns and cleaning choices are recorded. Raw data stays out of Git. |
| AI-02 | As Core, I can call a working test version of the AI service. | Adam | P0 | 1 | `POST /valuate` returns ValuationResult, one AgentReport and CommitteeDecision. |
| AI-03 | As the AI owner, I train and test a basic valuation model. | Adam | P0 | 1 | The model has a saved version and reports MAE, RMSE and R-squared on held-out data. |
| AI-04 | As an underwriter, I can see an affordability check. | Adam | P0 | 1 | The result uses income, debt, deposit, loan amount and term and shows any risk flags. |
| AI-05 | As an underwriter, I can compare asking price, model value and LTV. | Adam | P0 | 1 | ValuationResult includes an estimate, range, model version and limits. |
| AI-06 | As an underwriter, I can see the rate or market evidence used. | Adam | P1 | 2 | The report records the source and date and says when the evidence is missing or old. |
| AI-07 | As an underwriter, I get a recommendation but make the final decision myself. | Adam | P0 | 1 | The result says approve, approve with conditions or decline, with a short summary. |
| AI-08 | As an auditor, I can read the four AI agent sections in one report. | Adam | P0 | 1 | AgentReport contains affordability, valuation, market research and underwriting sections. |
| AI-09 | As the team, we can test two cloud models and one local model. | Adam | P1 | 3 | The same response format works for two cloud models and Ollama, with no secrets in Git. |

**Sprint note:** in Sprint 1 the AI results are produced and stored by Core. They appear on screen in Sprint 2 through WEB-05 and MOB-04.

## EP5 Green Mortgage Smart Incentive

**Owner shared by subsystem.** An eligible BER rating can give the borrower a 0.25 percentage point APR discount.

| ID | Story | Owner | Priority | Sprint | Done when |
|---|---|---|---|---|---|
| GRN-01 | As the team, we agree which BER ratings qualify for the discount. | Adam | P0 | 1 | The rule covers eligible BER values, proof required and the 0.25 percentage point discount. |
| GRN-02 | As a borrower, I can enter the property's BER and certificate reference. | Luka | P1 | 2 | Mobile saves both values using the shared Property record. |
| GRN-03 | As Core, I receive a provisional green mortgage result from AI. | Adam | P1 | 2 | The AI result shows eligibility, the normal APR, the discount and the adjusted APR. |
| GRN-04 | As an underwriter, I can approve the discount for the final loan. | Jakub | P1 | 2 | Core checks the BER proof and stores the approved APR before minting the LoanNote. |
| GRN-05 | As a borrower or staff member, I can see why the APR changed. | Victor | P1 | 2 | Mobile and web show the normal APR, discount and final APR from Core. |
| GRN-06 | As the team, we test that the discount is applied correctly. | Jakub | P1 | 3 | Tests cover eligible, ineligible and missing BER proof, plus duplicate submissions. |

---

## Stories by sprint

| Sprint | Stories |
|---|---|
| Sprint 1 (20) | MOB-01, MOB-02, MOB-03, WEB-01, WEB-02, WEB-03, WEB-04, COR-01, COR-02, COR-03, COR-04, COR-05, AI-01, AI-02, AI-03, AI-04, AI-05, AI-07, AI-08, GRN-01 |
| Sprint 2 (12) | MOB-04, MOB-05, WEB-05, WEB-06, WEB-07, COR-06, COR-07, AI-06, GRN-02, GRN-03, GRN-04, GRN-05 |
| Sprint 3 (8) | MOB-06, MOB-07 (removed), MOB-08, WEB-08, WEB-09, COR-08, AI-09, GRN-06 |

WEB-03 and WEB-04 are counted in Sprint 1, where they start. They finish in Sprint 2 alongside WEB-07 and WEB-05.

## Final status (14 Dec 2026)

Every story was delivered except MOB-07, which was removed in Sprint 3. Known faults and gaps are in `Known_Faults.md`.
