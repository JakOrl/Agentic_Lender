# AL-AI Engine Contract

**Owner:** Adam
**Schema version:** `1.0.0`
**Status:** Sprint 1 implementation merged; B3 update merged 6 November 2026
**Consumers:** AL-Core directly; AL-Mobile and AL-Web indirectly through Core

This contract uses the camelCase field names and grouped agent-report structure
defined in `firestore-schema.md` and `api-contract.md`. Default output is a
trained listing-price proxy and advisory prototype checks; the explicit
fixture remains synthetic. Human underwriting authority is unchanged.

## Service endpoints

### `GET /health`

Returns service status, service/schema versions and current execution mode.

### `POST /valuate`

- Request content type: `application/json`
- Default model mode validates the request and returns a complete report
- Explicit fixture mode: any JSON object returns the reviewed fixture
- Non-JSON content: `415`
- JSON value that is not an object: `400`
- Invalid model contract fields: `422`
- Body above 64 KiB: `413`; unavailable model or failed report: `503`, no valuation

AL-Core is the only production consumer. Mobile and Web call Core endpoints.

## Request

```json
{
  "schemaVersion": "1.0.0",
  "requestId": "valuation-request-synthetic-001",
  "applicationId": "app_synthetic_001",
  "property": {
    "propertyId": "prop_synthetic_001",
    "county": "Cork",
    "sizeSqm": 112,
    "bedrooms": 3,
    "propertyType": "house",
    "berRating": "B2",
    "askingPrice": 410000
  },
  "application": {
    "requestedAmount": 328000,
    "termYears": 30,
    "grossAnnualIncome": 96000,
    "existingDebt": 350,
    "deposit": 82000
  }
}
```

All money values are plain EUR numbers. Applicant identity is represented only
by Core-owned identifiers; names, emails, uploaded documents and authentication
tokens must not be sent to the AI service.

## Response

The response contains three Core-persistable sections:

1. `valuation` maps to `ValuationResult`.
2. `agentReport` maps to the single grouped `AgentReport` document.
3. `committeeDecision` maps to `CommitteeDecision`.

Top-level fields also include `schemaVersion`, `responseId`, `generatedAt`,
`mode` and a visible `disclaimer`.

## `valuation`

| Field | Type | Meaning |
|---|---:|---|
| `valuationId` | string | AI/Core trace identifier |
| `propertyId` | string | Core property reference |
| `estimatedValue` | number | Model point estimate in EUR |
| `confidenceRange` | two-number array | Lower and upper EUR bounds |
| `modelVersion` | string | Immutable model/fixture version |
| `predictionStatus` | string | `model_generated_listing_price_proxy` or fixture `synthetic_not_model_generated` |
| `confidenceScore` | number | Model-mode 0 sentinel, with `confidenceScoreAvailable: false` |
| `limitations` | string array | Caveats clients must preserve |
| `createdAt` | ISO 8601 UTC string | Creation time |

## `agentReport`

One object contains all four required agent sections:

- `affordability`
- `valuation`
- `marketResearcher`
- `underwritingStrategist`

It also contains `reportId`, `applicationId` and `createdAt`.

Each section carries structured metrics, a recommendation/summary, visible
assumptions and/or risk flags. Missing or failed evidence must remain visible;
Core must never treat an absent report as approval.

### Provisional Green Mortgage fields (GRN-03)

In model mode, `agentReport.underwritingStrategist` contains:

| Field | Type | Meaning |
|---|---|---|
| `greenMortgageEligibleProvisional` | boolean | True for A1, A2, A3, B1, B2 or B3, subject to BER proof checks |
| `baselineApr` | number | Normal illustrative APR, currently 4.0 percent; also used for the base repayment |
| `proposedGreenDiscountBasisPoints` | number | 25 for an eligible grade, otherwise 0; 25 basis points equals 0.25 percentage points |
| `illustrativeDiscountedApr` | number | `baselineApr - proposedGreenDiscountBasisPoints / 100`, rounded to two decimals |
| `aprIsIllustrative` | boolean | Always true while the baseline uses the prototype assumption |
| `greenDiscountApplied` | boolean | Always false; the AI does not approve or apply a final APR |
| `greenMortgagePolicyNote` | string | Cutoff, proof-verification and illustrative-APR explanation |

For B3 the proposal is 4.0 -> 3.75; for C1 it is 4.0 -> 4.0. Missing or invalid
BER returns 422, not a guessed eligible/ineligible result. The normal request
shape is unchanged: client-supplied APR or proof-confirmation fields are ignored.
The proposal is calculated fresh from the baseline and does not change the
affordability calculations, input application, or saved state. Eligibility can
be true for a declined application; it does not override the recommendation.
Core owns proof verification and the final applied rate through GRN-04.

## `committeeDecision`

| Field | Type | Meaning |
|---|---:|---|
| `decisionId` | string | Decision trace identifier |
| `applicationId` | string | Core application reference |
| `decision` | enum | `Approve`, `Conditionally_Approve`, or `Decline` |
| `reasoningSummary` | string | Evidence-based human-readable explanation |
| `conditions` | object array | Each object has `type` and `description` |
| `humanReviewRequired` | boolean | Must remain `true` |
| `createdAt` | ISO 8601 UTC string | Creation time |

The committee value is an AI recommendation. Only an authenticated underwriter
using AL-Core can authorise a lifecycle transition or later loan-note mint.
Since the 9 November 2026 follow-up, model mode returns all three values.
`Decline` takes precedence when affordability fails or model-based LTV exceeds
90%. `Conditionally_Approve` identifies remaining affordability flags, funding
gaps, asking-price concerns or inputs outside the training filters. `Approve`
means those prototype checks pass. The full rule is in
[the AI README](../../services/ai/README.md#recommendation-rule-ai-07).

Every outcome retains human verification requirements in `conditions`. `Approve`
does not verify evidence: illustrative income/cost assumptions and unavailable
market evidence remain flagged, and BER discounts remain unapplied.

## Core mapping

- Core calls AI and verifies HTTP/schema success.
- Core stores the three sections using the existing Firestore entity shapes.
- Core changes `LoanApplication.status` to `AI_Deliberated` only after the full
  response has been validated and stored.
- Core owns the read endpoints used by Mobile/Web; the additional AI-result
  read routes are Sprint 2 integration work.
- Core owns authentication, role access, audit hashing and all ledger actions.

## Compatibility rules

- Consumers may ignore unknown optional fields but must not rename existing
  fields locally.
- Additive optional fields are compatible within major version 1.
- Removing fields, changing types/units or redefining enums requires a new major
  schema version and coordinated client changes.
- Money values are EUR numbers, ratios are decimal values, timestamps are UTC.
- Prompt text, retrieved web content and model output are untrusted data.

## Week 2 additions and consumer handoff

- `/health.mode`: `model_demo`, `synthetic_fixture` or `unavailable`; adds `configuredMode`, `modelReady`, `fallbackActive`, `reason`. Default missing/corrupt models return 503. Opt-in startup fallback adds response `fallbackReason`; inference failures never become fixtures.
- Request identifiers are nonempty strings up to 128 characters. Required property strings: county, house/apartment `propertyType`, BER grade from the accepted list in `api-contract.md`; unrecognised values are rejected. Numeric validation follows Core: finite positive floor area and asking price; finite whole bedrooms, 0 or more. Training filters do not impose API ceilings. Inputs outside the saved model's original training filters carry a limitation.
- Application validation follows Core: finite positive loan and gross annual income; finite positive whole-year term; finite nonnegative monthly debt and deposit. No additional prototype ceilings apply. Boolean, string and nonfinite numeric values are invalid; supported county is checked against the model. If derived calculations cannot be represented as finite JSON numbers, the service returns 503 without a report.
- Optional `netMonthlyIncome` and `monthlyLivingCosts`: finite nonnegative EUR/month; net cannot exceed gross monthly income. Unknown fields are discarded. Use pseudonymous IDs, never identity/documents.
- Model output adds `requestId`, `workflowVersion` and ordered `workflowTrace`. GRN-03 uses `workflowVersion: "python-components-1.2.0"`; schema version 1.0.0 and existing response field types are unchanged. Valuation adds `confidenceScoreAvailable`, `nominalIntervalCoverage` and `intervalMethod`. The interval is a separate-calibration residual range, not per-property confidence.
- Existing `verifiedLtv` is an unverified model-based ratio. `withinRegulatoryCap: false` with `regulatoryCheckPerformed: false` means eligibility was not established. `withinPrototypeIncomeCap` records the local heuristic separately. Affordability adds assumption, deposit/funding and stressed-ratio fields.
- Zero `centralBankBaseRate` and `approvalLikelihood` are unavailable sentinels with `baseRateAvailable: false` and `approvalLikelihoodAvailable: false`. Market `evidenceStatus` is `placeholder_not_sourced`; no sourced rates are claimed. Clients must preserve flags and limitations.
- Strategy includes `fundingGap` and the GRN-03 fields above. The agreed cutoff is B3 or better (A1, A2, A3, B1, B2, B3). The normal and adjusted APRs are illustrative proposals; eligibility still requires BER proof verification. `greenDiscountApplied` stays false and a `ber_verification` condition is returned. Core/underwriter final APR application remains GRN-04 work. All decisions are advisory with `humanReviewRequired: true`.
- Core persistence/status integration passed isolated local real-model checks on 5 November 2026. Core performs the writes and state transition; AI does not update application state. Existing names/types and schema version 1.0.0 are retained. Review any later contract changes with the Core owner before merge.
