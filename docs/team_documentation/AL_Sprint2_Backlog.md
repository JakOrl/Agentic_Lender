# AL (Agentic Lender) - Sprint 2 Backlog

**Sprint:** 2 of 3
**Dates:** Mon 26 Oct 2026 to Sun 15 Nov 2026
**Planned at:** Sprint 2 planning meeting, Mon 2 Nov 2026
**Internal freeze:** Fri 13 Nov 2026
**Submission:** Sun 15 Nov 2026, 23:59
**Source:** AL_Product_Backlog.md and the Sprint 1 retrospective

| Member | Subsystem |
|---|---|
| Jakub Orlowski (group leader) | AL-Core and Ledger |
| Adam O'Neill | AL-AI Engine |
| Victor Obiejesi | AL-Web |
| Luka Puskaric | AL-Mobile |

---

## Sprint goal

An underwriter can read the AI report for an application, approve or decline it, and an approved application is minted on the blockchain as a loan note with a verifiable hash. Borrowers can see their valuation, the AI recommendation and their application status in the app. The Green Mortgage discount works end to end: the borrower gives their BER certificate reference, the AI proposes the discount, the underwriter approves it, and the final APR is stored on the loan note.

---

## Carried over from Sprint 1

These are not new stories. They finish Sprint 1 work and come before anything else.

| Item | Owner | Why | Done when |
|---|---|---|---|
| Real ids between mobile screens | Luka | MOB-02 and MOB-03 send placeholder ids (`prop_123`, `app_456`), so Core returns 404 | The app creates a property, applies on it, then values that application, using the ids Core returns. TC-MOB-06 and TC-MOB-08 pass |
| Agree the Green Mortgage BER cut-off | Whole team | GRN-01 is provisional and every grade qualifies, including G | The eligible grades are agreed at the first meeting and written into the AI README and `api-contract.md` |
| Web and Mobile READMEs | Victor, Luka | Web still has the Vite template README and Mobile has a placeholder | Each README describes what every file and folder does, as the team rules require |
| Remove `apps/web/node_modules` from Git | Victor | About 1,700 dependency files were committed in Sprint 1 | `git rm -r --cached apps/web/node_modules` is merged to `main` |

---

## Actions from the Sprint 1 retrospective

| Problem raised | Action this sprint |
|---|---|
| Work was left until the last few days | Every member merges at least one PR in week 1 (by Sun 8 Nov) |
| Members didn't understand code they submitted | Before a PR is merged, the owner explains it to the reviewer. The reviewer can block a PR they don't understand |
| PRs were hard to review | Every PR uses the team template, including the AI use declaration |
| Long meetings and unclear decisions | Monday meetings are capped at one hour. Every decision is written in the meeting summary the same day |
| Mobile had no test cases | Mobile writes test cases for every story, and at least one automated unit test |
| Communication gaps | Discord notifications on for everyone. Blockers are posted the same day, not at the next meeting |

---

## Sprint 2 stories

Priority: P0 is needed for the main demo, P1 is useful.

### EP1 Mobile Borrower Journey (Luka)

| ID | Story | Priority | Done when | Depends on |
|---|---|---|---|---|
| MOB-04 | As a borrower, I can see the valuation and AI recommendation. | P0 | The app shows the estimated value and range, the recommendation, any conditions, and a clear note that a human underwriter makes the final decision. | Carry-over id fix, Core read routes |
| MOB-05 | As a borrower, I can track my application status. | P1 | The app lists the borrower's applications from `GET /applications` and shows each status using the agreed status names. | Carry-over id fix |

### EP2 Web Staff Portal (Victor)

| ID | Story | Priority | Done when | Depends on |
|---|---|---|---|---|
| WEB-05 | As an underwriter, I can read the AI report and recommendation. | P0 | The audit console shows the four agent sections, the committee decision, its conditions and the valuation, from Core. | Core read routes |
| WEB-06 | As a manager, I can test a change in interest rates. | P1 | Entering a different rate shows the new repayments and risk result without changing the saved AI result. | Core and AI stress-test routes |
| WEB-07 | As an underwriter, I can approve or decline an application. | P0 | The decision page sends the decision and notes to Core. The new status shows in the pipeline. Brokers can't see the approve and decline buttons. | Core decision route |

**Also completes from Sprint 1:** WEB-03 (sign-off by underwriters only) and WEB-04 (valuation shown in the dossier).

### EP3 Core Data and Ledger (Jakub)

| ID | Story | Priority | Done when | Depends on |
|---|---|---|---|---|
| COR-06 | As Core, I mint an approved application as a loan note. | P0 | `POST /applications/:id/mint` works once per application, only when it is `Underwriter_Approved`. It mints the note on the local Hardhat chain, saves LoanNote and AuditRecord, and moves the status to `Funded`. A second mint returns 409. | Core decision route |
| COR-07 | As an auditor, I can check the saved decision against its blockchain hash. | P1 | Core saves a SHA-256 hash of the decision, valuation and approval on-chain and in AuditRecord. A verify route recomputes it and reports whether it still matches. A changed record reports a mismatch. | COR-06 |

### EP4 AI Valuation and Committee (Adam)

| ID | Story | Priority | Done when | Depends on |
|---|---|---|---|---|
| AI-06 | As an underwriter, I can see the rate or market evidence used. | P1 | The market section records its source and date, and clearly says when evidence is missing or out of date. | None |

### EP5 Green Mortgage Smart Incentive (Shared)

| ID | Story | Owner | Priority | Done when | Depends on |
|---|---|---|---|---|---|
| GRN-02 | As a borrower, I can enter the property's BER and certificate reference. | Luka | P1 | The property form sends `berRating` and `berCertificateRef`, and Core stores both on the property. | Core property field |
| GRN-03 | As Core, I receive a provisional green mortgage result from AI. | Adam | P1 | The AI result shows eligibility under the agreed cut-off, the normal APR, the 0.25 point discount and the adjusted APR. `greenDiscountApplied` stays false. | Agreed BER cut-off |
| GRN-04 | As an underwriter, I can approve the discount for the final loan. | Jakub | P1 | When approving, the underwriter confirms the BER proof. Core only applies the discount if the AI marked it eligible and a certificate reference exists, applies it once from the base APR, and stores the final APR on the LoanNote when minting. | GRN-02, GRN-03, COR-06 |
| GRN-05 | As a borrower or staff member, I can see why the APR changed. | Victor (Web), Luka (Mobile) | P1 | Web and Mobile show the normal APR, the discount and the final APR from Core, and say when no discount applies. | GRN-04 |

---

## Supporting Core tasks

Several web and mobile stories need new Core routes. These belong to Jakub and must be merged early so others aren't blocked.

| Task | For | Target | What |
|---|---|---|---|
| Read routes | WEB-05, MOB-04 | Wed 4 Nov | `GET /applications/:id/agent-report`, `/decision` and `/valuation`, with the same role rules as `GET /applications/:id` |
| Decision route | WEB-07 | Fri 6 Nov | `POST /applications/:id/underwriter-decision`, underwriters only. Uses COR-03 to move `AI_Deliberated` to `Underwriter_Approved` or `Declined`, saves the notes and sets `underwriterId` |
| BER certificate field | GRN-02 | Fri 6 Nov | Optional `berCertificateRef` on `POST /properties`, added to the contract and schema |
| Stress-test route | WEB-06 | Wed 11 Nov | `POST /applications/:id/stress-test` with a rate. Core asks the AI to recalculate and returns the result without saving it. Adam adds the matching AI endpoint |
| Staff accounts (stretch) | WEB-01 | If time | `POST /users`, underwriters only, so staff can be added from Web instead of the seed script |

---

## Stories per member

| Member | Stories | Other work | Count |
|---|---|---|---|
| Jakub | COR-06, COR-07, GRN-04 | Supporting Core tasks, contracts, packaging | 3 |
| Adam | AI-06, GRN-03 | Stress-test AI endpoint, BER cut-off write-up | 2 |
| Victor | WEB-05, WEB-06, WEB-07, GRN-05 (Web) | README, remove `node_modules` | 4 |
| Luka | MOB-04, MOB-05, GRN-02, GRN-05 (Mobile) | Id fix, README, test cases | 3 |
| **Total** | | | **12** |

GRN-05 is counted once, under Victor, but split between Web and Mobile.

**If time runs short,** these P1 stories move to Sprint 3, in this order: WEB-06, COR-07, AI-06. The P0 path (read routes, decision, mint, WEB-05, WEB-07, MOB-04) is protected.

---

## Build order

```mermaid
flowchart LR
    FIX[Mobile id fix] --> M4[MOB-04]
    FIX --> M5[MOB-05]
    R[Core read routes] --> W5[WEB-05]
    R --> M4
    D[Core decision route] --> W7[WEB-07]
    D --> C6[COR-06 mint]
    C6 --> C7[COR-07 hash verify]
    CUT[Agreed BER cut-off] --> G3[GRN-03 AI result]
    F[Core BER field] --> G2[GRN-02 mobile form]
    G2 --> G4[GRN-04 approve discount]
    G3 --> G4
    C6 --> G4
    G4 --> G5[GRN-05 show APR]
    S[Core and AI stress-test] --> W6[WEB-06]
```

| Week | Focus |
|---|---|
| Mon 2 to Sun 8 Nov | Agree the BER cut-off on Monday. Core read routes, decision route and BER field. Mobile id fix, then MOB-04. WEB-05 and the WEB-07 screen. GRN-03 and AI-06. Jakub writes the loan note contract on Hardhat. Everyone merges at least one PR. |
| Mon 9 to Fri 13 Nov | COR-06 and GRN-04, then COR-07. MOB-05, GRN-02 and GRN-05. WEB-06 if time. Integration run Wed 11 Nov. **Freeze Fri 13 Nov.** |
| Sat 14 to Sun 15 Nov | Retrospective, package and submit. |

---

## Deliverables checklist

Each story needs a wireframe (where it has a screen), a test case and a design where appropriate. Backend stories have no screen, so their wireframe is n/a.

| ID | Wireframe | Test case | Design |
|---|---|---|---|
| MOB-04 | Exists, `valuation status.jpg` | ☐ | ☐ |
| MOB-05 | Exists, `application timeline.jpg` | ☐ | ☐ |
| WEB-05 | Exists, `4a` and `4b` AI audit and deliberation console | ☐ | ☐ |
| WEB-06 | ☐ Needed | ☐ | ☐ |
| WEB-07 | Exists, `5 - Final Approval` | ☐ | ☐ |
| COR-06 | n/a | ☐ | ☐ Mint flow and contract |
| COR-07 | n/a | ☐ | ☐ Hash contents and verify flow |
| AI-06 | n/a | ☐ | ☐ |
| GRN-02 | ☐ Update `property checker.jpg` with the certificate field | ☐ | ☐ |
| GRN-03 | n/a | ☐ | ☐ |
| GRN-04 | ☐ Update `5 - Final Approval` with the discount check | ☐ | ☐ Discount rule |
| GRN-05 | ☐ APR breakdown on web and mobile | ☐ | ☐ |

**Use cases**

| Feature | Owner | Use case |
|---|---|---|
| EP1 Mobile Borrower Journey | Luka | ☐ Update UC-EP1 with MOB-04 and MOB-05 |
| EP2 Web Staff Portal | Victor | ☐ Update UC-EP2 with WEB-05, WEB-06 and WEB-07 |
| EP3 Core Data and Ledger | Jakub | ☐ Update UC-EP3 with minting and audit |
| EP4 AI Valuation and Committee | Adam | ☐ Update UC-EP4 with AI-06 and GRN-03 |
| EP5 Green Mortgage Smart Incentive | Shared | ☐ New UC-EP5 covering GRN-01 to GRN-05 |

---

## Definition of done

A story is done when:

- Its done-when check passes.
- It has at least one success test and one failure test.
- It is merged to `main` through a pull request reviewed by one teammate, after the owner has explained it to the reviewer.
- Its wireframe and design still match what was built.
- The README and run instructions are updated if anything changed.
- Anything incomplete is listed in the known issues.
- The owner can explain the design, code and tests in the individual interview.

---

## Sprint 2 package

- Sprint backlog (this document)
- A use case for each feature
- For each story: wireframe, test case, design if appropriate
- Sprint retrospective (Word document)
- Code implementation, without secrets or dependency folders
