# Use Case UC-EP5: Propose a Green Mortgage APR

| | |
|---|---|
| **Owner** | Adam O'Neill, AI portion of the shared Green Mortgage feature |
| **Stories covered** | GRN-01 and GRN-03 (AI), GRN-04 and GRN-06 (Core), GRN-02 and GRN-05 (Mobile and Web) |
| **Primary actor** | AL-Core |
| **Other actor** | Underwriter, responsible for proof verification and final approval |
| **Wireframe** | n/a for this backend flow |

## Goal

Core receives an eligible/ineligible result, normal APR, proposed discount and
adjusted APR. The AI provides a proposal for human review. Capturing the BER
certificate reference, applying the final rate and displaying it are the
GRN-02/04/05 handoffs.

## Preconditions

- Core has checked the borrower, property and application.
- The AI service is running in model mode with the trained model available.
- The agreed cutoff is B3 or better: A1, A2, A3, B1, B2 and B3.

## Main flow

1. Core sends the normal `POST /valuate` request, including `berRating`.
2. The AI validates the request. Unsupported or missing grades are rejected.
3. The strategist checks the grade against the agreed eligible set.
4. It uses the same illustrative 4% baseline as the affordability calculation.
   An eligible grade gets a proposed 25-basis-point reduction; other valid grades
   get zero. The proposal is calculated fresh from the baseline.
5. The response includes the fields below in `agentReport.underwritingStrategist`.
   It keeps human review and the BER-verification condition.
6. Core receives the proposal as part of the ordinary grouped AI report. The
   underwriter proof check and final APR application remain GRN-04 work.

## Result examples

| Field | B3 | C1 |
|---|---:|---:|
| `greenMortgageEligibleProvisional` | true | false |
| `baselineApr` | 4.0 | 4.0 |
| `proposedGreenDiscountBasisPoints` | 25 | 0 |
| `illustrativeDiscountedApr` | 3.75 | 4.0 |
| `aprIsIllustrative` | true | true |
| `greenDiscountApplied` | false | false |

APRs are percentages. A 25-basis-point reduction means 0.25 percentage points.
These APRs are prototype assumptions; Core must establish the final approved
rate. A green-eligible property can still receive a Decline recommendation.

## Alternative flows and postconditions

- **C1 through G:** return a valid ineligible result, zero discount and the
  unchanged 4% illustrative APR.
- **Missing/invalid BER:** return 422 with no valuation or green proposal.
- **Unavailable model or failed calculation:** return 503 with no partial result.
- **Repeated request or client-supplied APR/proof flags:** calculate from the
  baseline again; extra client fields do not apply or compound a discount.
- **Success:** repayments, the input application and its status remain unchanged
  by the proposal. The AI never writes to the database; Core owns persistence.

## Design and tests

The strategist derives eligibility from the validated grade, converts basis
points to percentage points, and subtracts once from the shared baseline APR.
It only adds response fields; the request and schema version stay unchanged.
See [the AI contract](../../shared/contracts/ai-schema.md#provisional-green-mortgage-fields-grn-03).

| Case | Evidence |
|---|---|
| Eligible and ineligible grades, including the B3/C1 boundary | All 15 accepted grades in [committee tests](../../services/ai/tests/test_committee.py), plus real-model API cases |
| Invalid or missing grade | [API tests](../../services/ai/tests/test_week2_api.py) expect 422 without a proposal |
| Proposal remains unapplied | APR checks across Approve, Conditionally_Approve and Decline; human review and BER conditions remain |
| Repeated request and client flags | Committee tests confirm 4.0 -> 3.75 each time, never a second reduction |
| No repayment or application mutation | Committee tests compare eligible/ineligible affordability results and preserve the original request, status and application flag |

Run the full 52-test suite using [the AI README](../../services/ai/README.md#run).
Core proof verification, final-rate application and screen integration require
their own integration checks when those handoffs are connected.


---

## Core part: apply the discount and store the final APR (GRN-04, GRN-06)

**Owner:** Jakub Orlowski
**Primary actor:** Underwriter (through AL-Web)
**Other actors:** AL-Core, Ledger

### Preconditions

- The application is `AI_Deliberated`, and the AI proposal above is saved with it.
- The property may have a `berCertificateRef` from the borrower (GRN-02).

### Main flow

1. The underwriter checks the BER certificate and approves on Web, ticking "BER certificate checked".
2. Core moves the application to `Underwriter_Approved` and, in the same step, works out the APR from the AI's `baselineApr`.
3. Core takes off 25 basis points only if all three are true: the AI marked the grade eligible, the property has a certificate reference, and the underwriter confirmed it.
4. Core saves `baseApr`, `discountBasisPoints`, `finalApr` and `greenDiscountReason` on the application.
5. When the underwriter mints, the loan note is minted on-chain with `finalApr` in basis points, and the same values are saved on the LoanNote (COR-06).
6. Web and Mobile read the final APR and the reason from Core (GRN-05).

### Alternative flows

| At step | Condition | What happens |
|---|---|---|
| 3 | Grade outside A1 to B3 | No discount. Reason `ber_not_eligible`. APR 4.00 |
| 3 | No certificate reference | No discount. Reason `no_certificate` |
| 3 | Underwriter didn't tick the box | No discount. Reason `not_confirmed` |
| 1 | Underwriter declines | No APR is stored |
| 1 | Application already approved | Core returns 409. The first APR is kept, so the discount can't be applied twice |
| 5 | Mint again | Core returns 409. The ledger isn't called |

### Postconditions

- **Success:** the final APR is stored once, on the application and the loan note, and can be checked against the blockchain (COR-07).
- **Failure:** the application keeps its previous status and no APR changes.

### Tests (GRN-06)

| Case | Where |
|---|---|
| Eligible, certificate, confirmed gives 3.75 | `services/core/tests/applications.test.js`, `greenDiscount.test.js` |
| Ineligible grade, no certificate, not confirmed give 4.00 with the right reason | Same files |
| Approving twice gets 409 and keeps the first APR | `applications.test.js` |
| No discount mints at 400 basis points, discount mints at 375 | `services/core/tests/mint.test.js` |
| Minting twice gets 409 | `mint.test.js` |
| Full run from Mobile to mint, APR shown on both apps | Manual, recorded at the Sprint 3 team run |


---

## Mobile part: certificate field and APR breakdown (GRN-02, GRN-05)

**Owner:** Luka Puskaric
**Primary actor:** Borrower
**Other actors:** AL-Core. The underwriter approves on AL-Web.
**Full use case and test cases:** [UC-EP1-Mobile.md](UC-EP1-Mobile.md)

### Preconditions

- The borrower is logged in on the app, and Core and the emulators are running.
- For the APR breakdown, an underwriter has approved the application (GRN-04), so Core has saved the APR on it.

### Main flow

1. On the property form the borrower picks a BER rating (A1 to G) and can enter a BER certificate number. **(GRN-02)**
2. The app checks the certificate number. It must be 1 to 30 letters or numbers. If it isn't, the app shows a message and sends nothing. **(GRN-02)**
3. The app sends `berRating` and `berCertificateRef` with `POST /properties`. Core checks the same rule and stores both on the property. An empty certificate is stored as `null`. **(GRN-02)**
4. After the underwriter approves, Core saves `baseApr`, `discountBasisPoints`, `finalApr` and `greenDiscountReason` on the application (GRN-04).
5. For an application that is `Underwriter_Approved` or `Funded`, the My applications card reads `GET /applications/{id}` and shows the base APR, the green discount (`discountBasisPoints` divided by 100) and the final APR. **(GRN-05)**
6. When the discount is 0, the card says "No green discount applied." and shows Core's `greenDiscountReason` under it. **(GRN-05)**

The app never works out eligibility, the discount or the APR. It only shows what Core returns. The AI's provisional proposal (GRN-03) is for the underwriter and the borrower doesn't see it.

### Alternative flows

| At step | Condition | What happens |
|---|---|---|
| 2 | The certificate number has symbols or is over 30 characters | The app shows "Certificate number must be 1 to 30 letters or numbers" and sends nothing |
| 3 | The certificate number is left empty | The property is saved and `berCertificateRef` is `null`. Core then gives no discount, with the reason `no_certificate` |
| 3 | Core returns 400 | The app shows Core's own error message |
| 5 | The application is `Applied`, `AI_Deliberated` or `Declined` | The card shows no APR section |
| 5 | The detail call fails for one application | That card shows "Rate not available yet" and the rest of the list still loads |
| 6 | Core's reason is a code such as `ber_not_eligible`, `no_certificate` or `not_confirmed` | The app shows the code exactly as Core sends it. Plain-English wording for these codes is a known gap |

### Postconditions

- **Success:** the certificate reference is stored on the property, and an approved borrower sees the base APR, the discount and the final APR that Core saved.
- **Failure:** nothing is sent for an invalid certificate, and a failed APR lookup affects only that card.

### Tests

| Case | Test case in UC-EP1-Mobile.md | Evidence |
|---|---|---|
| Valid certificate stored by Core | TC-MOB-18 | Firestore emulator showing `berCertificateRef` |
| Invalid certificate rejected in the app | TC-MOB-19 | Screenshot of the message, no new property |
| Empty certificate stored as `null` | TC-MOB-20 | Firestore emulator |
| Approved application with a discount | TC-MOB-21 | Card showing base 4.50%, discount -0.25%, final 4.25% |
| Approved application with no discount | TC-MOB-22 | Card showing "No green discount applied." and final 4.50% |
| Full run from Mobile to mint, APR shown on the app | Sprint 3 team run (GRN-06) | Passed 29 Nov 2026. Screenshots `GRN-06` in `docs/team_documentation/screenshots` |

TC-MOB-21 and 22 used approval data entered by hand in the Firestore emulator, with a typed sentence for the reason. They show that the screen reads and displays Core's fields. The real reason values are Core's codes, as listed in the Core part above.


---

## Web part: staff see why the APR changed (GRN-05)

**Owner:** Victor Obiejesi
**Primary actor:** Staff member (underwriter or broker, through AL-Web)
**Other actors:** AL-Core. The underwriter approves on AL-Web (GRN-04).
**Test cases:** TC-WEB-18 to TC-WEB-21 in [UC-EP2-Web.md](UC-EP2-Web.md)

### Preconditions

- The staff member is logged in, and Core and the emulators are running.
- For the final APR, an underwriter has approved the application (GRN-04), so Core has saved the APR on it. After minting, the same values are also on the loan note.
- For the provisional proposal, the application has an AI report.

### Main flow

1. On the approval screen, Web shows the "Green Proof Confirmed" box only when the AI marked the property provisionally eligible. The box shows the BER rating and the certificate reference, or "not provided". The underwriter ticks it after checking the certificate. **(GRN-04)**
2. After the decision is sent, Web shows the base APR, the discount in basis points, the final APR and the reason, all as Core returns them. **(GRN-05)**
3. Before approval, the Loan Dossier shows the AI's provisional proposal: whether the property is provisionally eligible, the illustrative base and discounted APR, the BER certificate reference and whether proof is confirmed. It says these rates are illustrative and that the final APR is set when an underwriter approves. **(GRN-05)**
4. After approval, the dossier shows the base APR, the green discount (`discountBasisPoints` divided by 100) and the final APR. Once the loan is minted it reads them from the loan note instead. **(GRN-05)**
5. Under the figures Web shows Core's `greenDiscountReason` in plain words. When the discount is 0 this says why no discount applies. **(GRN-05)**

Web never works out eligibility, the discount or the APR. It only shows what Core returns, and it labels the AI's figures as illustrative.

### Alternative flows

| At step | Condition | What happens |
|---|---|---|
| 1 | The AI did not mark the property eligible, or there is no AI report | The box is not shown |
| 2 | The caller is not an underwriter | Core returns 403 and Web shows "Only underwriters can make this decision." |
| 2 | The application is not `AI_Deliberated`, or is already approved | Core returns 409 and Web shows the error. The first APR is kept |
| 3 | The application has no AI report yet | The proposal is not shown and the page says no AI valuation has run |
| 4 | The application is `Applied` or `AI_Deliberated` | No final APR is shown. The dossier says it is set when an underwriter approves |
| 4 | The application is `Declined` | No APR section is shown |
| 5 | The reason is `applied` | Web says the Green Mortgage discount was applied |
| 5 | The reason is `ber_not_eligible`, `no_certificate` or `not_confirmed` | Web says no discount applies and gives the matching reason |
| 5 | The reason is a code Web does not know | Web shows the code as plain words |

### Postconditions

- **Success:** the staff member sees the base APR, discount and final APR that Core saved, and why. Web has not calculated or changed anything.
- **Failure:** a failed approval shows Core's error and no APR is shown or changed.

### Tests

| Case | Test case in UC-EP2-Web.md | Evidence |
|---|---|---|
| Eligible, certificate on file, box ticked | TC-WEB-18 | Dossier showing 4.00%, 0.25%, 3.75% and "applied" |
| Eligible but box not ticked | TC-WEB-19 | Dossier showing 0.00%, 4.00% and the "not confirmed" reason |
| Grade below B3, or no certificate | TC-WEB-20 | Dossier showing 0.00% and the matching reason |
| Before approval | TC-WEB-21 | Dossier showing the illustrative proposal and the "set on approval" note |