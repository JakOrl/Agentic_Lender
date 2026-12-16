# AL (Agentic Lender) - Sprint 3 Backlog

**Sprint:** 3 of 3, Mon 16 Nov to Sun 29 Nov 2026 (two weeks)
**Planned at:** Sprint 3 planning, Mon 16 Nov 2026
**Feature stop:** Wed 25 Nov. Testing and retrospective Thu 26 and Fri 27. Zip check Sat 28.
**Submission:** Sun 29 Nov 2026, 23:59

| Member | Subsystem |
|---|---|
| Jakub Orlowski (group leader) | AL-Core and Ledger |
| Adam O'Neill | AL-AI Engine |
| Victor Obiejesi | AL-Web |
| Luka Puskaric | AL-Mobile |

---

## Sprint goal

Turn the Sprint 2 prototype into a release candidate. An auditor can check a minted loan against its blockchain hash, and staff can export a case summary and test a rate change. Borrowers and their assigned broker can message each other, and borrowers can send feedback. The team can start the whole system from the README, and the Green Mortgage discount is proven by tests and one full run from mobile to web to the ledger.

No rewrites and no new subsystems. Anything not working by Wed 25 Nov goes in the known-fault register.

---

## Changes from the product backlog

| Change | Why |
|---|---|
| MOB-07 (test payment) removed | The team decided not to build payments. It will be listed under future work in the final report |
| WEB-09 added: the broker side of messaging | MOB-06 needs someone to reply to the borrower |
| COR-07 and WEB-06 carried over from Sprint 2 | Not finished in Sprint 2 |

---

## Sprint 2 retrospective actions

| Problem | Action |
|---|---|
| Starting late | Everyone merges a PR by Fri 20 Nov. Core routes others need are merged by Wed 18 Nov |
| Merging after the freeze | Only fixes for logged faults are merged after Wed 25 Nov |
| Docs fell behind | Each PR updates its README, use case and test cases, or it isn't merged |
| System not run before submission | Full runs from a fresh `main` on Fri 20 and Thu 26 Nov |

---

## Stories

Priority: P0 is needed for the final demo, P1 is useful, P2 can be dropped.

| ID | Story | Owner | Priority | Done when |
|---|---|---|---|---|
| MOB-06 | As a borrower, I can contact my assigned broker. | Luka | P2 | The borrower sends a message from an application and sees the thread with the broker's replies. Only the borrower, the assigned broker and underwriters can read it |
| MOB-08 | As a borrower, I can send a support request or feedback. | Luka | P2 | Core saves the message and the app shows a confirmation |
| WEB-06 | As a manager, I can test a change in interest rates. (carried over) | Victor | P1 | A rate entered on the audit console shows the new repayment and affordability next to the original. Nothing is saved |
| WEB-08 | As a staff member, I can export a case summary. | Victor | P1 | One button gives a printable page (saved as PDF from the browser) with the application, property, valuation, AI report, decisions, APR breakdown and, once minted, the token id and audit check result |
| WEB-09 | As an assigned broker, I can message the borrower. (new) | Victor | P2 | The dossier has a messages panel where the assigned broker reads the borrower's messages and replies. Underwriters can read the thread. Other brokers can't see it. New messages show on the pipeline |
| COR-07 | As an auditor, I can check the saved decision against its blockchain hash. (carried over) | Jakub | P0 | `GET /applications/:id/audit/verify` rebuilds the audit payload from Firestore and compares its hash with the AuditRecord and the loan note on-chain. Returns `{ match: true }`, or `{ match: false }` with the fields that differ |
| COR-08 | As the team, we can run the full system locally. | Jakub | P0 | A fresh clone starts from the root README alone: emulators, seed, Hardhat, AI, Core on 5000, Web and Mobile. Every service has an `.env.example` |
| AI-09 | As the team, we can test two cloud models and one local model. | Adam | P1 | Gemini, Groq and Ollama return the same format, recorded in a comparison table. A failing provider falls back in a controlled way and says so in `aiRun`. No keys in Git |
| GRN-06 | As the team, we test that the discount is applied correctly. | Jakub | P0 | Tests cover eligible, ineligible, missing certificate, not confirmed and a repeated approval or mint. One full manual run is recorded from mobile to mint, with the APR shown on both apps |

**If time runs short,** drop in this order: the close-loan route, MOB-06 with WEB-09, WEB-06. Never drop COR-07, COR-08, GRN-06 or WEB-08.

---

## Messaging (MOB-06 and WEB-09)

One feature over three subsystems, so it's agreed once here.

- **Core (Jakub):** `GET` and `POST /applications/:id/messages`. Each message has `senderId`, `senderRole`, `text` and `createdAt`. The borrower who owns the application and the assigned broker can read and send. Underwriters can read. Anyone else gets 403. Merged by Wed 18 Nov.
- **Mobile (Luka):** a thread screen opened from the application, with a send box.
- **Web (Victor):** a messages panel on the dossier for the assigned broker, with the thread oldest first, a reply box and a refresh button. Underwriters see it read-only. A marker on the pipeline shows applications with messages from the borrower since the broker last replied.

---

## Team decisions needed today

| Decision | Suggested answer |
|---|---|
| Who can see messages | The borrower who owns it and the assigned broker read and send. Underwriters read only |
| Live updates for messages | No. A refresh button, or reload on opening the screen |
| Export format | A print-styled page saved as PDF from the browser. No PDF library |
| What happens to feedback | Stored only. No portal screen for it |
| AI mode for the demo | Fixture mode as the README default, model mode shown if it works on the day |
| Build `Closed` | Only if everything else is done by Mon 23 Nov |

---

## Timeline

| Dates | Focus |
|---|---|
| Mon 16 to Wed 18 Nov | Decisions. Core feedback and messages routes merged. Screens started with fake data. Role clean-up on web |
| Thu 19 to Sun 22 Nov | Verify route, MOB-06, WEB-09, WEB-08, WEB-06. **First full run Fri 20** |
| Mon 23 to Wed 25 Nov | GRN-06, hardening, use cases and test cases. **Feature stop Wed 25** |
| Thu 26 to Fri 27 Nov | **Second full run Thu 26.** Fix or log faults. Retrospective |
| Sat 28 to Sun 29 Nov | Build the zip, extract it into a new folder and run it from the README. Submit |

---

## To do per person

### Jakub (Core and Ledger)
- [x] `POST /feedback` (Tue 17)
- [x] Messages routes (Wed 18)
- [x] COR-07 verify route (Fri 20)
- [x] COR-08: root README rewrite, `.env.example` for every service, `LEDGER_` settings, fix `firebase/README.md` and `architecture.md`
- [x] GRN-06 tests and the recorded full run
- [x] Firestore rules check
- [ ] Pending-mint fix, moved to future work (KF-01)
- [x] UC-EP3 updated with minting, audit verify and setup
- [x] Close-loan route (done 14 Dec, KF-03)
- [x] Retrospective, zip and submission

### Victor (Web)
- [x] Hide the mint button and "Add Staff Member" link from brokers
- [x] WEB-06 rate test (built as its own Stress Test page)
- [x] WEB-09 broker messages panel and pipeline marker
- [x] WEB-08 export page
- [x] Audit check badge on the dossier, using COR-07
- [x] GRN-05 real run with Luka
- [ ] Wireframes for WEB-06, WEB-08 and the messages panel
- [ ] UC-EP2 updated with Sprint 2 and Sprint 3 test cases

### Luka (Mobile)
- [x] MOB-08 support and feedback screen
- [x] MOB-06 message thread screen
- [x] GRN-05 real run with Victor
- [ ] Run TC-MOB-15 to 22 and fill in the placeholders in the Sprint 2 evidence file
- [x] Wireframes for MOB-06 and MOB-08
- [x] UC-EP1 updated, with test cases and at least one new unit test

### Adam (AI)
- [x] AI-09 provider comparison run and table
- [ ] Controlled fallback when a provider fails, with tests
- [x] Create and keep `docs/team_documentation/Known_Faults.md`
- [ ] Lead the full runs on Fri 20 and Thu 26
- [x] UC-EP4 updated with AI-09
- [x] UC-EP5 extended to cover GRN-01 to GRN-06, with everyone's parts

---

## Deliverables checklist

| ID | Wireframe | Test case | Design |
|---|---|---|---|
| MOB-06 | ☐ Message thread screen | ☐ | ☐ |
| MOB-08 | ☐ Support and feedback screen | ☐ | ☐ |
| WEB-06 | ☐ Rate input with before and after | ☐ | ☐ |
| WEB-08 | ☐ Export layout | ☐ | ☐ |
| WEB-09 | ☐ Dossier with messages panel | ☐ | ☐ |
| COR-07 | n/a | ☐ | ☐ Hash contents and check |
| COR-08 | n/a | ☐ Fresh-clone run | ☐ Service start order |
| AI-09 | n/a | ☐ | ☐ Provider comparison and fallback |
| GRN-06 | n/a | ☐ | n/a |

---

## Definition of done

- Its done-when check passes, with at least one success and one failure test.
- Merged to `main` by Wed 25 Nov through a reviewed PR, after the owner explains it to the reviewer.
- Wireframe, design, README, use case and test cases match what was built.
- It worked in the Thu 26 Nov full run, or its fault is in the known-fault register.
- The owner can explain it in the individual interview.

## Sprint 3 package

Sprint backlog, use cases, wireframes, test cases and designs per story, the retrospective (Word), the known-fault register, and the code without secrets, dependency folders or build output.

## After this sprint

Final code Sun 20 Dec (features frozen Fri 11 Dec). Final report Sun 3 Jan. Presentation Mon 4 Jan.
