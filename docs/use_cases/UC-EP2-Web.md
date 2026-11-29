# Use Case UC-EP2: Staff Member Reviews Applications in the Web Portal

| | |
|---|---|
| **Feature** | EP2 Web Staff Portal |
| **Owner** | Victor Obiejesi |
| **Stories covered** | WEB-01, WEB-02, WEB-03, WEB-04, WEB-05, WEB-06, WEB-09 |
| **Primary actor** | Broker or Underwriter |
| **Other actors** | Firebase Auth (system), AL-Core (system), AL-AI Engine (system, reached through Core), Hardhat ledger (system, reached through Core) |
| **Wireframes** | `docs/wireframes/web/`: 1a Sign In, 2a and 2b Origination Pipeline, 3a and 3b Loan File and Collateral Dossier. Audit Console and Stress Test: wireframes to be added |

## Goal

A staff member logs in and reviews the loan applications their role allows them to see, including each application's property details. They can also read the AI committee's reasoning, simulate an interest-rate shock, and reply to borrower messages.

## Preconditions

- The Firebase emulators, Core and the web app are running.
- The staff member has a broker or underwriter account (created by the seed script).
- Applications exist, created through Mobile or the seed script.
- For the AI sections and the stress test: the AI service is running, and the application has been valued. An application still at `Applied` has no AI report yet.

## Trigger

The staff member opens the web portal.

## Main flow

1. The staff member opens the landing page and chooses to log in.
2. They enter their email and password. Web signs them in with Firebase Auth. **(WEB-01)**
3. Web opens the Origination Pipeline. **(WEB-01)**
4. Web asks Core for the applications list, sending the login token. **(WEB-02)**
5. Core returns only the applications this role may see. A broker receives only the applications assigned to them, and an underwriter receives all applications. **(WEB-03)**
6. Web shows each application's id, requested amount and status in a table. **(WEB-02)** From Sprint 2 the table also shows the model-based LTV and the created date, and brokers see a message marker (see the extended flow).
7. The staff member clicks an application.
8. Web opens the Loan Dossier and asks Core for that application, then for its property. **(WEB-04)**
9. Web shows the borrower and loan details and the property details. **(WEB-04)**
10. The staff member logs out from the sidebar.

## Extended flow (Sprint 2 and 3)

These steps continue from step 9 and can be done in any order before the staff member logs out.

**Dossier and AI report (WEB-04, WEB-05)**

- E1. Web also asks Core for the saved valuation, agent report, committee decision and loan note, and shows what exists. Anything not yet created is shown as "Not valued yet".
- E2. The dossier compares the asking price with the model value (euro and percentage gap, and whether the price falls inside the model range) and shows the model-based LTV.
- E3. The dossier shows the affordability breakdown: stressed and base repayment, debt-to-gross-income, income multiple, deposit position, surplus and funding gap, with flags where income or living costs were assumed.
- E4. The dossier shows the committee's advisory decision and, before approval, the provisional Green Mortgage proposal. After approval it shows the final APR and why the discount was or was not applied.
- E5. For a minted loan the dossier shows the loan note, and the staff member can verify it against the ledger. Web shows whether the saved decision is unchanged, whether the audit record matches the chain, and which fields changed.
- E6. The staff member opens the Audit Console from the dossier. It shows the decision trail (application, AI run, committee, underwriter, ledger), each agent's recommendation against the final decision, and each agent's reasoning, flags and assumptions, with the raw saved output available. If Core stored them, it also shows the credit memo, evidence and generation trail.

**Stress test (WEB-06)**

- E7. The staff member opens the stress test from the pipeline (all active applications) or from one dossier.
- E8. They choose a rate shock from +100 to +300 basis points. Web sends the absolute scenario rate (the 4% baseline plus the shock) to Core for each application.
- E9. Web shows the baseline against the scenario: monthly repayment, debt-to-gross-income, surplus and recommendation. For the portfolio it also shows the total extra repayments and how many recommendations changed, worsened or tipped to Decline.

**Messages (WEB-09)**

- E10. A broker sees "New message" on any application where the borrower sent the last message, and "Replied" where the broker did. Applications waiting on a reply are listed first. The pipeline checks for new messages every 10 seconds, so the marker updates without a reload.

## Alternative flows

| At step | Condition | What happens |
|---|---|---|
| 2 | Wrong email or password | Firebase rejects the login and Web shows an error. The staff member stays on the login page |
| 3 to 9 | The staff member is not logged in, or the login has expired | Core returns 401 and Web sends them back to the login page |
| 5 | No applications are visible to this role | Web shows "No applications yet" |
| 8 | A broker opens an application that isn't assigned to them, for example through a typed link | Core returns 403 and Web shows an error instead of the dossier |
| 8 | The application doesn't exist | Core returns 404 and Web shows an error |
| E1 | The application has not been valued | Web shows a notice that no AI valuation has run, and the AI sections stay empty instead of showing blank values |
| E1 | The valuation came from the fixed synthetic fixture | Web labels the result as example data, not the trained model |
| E2 to E4 | The market evidence is stale or missing | Web shows "stale" or "Unavailable" and never a bare 0% base rate |
| E3 | The regulatory check was not performed | Web shows "Not established" instead of "Outside the cap" |
| E5 | The loan note is no longer on the chain, for example after the Hardhat node restarted | Web shows "Not on chain" and explains why |
| E5 | The ledger is not running | Core returns 502 and Web shows the message inline |
| E6 | Core did not store the credit memo, evidence or generation trail | The Audit Console says they are not stored with the report |
| E6 | An agent saved no recommendation | The consensus table shows "No recommendation saved" for that agent |
| E7 | A borrower opens the stress test | Web shows that it is for staff only |
| E8 | The stress test fails for one application, for example the AI is unreachable (502) | That row shows the error and the rest of the portfolio still runs |

## Postconditions

- The staff member has seen only the applications and properties their role permits.
- Nothing has been changed. Approving or declining is Sprint 2 (WEB-07).
- Stress tests and ledger verification are read-only. Nothing is saved, and no application status or approved rate changes.

## Business rules

- Web does not filter applications itself. It shows exactly what Core returns, so a broker's browser never receives another broker's cases.
- Staff accounts are not created from the web sign-up page in Sprint 1. They come from the seed script.
- The AI report and recommendation are shown in Sprint 2 (WEB-05).
- All AI output is advisory. Every screen that shows it says that human underwriting review is required.
- The valuation is a trained listing-price proxy, not a formal appraisal. LTV is labelled "model-based" because it is not independently verified.
- A missing or stale value is shown as missing or stale. A zero is only shown when it is a real result.
- The dossier holds the figures and the decision. The Audit Console holds the reasoning, consensus and trail, so the two pages do not repeat each other.
- Web displays what Core stored from the AI report. It does not call the AI service directly.
- The stress test changes the interest rate only. The scenario rate sent to Core is absolute (for a +200 bps shock, 6%), and the baseline is the illustrative 4%, not a saved loan rate. A market-downturn scenario is not available.
- The portfolio stress test covers applications in `AI_Deliberated`, `Underwriter_Approved` and `Funded`. It makes one Core request per application, as Core has no batch route.
- Brokers see only their own applications in the pipeline and in the portfolio stress test. A borrower cannot use the stress test.
- Messages follow Core's rule: `lastMessageRole` of `borrower` means the broker owes a reply. Opening a thread does not clear the marker, only a broker reply does.

## Test cases

| ID | Story | Steps | Expected result |
|---|---|---|---|
| TC-WEB-01 | WEB-01 | Log in as `broker1@al.test` / `password123` | The pipeline opens |
| TC-WEB-02 | WEB-01 | Log in with a wrong password | An error is shown, the login page stays open |
| TC-WEB-03 | WEB-02 | Log in as `underwriter1@al.test` | The pipeline lists `app_seed_1`, `app_seed_2` and `app_seed_3` with amount and status |
| TC-WEB-04 | WEB-03 | Log in as `broker1@al.test` | The pipeline lists only `app_seed_1` and `app_seed_3` |
| TC-WEB-05 | WEB-03 | Log in as `broker2@al.test` | The pipeline lists only `app_seed_2` |
| TC-WEB-06 | WEB-04 | As the underwriter, click `app_seed_1` | The dossier shows the loan details and the Cork property |
| TC-WEB-07 | WEB-04 | As `broker2`, go to `/loan-dossier/app_seed_1` directly | An error is shown, not the dossier |
| TC-WEB-08 | WEB-01 | Log out, then go to `/pipeline` | The login page is shown |
| TC-WEB-09 | WEB-05 | Open the dossier of a valued application | The asking-versus-model gap, range chart, affordability breakdown, committee decision and advisory notice are shown |
| TC-WEB-10 | WEB-05 | Open the dossier of an application that has not been valued, for example `app_seed_2` in the default seed | A "no AI valuation yet" notice is shown, with no crash |
| TC-WEB-11 | WEB-05 | With stale ECB evidence, open the Audit Console for a valued application | The market panel shows the rate as stale, not "0%" |
| TC-WEB-12 | WEB-05 | Open the Audit Console from a valued dossier | The decision trail, consensus table and each agent's reasoning are shown, and the raw output can be expanded |
| TC-WEB-13 | WEB-04 | As the underwriter, open a minted application and choose "Verify against ledger" | A match result is shown. After restarting the Hardhat node, "Not on chain" is shown |
| TC-WEB-14 | WEB-06 | As the underwriter, open the portfolio stress test and run +200 bps | Each active application shows a higher repayment, and the scenario rate sent is 6% |
| TC-WEB-15 | WEB-06 | Open `/stress-test/app_seed_1` and run +300 bps | Baseline and scenario are shown side by side, and nothing is saved or changed |
| TC-WEB-16 | WEB-06 | As `broker1`, open the portfolio stress test | Only `broker1`'s applications are listed |
| TC-WEB-17 | WEB-09 | As a borrower, send a message on an application, then log in as its broker | The pipeline shows "New message" and lists that application first. After the broker replies, "Replied" is shown |
| TC-WEB-18 | GRN-05 | As the underwriter, approve a B3 application that has a certificate reference, with "BER certificate checked" ticked | The result and the dossier show base APR 4.00%, discount 0.25% and final APR 3.75%, with "Green Mortgage discount applied." |
| TC-WEB-19 | GRN-05 | Approve an eligible application without ticking the box | The dossier shows discount 0.00%, final APR 4.00% and "No discount: the underwriter did not confirm the BER certificate." |
| TC-WEB-20 | GRN-05 | Approve an application with a BER grade below B3, or with no certificate reference | The dossier shows discount 0.00% and the matching reason (grade below the cut-off, or no certificate on file) |
| TC-WEB-21 | GRN-05 | Open the dossier of an `AI_Deliberated` application | The Green Mortgage proposal is shown as illustrative, and the page says the final APR is set on approval |

Run `npm run seed` in `services/core` before testing. To test the AI sections, start the AI service as described in the AI README, and value an application first.