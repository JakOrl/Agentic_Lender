# AL-AI Engine Contract

**Owner:** Adam  
**Schema version:** `1.0.0`  
**Status:** Foundation synthetic fixture  
**Consumers:** AL-Core directly; AL-Mobile and AL-Web indirectly through Core

This contract uses the camelCase field names and grouped agent-report structure
defined in `firestore-schema.md` and `api-contract.md`. Current values are
synthetic integration data, not a trained valuation or real lending decision.

## Service endpoints

### `GET /health`

Returns service status, service/schema versions and current execution mode.

### `POST /valuate`

- Request content type: `application/json`
- Foundation behaviour: any JSON object returns the reviewed fixture
- Non-JSON content: `415`
- JSON value that is not an object: `400`
- Later-sprint invalid contract fields: `422`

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
| `estimatedValue` | number | Midpoint estimate in EUR |
| `confidenceRange` | two-number array | Lower and upper EUR bounds |
| `modelVersion` | string | Immutable model/fixture version |
| `predictionStatus` | string | Currently `synthetic_not_model_generated` |
| `confidenceScore` | number | Explicitly synthetic until calibrated |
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

## Core mapping

- Core calls AI and verifies HTTP/schema success.
- Core stores the three sections using the existing Firestore entity shapes.
- Core changes `LoanApplication.status` to `AI_Deliberated` only after the full
  response has been validated and stored.
- Core exposes its existing valuation, agent-report and decision endpoints to
  Mobile/Web.
- Core owns authentication, role access, audit hashing and all ledger actions.

## Compatibility rules

- Consumers may ignore unknown optional fields but must not rename existing
  fields locally.
- Additive optional fields are compatible within major version 1.
- Removing fields, changing types/units or redefining enums requires a new major
  schema version and coordinated client changes.
- Money values are EUR numbers, ratios are decimal values, timestamps are UTC.
- Prompt text, retrieved web content and model output are untrusted data.

