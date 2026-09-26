
# AL — Core API Contract

**Owner:** Jakub
**Base:** All endpoints are served by AL-Core (`services/core`). Auth via Firebase ID
token in the `Authorization: Bearer <token>` header on every request.
Note: AL-Core runs on port 5000, port 4000 CANNOT BE USED as it is reserved by Firebase emulator
**Depends on:** `shared/contracts/firestore-schema.md` — entity shapes referenced
below match that file exactly.

---

## Applications

### `POST /applications`
Borrower submits a new application. Called from AL-Mobile.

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

### `GET /applications`
List applications — filtered server-side by role. Used by Web's pipeline view.
- `borrower` → only their own.
- `broker` → only where `brokerId` matches them.
- `underwriter` → all applications, optionally filtered by `?status=`.

**Response `200`**
```json
{
  "applications": [
    { "applicationId": "app_456", "status": "AI_Deliberated", "requestedAmount": 280000 }
  ]
}
```

---

## Valuation

### `POST /properties/:id/valuation`
Triggers the fair-price check against AL-AI Engine. Called from Mobile's property
checker screen, before or independent of a full application.

**Request**
```json
{
  "county": "Cork",
  "sizeSqm": 95,
  "bedrooms": 3,
  "propertyType": "house",
  "berRating": "B2"
}
```

**Response `200`** — proxies AL-AI Engine's `/valuate` response, stored as a
`ValuationResult` document:
```json
{
  "valuationId": "val_321",
  "propertyId": "prop_123",
  "estimatedValue": 295000,
  "confidenceRange": [280000, 310000],
  "modelVersion": "v0-synthetic"
}
```

---

## AI Deliberation

### `GET /applications/:id/agent-report`
Returns the grouped agent report (one doc per application, all 4 agents together —
per the resolved schema decision).

**Response `200`**
```json
{
  "reportId": "rep_654",
  "applicationId": "app_456",
  "affordability": {
    "netDisposableSurplus": 1200,
    "stressTestedRepayment": 1450,
    "withinRegulatoryCap": true
  },
  "valuation": {
    "askingPrice": 300000,
    "modelValue": 295000,
    "overvalued": false,
    "verifiedLtv": 0.82
  },
  "marketResearcher": {
    "centralBankBaseRate": 3.25,
    "mortgageBenchmarkTrend": "stable"
  },
  "underwritingStrategist": {
    "recommendation": "Conditionally_Approve",
    "notes": "Deposit slightly below preferred LTV band"
  },
  "createdAt": "2026-10-10T09:14:00Z"
}
```

### `GET /applications/:id/decision`
Returns the committee's final decision record.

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
Underwriter signs off (or declines) via AL-Web. Moves `status` to
`Underwriter_Approved` or `Declined`.

**Request**
```json
{
  "decision": "Underwriter_Approved",
  "notes": "Conditions satisfied, deposit increased."
}
```

**Response `200`**
```json
{
  "applicationId": "app_456",
  "status": "Underwriter_Approved",
  "updatedAt": "2026-10-10T14:00:00Z"
}
```

### `POST /applications/:id/mint`
Triggers on-chain loan-note minting once underwriter-approved. Writes `LoanNote`
and `AuditRecord`.

**Response `201`**
```json
{
  "loanNoteId": "note_222",
  "tokenId": "0xabc123",
  "blockchainTxId": "0xdeadbeef...",
  "sha256Hash": "9f86d0...",
  "status": "Funded"
}
```

---

## Notes for implementers
- All timestamps are ISO 8601 UTC.
- All money fields are EUR, plain numbers (no currency formatting).
- Error responses follow `{ "error": "message" }` with standard HTTP status codes
  (400 validation, 401 auth, 403 role mismatch, 404 not found).
- `apr` on `LoanNote` is not yet in the mint request/response — Green Mortgage
  discount logic lands in Sprint 1.

