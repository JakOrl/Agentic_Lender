# Use Case UC-EP5: Propose a Green Mortgage APR

| | |
|---|---|
| **Owner** | Adam O'Neill, AI portion of the shared Green Mortgage feature |
| **Stories covered** | GRN-01 and GRN-03 (AI), GRN-04 and GRN-06 (Core), GRN-02 and GRN-05 (Mobile). GRN-05 Web part to be added by Victor |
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