# AL Core API Contract

**Owner:** Jakub
**Base:** All endpoints are served by AL-Core (`services/core`). Auth via Firebase ID
token in the `Authorization: Bearer <token>` header on every request.
Note: AL-Core runs on port 5000, port 4000 CANNOT BE USED as it is reserved by Firebase emulator
**Depends on:** `shared/contracts/firestore-schema.md`. Entity shapes referenced
below match that file exactly.

---
## Authentication and roles

Every request to Core sends a Firebase ID token in the `Authorization: Bearer <token>` header.
Core verifies the token, then looks up the caller's role.

**Where the role lives**
- Each user has a document at `users/{uid}`, where `uid` is the Firebase Auth user id.
- The `role` field is one of `borrower`, `broker` or `underwriter`, as defined in `firestore-schema.md`.

**First request from a new user**
- If a verified user has no `users/{uid}` document yet, Core creates one automatically with `role: "borrower"`, the email from the token, and `createdAt` set to the current time.
- This is how a borrower who signs up in AL-Mobile (MOB-01) gets their record. Mobile does not call a separate sign-up route.

**Staff accounts**
- `broker` and `underwriter` accounts are never created automatically and cannot sign themselves up.
- An underwriter creates them with `POST /users` (the "Add staff member" page on Web). The seed script also creates one of each.

**Rules**
- No token, or an invalid or expired token: `401`.
- Valid token but the role is not allowed for that route: `403`.
- A missing or unknown `role` value is never treated as staff: `403`.
- Clients never send `role`, `userId` or `borrowerId` in a request body. Core always takes them from the verified token.

**Test accounts**
Run `npm run seed` in `services/core` with the emulators running. The logins are listed in the root README.

### `GET /health`
Public, no token needed. Returns `{ "status": "ok" }`. Use it to check Core is running.

### `GET /me`
Returns the logged-in user: `{ "uid": "...", "role": "borrower", "email": "..." }`.
Any role. Use it to check that login and the token work. `401` if the token is missing or invalid.


### `POST /users`
An underwriter creates a staff account from AL-Web. Role: `underwriter` only.

Borrowers don't use this route. They sign up on Mobile and become borrowers automatically. There is no public staff sign-up.

**Request**
```json
{
  "email": "broker3@al.test",
  "password": "temporary123",
  "name": "Broker Three",
  "role": "broker"
}
```

- `email`: required, valid email
- `password`: required, at least 6 characters. Temporary, given to the new staff member by the underwriter
- `name`: required
- `role`: required, `broker` or `underwriter`

**Response `201`**
```json
{
  "userId": "user_202",
  "email": "broker3@al.test",
  "role": "broker"
}
```

**Errors:** `400` invalid field or role. `401` no or bad token. `403` caller is not an underwriter. `409` email already in use.
 
## Applications

### `POST /applications`
Borrower submits a new application. Called from AL-Mobile.
Role: `borrower` only. The `borrowerId` is taken from the login token. The `propertyId` must be a property this borrower created with `POST /properties`.
Core assigns a broker automatically when the application is created, using round robin across all users with the `broker` role. `brokerId` is only `null` if no brokers exist. `underwriterId` starts as `null`.

**Request**
```json
{
  "propertyId": "prop_123",
  "requestedAmount": 280000,
  "termYears": 30,
  "grossAnnualIncome": 65000,
  "existingDebt": 400,
  "deposit": 35000
}
```

**Response `201`**
```json
{
  "applicationId": "app_456",
  "status": "Applied",
  "createdAt": "2026-10-10T09:00:00Z"
}
```

**Errors:** `400` invalid or missing field, `401` no or bad token, `403` caller is not a borrower or the property is not theirs, `404` property not found.

### `GET /applications/:id`
Fetch a single application. Used by Mobile (own application) and Web (dossier view).

**Response `200`**
```json
{
  "applicationId": "app_456",
  "borrowerId": "user_789",
  "propertyId": "prop_123",
  "brokerId": "user_101",
  "underwriterId": null,
  "requestedAmount": 280000,
  "termYears": 30,
  "grossAnnualIncome": 65000,
  "existingDebt": 400,
  "deposit": 35000,
  "status": "AI_Deliberated",
  "createdAt": "2026-10-10T09:00:00Z",
  "updatedAt": "2026-10-10T09:15:00Z"
}
```

Later steps add more fields to the same document: the decision and APR fields on approval, `loanNoteId` when minted, `lastMessageAt` and `lastMessageRole` when a message is sent, and the `closed` fields when the loan is closed. Every field is listed in `firestore-schema.md`.

**Errors:** `401` no or bad token. `403` not allowed to see this application. `404` application not found.

### `GET /applications`
List applications, filtered server-side by role. Used by Web's pipeline view.
- `borrower` → only their own.
- `broker` → only where `brokerId` matches them.
- `underwriter` → all applications.

Optional `?status=` filters by lifecycle state for any role, for example `?status=AI_Deliberated`. Results are sorted newest first.

**Response `200`**
```json
{
  "applications": [
    { "applicationId": "app_456", "status": "AI_Deliberated", "requestedAmount": 280000, "createdAt": "2026-10-10T09:00:00Z", "lastMessageAt": "2026-10-11T10:00:00.000Z", "lastMessageRole": "borrower" }
  ]
}
```

`lastMessageAt` and `lastMessageRole` are `null` until a message is sent. Web uses `lastMessageRole` to mark applications waiting on a broker reply (WEB-09).

**Errors:** `400` invalid `status` value, `401` no or bad token.

---

## Properties

### `POST /properties`
Borrower creates a property before applying. Called from AL-Mobile.
Role: `borrower` only. The `borrowerId` is taken from the login token, never from the request body.

**Request**
```json
{
  "county": "Cork",
  "sizeSqm": 95,
  "bedrooms": 3,
  "propertyType": "house",
  "berRating": "B2",
  "askingPrice": 300000,
  "berCertificateRef": "BER102345678"
}
```

**Validation**
- `county`: required, text
- `sizeSqm`: required, number greater than 0
- `bedrooms`: required, whole number, 0 or more
- `propertyType`: required, `house` or `apartment`
- `berRating`: required, one of `A1`, `A2`, `A3`, `B1`, `B2`, `B3`, `C1`, `C2`, `C3`, `D1`, `D2`, `E1`, `E2`, `F`, `G`
- `askingPrice`: required, number greater than 0, EUR
- `berCertificateRef`: optional, 1 to 30 letters or numbers. The BER certificate number, checked by the underwriter before the Green Mortgage discount is applied. Stored as `null` when not given

**Green Mortgage:** B3 or better qualifies (`A1`, `A2`, `A3`, `B1`, `B2`, `B3`); `C1` through `G` remain valid inputs but do not qualify. The proposed discount is 0.25 percentage points; Core/the underwriter must verify BER proof and approve it. AI keeps `greenDiscountApplied: false`.

**Response `201`**
```json
{
  "propertyId": "prop_123",
  "borrowerId": "user_789",
  "county": "Cork",
  "sizeSqm": 95,
  "bedrooms": 3,
  "propertyType": "house",
  "berRating": "B2",
  "askingPrice": 300000,
  "berCertificateRef": "BER102345678"
}
```

**Errors:** `400` invalid or missing field, `401` no or bad token, `403` caller is not a borrower.

### `GET /properties/:id`
Returns one property. Used by Web's loan dossier (WEB-04) and Mobile.
- `borrower`: only their own properties.
- `broker`: only properties linked to an application assigned to them.
- `underwriter`: any property.

**Response `200`:** same shape as the `POST /properties` response.

**Errors:** `401` no or bad token, `403` not allowed to see this property, `404` not found.

---

## Valuation

### `POST /properties/:id/valuation`
Runs the AI valuation and committee for an application on this property. Called from AL-Mobile after the application is created.
Role: `borrower`, for their own property and application only.

Core reads the stored property and application, sends both to AL-AI Engine `POST /valuate`, and saves the result as `ValuationResult`, `AgentReport` and `CommitteeDecision`. The application then moves from `Applied` to `AI_Deliberated`. If the AI call fails, the status stays `Applied`.

**Request**
```json
{
  "applicationId": "app_456"
}
```

**Response `200`**
```json
{
  "applicationId": "app_456",
  "status": "AI_Deliberated",
  "valuation": {
    "valuationId": "val_321",
    "propertyId": "prop_123",
    "estimatedValue": 295000,
    "confidenceRange": [280000, 310000],
    "modelVersion": "v0-synthetic",
    "aiRun": {
      "mode": "synthetic_fixture",
      "fallbackReason": null,
      "workflowVersion": null,
      "responseId": "ai_123",
      "requestId": "app_456-1794406475000",
      "disclaimer": "Coursework prototype"
    }
  }
}
```

`aiRun.mode` says whether the result came from the trained model (`model_demo`) or fixed example data (`synthetic_fixture`). Screens should label synthetic results.

Core only saves the result if the AI response passes its checks: `schemaVersion` is `1.0.0`, the estimate is a finite number above 0, the price range is two finite numbers of 0 or more in order, all four agent sections are objects, the decision is one of the three allowed values, conditions are a list of objects, and `humanReviewRequired` is true. Anything else returns 502 and nothing is saved.

The full agent report and committee decision are read with `GET /applications/:id/agent-report` and `GET /applications/:id/decision`.

**Errors**
- `400`: `applicationId` missing
- `401`: no or bad token
- `403`: not the caller's property or application
- `404`: property or application not found
- `409`: application does not use this property, or is not in `Applied` status
- `502`: the AI Engine failed or returned an invalid response

---

## AI Deliberation

### `GET /applications/:id/valuation`
Returns the saved valuation for an application. Used by Web's dossier and Mobile's valuation screen.

Access: the owner borrower, the assigned broker, or any underwriter.

**Response `200`**
```json
{
  "valuationId": "val_321",
  "applicationId": "app_456",
  "propertyId": "prop_123",
  "estimatedValue": 295000,
  "confidenceRange": [280000, 310000],
  "modelVersion": "v0-synthetic",
  "aiRun": { "mode": "synthetic_fixture", "requestId": "app_456-1794406475000" },
  "createdAt": "2026-10-10T09:14:00Z"
}
```

**Errors:** `401` no or bad token, `403` not allowed to see this application, `404` application not found or not valued yet.


### `GET /applications/:id/agent-report`
Returns the grouped agent report (one doc per application, all 4 agents together,
per the resolved schema decision).

Access: the owner borrower, the assigned broker, or any underwriter.

**Errors:** `401` no or bad token, `403` not allowed to see this application, `404` application not found or not valued yet.

**Response `200`**
```json
{
  "reportId": "rep_654",
  "applicationId": "app_456",
  "affordability": {
    "netDisposableSurplus": 3883.47,
    "stressTestedRepayment": 1966.53,
    "withinRegulatoryCap": true,
    "loanToGrossIncomeMultiple": 3.42,
    "recommendation": "Approve"
  },
  "valuation": {
    "askingPrice": 410000,
    "modelValue": 400000,
    "overvalued": false,
    "verifiedLtv": 0.82,
    "recommendation": "Conditionally_Approve"
  },
  "marketResearcher": {
    "centralBankBaseRate": 2.65,
    "mortgageBenchmarkTrend": "not_researched",
    "effectiveDate": "2026-09-16",
    "recommendation": "Conditionally_Approve"
  },
  "underwritingStrategist": {
    "recommendation": "Conditionally_Approve",
    "approvalLikelihood": 0.73,
    "greenMortgageEligibleProvisional": true,
    "baselineApr": 4.0,
    "proposedGreenDiscountBasisPoints": 25,
    "illustrativeDiscountedApr": 3.75
  },
  "createdAt": "2026-10-10T09:14:00Z"
}
```

Shortened. Each section also has `summary`, `riskFlags` and more fields, all listed in `ai-schema.md`. Core uses `baselineApr` and `greenMortgageEligibleProvisional` for the Green Mortgage discount (GRN-04).

### `GET /applications/:id/decision`
Returns the committee's final decision record.

Access: the owner borrower, the assigned broker, or any underwriter.

**Errors:** `401` no or bad token, `403` not allowed to see this application, `404` application not found or not valued yet.

**Response `200`**
```json
{
  "decisionId": "dec_987",
  "applicationId": "app_456",
  "decision": "Conditionally_Approve",
  "reasoningSummary": "Strong affordability; LTV slightly above target band.",
  "conditions": [
    { "type": "additional_deposit", "description": "Increase deposit by €5,000" }
  ],
  "createdAt": "2026-10-10T09:15:00Z"
}
```

---

## Underwriter actions

### `POST /applications/:id/underwriter-decision`
Underwriter approves or declines an application via AL-Web. Role: `underwriter` only.

The application must be `AI_Deliberated`. It moves to `Underwriter_Approved` or `Declined`.

**Request**
```json
{
  "decision": "Underwriter_Approved",
  "notes": "Conditions satisfied, deposit increased.",
  "greenProofConfirmed": true
}
```

- `decision`: required, `Underwriter_Approved` or `Declined`
- `notes`: text, required when declining
- `greenProofConfirmed`: optional, true or false. Set to true when the underwriter has checked the BER certificate. Used by GRN-04

**Response `200`**
```json
{
  "applicationId": "app_456",
  "status": "Underwriter_Approved",
  "updatedAt": "2026-10-10T14:00:00Z",
  "baseApr": 4.0,
  "discountBasisPoints": 25,
  "finalApr": 3.75,
  "greenDiscountReason": "applied"
}
```

The APR fields are only returned, and only saved on the application, when the decision is `Underwriter_Approved`.

**Green Mortgage discount (GRN-04)**

On approval, Core works out the final APR. It starts from `baselineApr` in the AI's underwriting strategist section (4.00 if missing or invalid) and takes off 25 basis points only if all of these are true:
1. The AI marked the property `greenMortgageEligibleProvisional`
2. The property's `berRating` is inside the agreed cut-off (`A1` to `B3`)
3. The property has a `berCertificateRef`
4. The underwriter sent `greenProofConfirmed: true`

`greenDiscountReason` says why: `applied`, `ber_not_eligible`, `no_certificate` or `not_confirmed`. Screens should show this reason rather than guess from the discount amount. The discount is always worked out from the base APR, so it can never apply twice.

**Errors:** `400` invalid decision, notes missing on decline, or bad field type. `401` no or bad token. `403` caller is not an underwriter. `404` application not found. `409` application is not `AI_Deliberated`.

### `POST /applications/:id/stress-test`
Recalculates an application at a different APR (WEB-06). Role: `underwriter`, or the broker assigned to the application.

Core sends the stored property and application figures, plus `scenarioApr`, to AI Engine `POST /stress-test` and returns its comparison. **Nothing is saved.** The application's status and saved AI results never change.

**Request**
```json
{
  "scenarioApr": 6.0
}
```

- `scenarioApr`: required, number from 0 to 25

**Response `200`:** the AI Engine's stress test result, for example:
```json
{
  "applicationId": "app_456",
  "scenarioApr": 6.0,
  "simulationOnly": true,
  "humanReviewRequired": true,
  "baseline": { "apr": 4.0, "monthlyRepayment": 1336.8 },
  "scenario": { "apr": 6.0, "monthlyRepayment": 1678.5 },
  "comparison": { "monthlyRepaymentDelta": 341.7, "recommendationChanged": false },
  "assumptions": ["Baseline uses the illustrative 4% APR, not a saved or approved loan rate"],
  "disclaimer": "Coursework simulation only; no saved result, application status or approved rate is changed"
}
```

**Errors:** `400` `scenarioApr` missing or out of range. `401` no or bad token. `403` borrower, or a broker not assigned to this application. `404` application or property not found. `502` the AI Engine failed or returned an invalid response.

### `POST /applications/:id/mint`
Mints an approved application as a loan note on the local Hardhat chain (COR-06). Role: `underwriter` only. No request body.

The application must be `Underwriter_Approved`, have a `finalApr` from the decision route, and not be minted already.

What Core does:
1. Builds the audit record (the loan, the underwriter's decision, the APR, and the AI valuation and recommendation) and its SHA-256 hash
2. Calls `LoanNote.mintNote` with the principal in cents, the APR in basis points, the term and the hash
3. In one transaction, saves `LoanNote` and `AuditRecord` and moves the application to `Funded`

If the blockchain call fails, nothing is saved and the status stays `Underwriter_Approved`.

**Response `201`**
```json
{
  "loanNoteId": "app_456",
  "tokenId": "1",
  "blockchainTxId": "0x7756...1a48",
  "sha256Hash": "9f86d0...",
  "apr": 3.75,
  "status": "Funded"
}
```

The loan note id is the application id, so each application can only ever have one.

**Errors:** `401` no or bad token. `403` caller is not an underwriter. `404` application not found. `409` not `Underwriter_Approved`, no final APR, or already minted. `502` the ledger is not running, not configured, or rejected the mint.

### `GET /applications/:id/loan-note`
Returns the minted loan note, including the final APR for GRN-05.

Access: the owner borrower, the assigned broker, or any underwriter.

**Response `200`**
```json
{
  "loanNoteId": "app_456",
  "applicationId": "app_456",
  "principal": 400000,
  "principalCents": 40000000,
  "termYears": 35,
  "baseApr": 4.0,
  "discountBasisPoints": 25,
  "apr": 3.75,
  "aprBasisPoints": 375,
  "greenDiscountReason": "applied",
  "tokenId": "1",
  "blockchainTxId": "0x7756...1a48",
  "sha256Hash": "9f86d0...",
  "mintedAt": "2026-11-11T20:00:00.000Z",
  "status": "Funded"
}
```

**Errors:** `401` no or bad token. `403` not allowed to see this application. `404` application not found, or not minted yet.

### `POST /applications/:id/close`
Closes a funded loan, the last step of the lifecycle. Underwriter only. The application and its loan note both move to `Closed`. The audit hash doesn't cover the status, so `audit/verify` still matches after closing.

**Request**
```json
{ "reason": "repaid", "notes": "Paid off early" }
```
`reason` is `repaid`, `refinanced` or `other`. `notes` is optional, but required when the reason is `other`.

**Response `200`**
```json
{ "applicationId": "app_456", "status": "Closed", "closeReason": "repaid", "closedAt": "2026-12-14T11:00:00.000Z" }
```

**Errors:** `400` bad reason, notes not text, or `other` without notes. `401` no or bad token. `403` caller is not an underwriter. `404` application not found. `409` the application isn't `Funded`, including one already closed.

### `GET /applications/:id/audit/verify`
COR-07. Checks a minted loan against its blockchain hash. Core rebuilds the audit payload from what Firestore holds now, hashes it, and compares it with the AuditRecord saved at mint and the hash stored on the loan note on-chain.

Access: the owner borrower, the assigned broker, or any underwriter.

- `recordMatch`: the recomputed hash equals the AuditRecord hash, so the saved decision hasn't changed.
- `chainMatch`: the AuditRecord hash equals the on-chain hash, so the AuditRecord itself hasn't been edited.
- `match`: both are true.
- `changedFields`: the top-level parts of the audit payload that differ from what was minted.

**Response `200`**
```json
{
  "applicationId": "app_456",
  "match": false,
  "recordMatch": false,
  "chainMatch": true,
  "recomputedHash": "3c1a...",
  "recordHash": "9f86d0...",
  "chainHash": "9f86d0...",
  "changedFields": ["finalApr"],
  "blockchainTxId": "0x7756...1a48",
  "checkedAt": "2026-11-23T14:00:00.000Z"
}
```
A mismatch is still `200`. `chainHash` is `null` if the note isn't on the chain, for example after the Hardhat node was restarted.

**Errors:** `401` no or bad token. `403` not allowed to see this application. `404` application not found, or not minted yet. `502` the ledger is not running or not configured.

---

## Messages (MOB-06, WEB-09)

Messages between a borrower and their assigned broker, kept per application.

| Role | Read | Send |
|---|---|---|
| Borrower who owns the application | Yes | Yes |
| Assigned broker | Yes | Yes |
| Any underwriter | Yes | No |
| Anyone else | No | No |

### `GET /applications/:id/messages`
Returns the thread, oldest first. An application with no messages returns an empty list.

**Response `200`**
```json
{
  "messages": [
    {
      "messageId": "msg_1",
      "applicationId": "app_456",
      "senderId": "user_789",
      "senderRole": "borrower",
      "text": "Hi, any update on my valuation?",
      "createdAt": "2026-11-23T10:00:00.000Z"
    }
  ]
}
```

**Errors:** `401` no or bad token. `403` not allowed to see this application. `404` application not found.

### `POST /applications/:id/messages`
Sends a message. Core trims the text and also sets `lastMessageAt` and `lastMessageRole` on the application. Web uses `lastMessageRole === "borrower"` to mark applications waiting on a broker reply.

**Request**
```json
{ "text": "Hi, any update on my valuation?" }
```

**Response `201`:** the saved message, in the same shape as one item from `GET`.

**Errors:** `400` text missing, empty or over 1000 characters. `401` no or bad token. `403` not allowed to see this application, or an underwriter trying to send. `404` application not found.

---

## Feedback (MOB-08)

### `POST /feedback`
Any signed-in user sends a support request or feedback. It is stored only. There is no route to read it back in Sprint 3.

**Request**
```json
{ "category": "support", "message": "I can't see my valuation." }
```
`category` is `support` or `feedback`. `message` is 1 to 1000 characters after trimming.

**Response `201`**
```json
{ "feedbackId": "fb_1", "createdAt": "2026-11-23T10:00:00.000Z" }
```

**Errors:** `400` bad category, or message missing, empty or too long. `401` no or bad token.

---

## Notes for implementers
- All timestamps are ISO 8601 UTC.
- All money fields are EUR, plain numbers (no currency formatting).
- Error responses follow `{ "error": "message" }` with standard HTTP status codes
  (400 validation, 401 auth, 403 role mismatch, 404 not found, 409 wrong state,
  502 AI Engine or ledger failure).
- A request body that isn't valid JSON gets `400` with `{ "error": "Request body is not valid JSON" }`.
- Number fields must be finite. A value like `1e400`, which JSON reads as Infinity, gets `400`.
- If Core can't reach its database while checking who is calling, it returns `500`. It never carries on without a user.

