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
`llm` describes the selected language provider. With `AI_LLM_PROVIDER=none`,
it is `{"provider":"none","ready":null}`. With `ollama`, it includes the
configured `model` and a boolean `ready`, plus `error`/`reason` when unavailable.
An unavailable selected model returns 503. Readiness checks model availability
without generating a report.

### `POST /valuate`

- Request content type: `application/json`
- Default model mode validates the request and returns a complete report
- Explicit fixture mode: any JSON object returns the reviewed fixture
- Non-JSON content: `415`
- JSON value that is not an object: `400`
- Invalid model contract fields: `422`
- Body above 64 KiB: `413`; unavailable model or failed report: `503`, no valuation

AL-Core is the only production consumer. Mobile and Web call Core endpoints.

### `POST /stress-test`

AI-side contract for the supporting WEB-06 task. Send the normal `/valuate`
request below plus top-level `scenarioApr`: a finite, nonnegative JSON number
in percent per annum. `6` means use 6% exactly, not add six percentage points.
Zero is supported. See the complete [example request](../../services/ai/examples/stress_test_request.json).

Both sides of the comparison use the same property valuation, calculated once.
`baseline` recalculates affordability at the illustrative 4% APR; `scenario`
uses the supplied APR, without an extra stress margin or Green Mortgage
discount. The baseline is not a saved/approved rate or a copy of the original
report's 6% stress assessment. Normal `/valuate` behaviour remains 4% base and
6% stress.

| Response field | Meaning |
|---|---|
| `schemaVersion`, `requestId`, `applicationId`, `mode` | Version 1.0.0, echoed identifiers and `model_demo` |
| `simulationOnly`, `humanReviewRequired` | Always true |
| `baseline`, `scenario` | Each contains `apr`, `monthlyRepayment`, `netDisposableSurplus`, `debtToGrossIncome`, assumed-income/cost flags, `riskFlags` and `committeeDecision` |
| `committeeDecision` within each side | Advisory decision, reasoning, verification conditions and `humanReviewRequired: true`; the existing income, debt-ratio, surplus and collateral rules are reused |
| `comparison` | `monthlyRepaymentDelta`, `netDisposableSurplusDelta`, `debtToGrossIncomeDelta` and `recommendationChanged`; deltas are scenario minus baseline |
| `valuation` | Shared model estimate, range, model-based LTV and limitations; no new stored valuation is created |
| `assumptions`, `disclaimer` | Illustrative baseline, income/cost defaults and simulation-only behaviour |

Money values are EUR; debt-to-gross-income is a fraction (`0.4` means 40%). For
the bundled EUR 328,000 / 30-year example, the baseline repayment is 1565.92,
the 6% scenario is 1966.53, and `monthlyRepaymentDelta` is 400.61. The existing
prototype thresholds are applied to each side separately; every outcome still
requires human review.

Errors: non-JSON 415; malformed/non-object JSON 400; body above 64 KiB 413;
missing/invalid fields 422; missing model, fixture/fallback mode or calculation
failure 503. Failures return only an error and message, without a partial
comparison. Fixture responses are never used for simulations.

The AI makes no database writes or outbound requests and ignores client-supplied
reports, decisions, APR overrides and proof flags. Core must load its own trusted
application/property data and enforce staff access before forwarding to this
endpoint. Its planned `POST /applications/:id/stress-test` should forward those
trusted inputs with `scenarioApr` and return the comparison without saving it. Core/Web
implementation and the shared integration check remain their owners' work.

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

### Local language-model explanations (AI-09)

`AI_LLM_PROVIDER=ollama` enables a single local `qwen3:1.7b` call after the
existing Python report is calculated. Only the three agent `summary` fields,
`underwritingStrategist.notes` and `committeeDecision.reasoningSummary` are
filled from validated language-model text. Numerical fields, decision labels,
conditions, assumptions and risk flags retain their calculated values.
`humanReviewRequired` remains true and the reasoning explicitly requires human
underwriting review. `mode` remains `model_demo` and schema version stays 1.0.0.

The additive `agentReport.generation` object for single-call Ollama mode contains:

| Field | Meaning |
|---|---|
| `provider`, `model` | `ollama` and the configured installed model, normally `qwen3:1.7b` |
| `promptVersion` | Version of the explanation prompt and schema |
| `status` | `completed`, after all explanation checks pass |
| `generationTimeMs` | Elapsed local generation/validation time in milliseconds |

Core already saves the complete `agentReport` object, including this metadata.
The top-level workflow trace adds `ollamaExplanations`. The default provider
`none` retains the existing Python-only report and omits generation metadata.

Ollama output must be complete JSON matching the explanation schema, identify
the configured model, echo the calculated decision and pass length/text checks.
The qualitative explanations use plain English without digits or unsupported
assurance terms. The model receives derived case facts without identity or
request identifiers. These checks constrain the output and do not establish
the accuracy of every natural-language claim.

Ollama errors return 503 with `ollama_unavailable`, `ollama_model_missing` or
`ollama_invalid_response`, without a partial report. Core returns 502 and leaves
the application at `Applied`. Explicit fixture mode and fixture fallback cannot
be combined with Ollama. `/stress-test` has no language-model dependency.

### Cloud providers and LangGraph committee (AI-09)

`AI_LLM_PROVIDER=committee` uses Groq for affordability, local Ollama for
valuation analysis, Gemini for market analysis and Groq for underwriting
synthesis. The first three role nodes run concurrently. The strategist receives
their validated outputs and the calculated policy result. `gemini` and `groq`
provider modes run the same graph using that single provider in every role.

Default models are `qwen3:1.7b`, `gemini-3.5-flash-lite` and
`openai/gpt-oss-20b`. Keys come from environment variables or the local,
Git-ignored `services/ai/.env`. Cloud readiness in `/health` checks configuration;
authentication and remaining quota are checked by explicit requests. Committee
readiness also checks local model availability.

The response retains schema 1.0.0, mode `model_demo` and its three result objects.
Calculated monetary/model values, risk flags, assumptions, provisional green
fields and mandatory conditions come from Python. Each role section adds
`analysis` with `summary`, `recommendation`, `concernIds`, resolved `concerns`
and `evidenceIds`. Concern identifiers resolve to supplied warnings/checks.
Evidence identifiers resolve to calculation facts or official retrieved sources.
The strategist receives the other agents’ draft analyses. In the returned report,
Python renders each `analysis.summary` from that agent’s validated recommendation
and selected concerns. The strategist returns `conditionIds` and resolved `conditions`. Python adds
`agreementSummary` from the recorded recommendations and market evidence status.

The final recommendation uses the most cautious result under the order
`Approve` < `Conditionally_Approve` < `Decline`, considering the calculated
policy and every role recommendation. Incomplete market research adds at least
a conditional result. A calculated decline cannot be upgraded. Differences
between policy and agent results add an explicit human-review condition.

`agentReport.creditMemo` contains:

| Field | Meaning |
|---|---|
| `schemaVersion` | Credit-memo format version 1.0.0 |
| `policyRecommendation`, `recommendation` | Calculated policy result and final advisory committee result |
| `executiveSummary` | Same decision explanation as `committeeDecision.reasoningSummary`, assembled from the final recommendation and calculated checks |
| `agreementSummary` | Agreement with the calculated policy result and any incomplete market evidence, determined from the structured results |
| `roleAssessments` | Structured findings from all four roles, including the strategist’s synthesis of the upstream evidence and risks |
| `disagreements` | Role recommendations differing from the policy result |
| `conditions` | Mandatory checks, selected checks and disagreement/evidence follow-up |
| `evidence` | Calculation reference and retrieved ECB/CBI source records |
| `humanReviewRequired`, `limitations` | Human sign-off and explicit model/policy limitations |

In graph modes, `agentReport.generation` records `provider`, `framework`,
`workflowVersion`, `promptVersion`, `status`, total `generationTimeMs` and
`roles`. Each role records its name, provider, returned model identifier,
prompt version, time, `attempts` and token counts from its successful provider
response. The framework is `langgraph`; completed output has status `completed`.
Core preserves these nested fields with the report. The top-level workflow
version identifies the graph and its trace lists the four roles and assembly.
The first three roles execute concurrently.

The overall deadline defaults to twenty-five seconds, below Core's thirty-second
timeout. A role can make one correction/transient-failure retry within that
shared deadline. Quota, authentication, missing-key and timeout failures are
explicit. An incomplete committee returns 503 without a partial result; Core
returns 502 and retains `Applied`. The selected provider assignment is recorded
for every role. `/stress-test` remains a calculated simulation.

### Mortgage benchmark research

Graph modes retrieve/cache official ECB evidence and CBI Table B.2.1 mortgage
evidence. Missing, invalid or stale snapshots trigger bounded source retrieval.
Source requests contain no application data. Validation precedes atomic
replacement; failed refreshes retain the previous file/date with a warning.

`agentReport.marketResearcher.mortgageBenchmark` holds the CBI source/data URLs,
exact table/sheet/column series, units, retrieval date, latest two consecutive
monthly observations, rate, basis-point change, monthly direction, availability,
status and limitations. Source checks are fresh for seven days. Reference
observations older than one hundred days are stale. Available benchmark data
sets `mortgageBenchmarkTrend`; unavailable data reports `unavailable`.

The combined market section has `researchStatus` of `complete` when both sources
are available, otherwise `partial`, and `retrievalTool` of
`official_ecb_and_cbi`. Both sources use `usedForPricing: false`; the applicant
APR and repayment calculations are illustrative and independent of this data.

### Market evidence fields (AI-06)

In model mode, `agentReport.marketResearcher` reads `evidence/ecb_mro.json`.
The fixed source is the ECB main refinancing operations series
`FM.B.U2.EUR.4F.KR.MRR_FR.LEV`, in percent per annum. A separate explicit
refresh command fetches it. Python and single-call Ollama modes read cached
evidence. Graph modes refresh missing, invalid or stale evidence through the
research tool, recording the actual new retrieval date only after validation.

| Field | Meaning |
|---|---|
| `centralBankBaseRate` | ECB MRO percentage; historical value retained when stale; 0 sentinel when missing/invalid |
| `baseRateAvailable` | True only for valid evidence checked within the seven-day project window |
| `sourceName`, `sourceUrl`, `dataUrl` | Publisher, official series page and exact dated API request used for the snapshot |
| `seriesKey`, `rateType`, `unit` | Named series and `percent per annum`; a policy rate, separate from mortgage APR |
| `effectiveDate` | YYYY-MM-DD when the rate took effect |
| `retrievedDate` | YYYY-MM-DD of the last successful source fetch, in UTC; cache-only modes retain it, while AI-09 changes it only after a successful validated refresh |
| `evidenceAgeDays`, `maxEvidenceAgeDays` | Days since that fetch (null if unavailable), and freshness limit of 7 |
| `evidenceStatus` | `fresh`, `stale`, `missing` or `invalid` |
| `usedForPricing` | Always false; the illustrative repayment/APR assumptions remain unchanged |
| `mortgageBenchmarkTrend` | Cache-only modes use `not_researched`; AI-09 uses `rising`, `falling`, `unchanged` or `unavailable` from the separate CBI mortgage series |

For example, 2.65% effective 2026-09-16 and retrieved 2026-11-09 is fresh on
2026-11-09 through 2026-11-16. On 2026-11-17 it is stale: the value and provenance
are retained, availability becomes false, and `summary`/`riskFlags` request a
refresh. Missing or invalid evidence has no claimed source or retrieval date.
A genuine sourced zero is distinguishable through the availability/status flags.

Invalid, missing or stale evidence does not stop a valuation. The warning is
also included in the strategist's risk flags, and human review is always required.
No request-supplied rate/source overrides are accepted. Refresh failures preserve
the previous snapshot and its original date. The synthetic fixture is unchanged.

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
- Model output adds `requestId`, `workflowVersion` and ordered `workflowTrace`. AI-06 uses `workflowVersion: "python-components-1.3.0"`; schema version 1.0.0 and existing response field types are unchanged. Valuation adds `confidenceScoreAvailable`, `nominalIntervalCoverage` and `intervalMethod`. The interval is a separate-calibration residual range, not per-property confidence.
- Existing `verifiedLtv` is an unverified model-based ratio. `withinRegulatoryCap: false` with `regulatoryCheckPerformed: false` means eligibility was not established. `withinPrototypeIncomeCap` records the local heuristic separately. Affordability adds assumption, deposit/funding and stressed-ratio fields.
- `centralBankBaseRate` availability and freshness follow AI-06 above; missing/invalid evidence uses a zero sentinel. `approvalLikelihood` remains an unavailable zero sentinel with `approvalLikelihoodAvailable: false`. Clients must preserve flags and limitations.
- Strategy includes `fundingGap` and the GRN-03 fields above. The agreed cutoff is B3 or better (A1, A2, A3, B1, B2, B3). The normal and adjusted APRs are illustrative proposals; eligibility still requires BER proof verification. `greenDiscountApplied` stays false and a `ber_verification` condition is returned. Core/underwriter final APR application remains GRN-04 work. All decisions are advisory with `humanReviewRequired: true`.
- Core persistence/status integration passed isolated local real-model checks on 5 November 2026. Core performs the writes and state transition; AI does not update application state. Existing names/types and schema version 1.0.0 are retained. Review any later contract changes with the Core owner before merge.
