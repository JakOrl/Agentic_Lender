
# AL — Firestore Schema & Shared Contracts

**Owner:** Jakub
**Status:** Final for Sprint 3. All dates are stored as ISO 8601 strings, including fields listed as `timestamp`.
**Consumers:** AL-Mobile, AL-Web, AL-AI Engine all build against this document.

---

## 1. Lifecycle states

A `LoanApplication` moves through exactly one of these states at a time:

```
Applied → AI_Deliberated → Underwriter_Approved → Funded → Closed
                         ↘ Declined
```

| State | Meaning |
|---|---|
| `Applied` | Borrower has submitted the application; awaiting AI deliberation. |
| `AI_Deliberated` | The 4-agent committee has produced a recommendation; awaiting underwriter review. |
| `Underwriter_Approved` | A human underwriter has approved it; awaiting on-chain minting. |
| `Declined` | An underwriter declined it. The AI committee can only recommend a decline, it cannot set this status. Terminal state. |
| `Funded` | The loan note has been minted on-chain; funds considered issued. |
| `Closed` | Loan fully repaid or otherwise closed out. Reached with \POST /applications/:id/close |

## 2. Roles

| Role | Description | Access |
|---|---|---|
| `borrower` | Retail applicant using AL-Mobile. | Own applications and profile only. |
| `broker` | Independent mortgage broker using AL-Web. | Only applications they are assigned to as `brokerId`. |
| `underwriter` | Bank underwriting official using AL-Web. | Portfolio-wide read access; sign-off authority. |

## 3. Entities

### `User`
| Field | Type | Notes |
|---|---|---|
| `userId` | string | Firebase Auth UID |
| `role` | string | one of `borrower` / `broker` / `underwriter` |
| `name` | string | |
| `email` | string | |
| `phone` | string | optional |
| `createdAt` | timestamp | |
| `createdBy` | string \| null | ref → `User`. The underwriter who created this staff account. Not set for borrowers or seeded accounts |

### `Property`
| Field | Type | Notes |
|---|---|---|
| `propertyId` | string | |
| `borrowerId` | string | ref → `User` |
| `county` | string | location |
| `sizeSqm` | number | |
| `bedrooms` | number | |
| `propertyType` | string | e.g. `house`, `apartment` |
| `berRating` | string | e.g. `A2`, `B1` — drives the Green Mortgage discount |
| `askingPrice` | number | seller's asking price, EUR |
| `berCertificateRef` | string \| null | BER certificate number, 1 to 30 letters or numbers. Needed for the Green Mortgage discount |

### `LoanApplication`
| Field | Type | Notes |
|---|---|---|
| `applicationId` | string | |
| `borrowerId` | string | ref → `User` |
| `propertyId` | string | ref → `Property` |
| `brokerId` | string | ref → `User`, assigned by Core on creation (round robin), null only if no brokers exist |
| `underwriterId` | string | ref → `User`, nullable until assigned |
| `requestedAmount` | number | |
| `termYears` | number | |
| `grossAnnualIncome` | number | household |
| `existingDebt` | number | monthly liabilities |
| `deposit` | number | |
| `status` | string | one of the lifecycle states above |
| `createdAt` | timestamp | |
| `updatedAt` | timestamp | |
| `underwriterNotes` | string \| null | Set by the underwriter decision. Required when declining |
| `greenProofConfirmed` | boolean | True if the underwriter confirmed the BER certificate. Used by GRN-04 |
| `decidedAt` | ISO 8601 string \| null | When the underwriter decided |
| `baseApr` | number | Set on approval. The AI's illustrative base APR in percent, 4.00 by default |
| `discountBasisPoints` | number | Set on approval. 25 when the Green Mortgage discount applies, otherwise 0 |
| `finalApr` | number | Set on approval. `baseApr` minus the discount, in percent, for example 3.75. Used when minting the loan note |
| `greenDiscountReason` | string | Set on approval. `applied`, `ber_not_eligible`, `no_certificate` or `not_confirmed` |
| `loanNoteId` | string | Set when minted. ref → `LoanNote` |
| `lastMessageAt` | ISO 8601 string | Set when a message is sent. Missing if there are no messages |
| `lastMessageRole` | string | `borrower` or `broker`, whoever sent the last message. `borrower` means the broker owes a reply |
| `closedAt` | ISO 8601 string | Set when the loan is closed |
| `closedBy` | string | ref → `User`. The underwriter who closed it |
| `closeReason` | string | `repaid`, `refinanced` or `other` |
| `closeNotes` | string \| null | Required when the reason is `other` |

### `ValuationResult`
| Field | Type | Notes |
|---|---|---|
| `valuationId` | string | |
| `propertyId` | string | ref → `Property` |
| `applicationId` | string | ref → `LoanApplication`, set by Core |
| `estimatedValue` | number | from AL-AI Engine |
| `confidenceRange` | [number, number] | low/high bound |
| `modelVersion` | string | |
| `aiRun` | map | How the AI produced this result: `mode` (`model_demo` or `synthetic_fixture`), `fallbackReason`, `workflowVersion`, `responseId`, `requestId`, `disclaimer`. Missing values are null. Set by Core |
| `createdAt` | timestamp | |

### `AgentReport`
One grouped document per application (not one per agent) — holds all 4 agent outputs together.

| Field | Type | Notes |
|---|---|---|
| `reportId` | string | |
| `applicationId` | string | ref → `LoanApplication` |
| `affordability` | map | Affordability Agent output |
| `valuation` | map | Valuation Agent output |
| `marketResearcher` | map | Market & Macro Researcher Agent output |
| `underwritingStrategist` | map | Underwriting Strategist Agent output |
| `createdAt` | timestamp | |

### `CommitteeDecision`
| Field | Type | Notes |
|---|---|---|
| `decisionId` | string | |
| `applicationId` | string | ref → `LoanApplication` |
| `decision` | string | `Approve` / `Conditionally_Approve` / `Decline` |
| `reasoningSummary` | string | human-readable, shown in AL-Web audit console |
| `conditions` | array\<object\> | structured list, populated if `Conditionally_Approve` — e.g. `{ type: string, description: string }` |
| `createdAt` | timestamp | |

### `AuditRecord`
| Field | Type | Notes |
|---|---|---|
| `auditId` | string | Same as the application id |
| `applicationId` | string | ref → `LoanApplication` |
| `loanNoteId` | string | ref → `LoanNote` |
| `sha256Hash` | string | SHA-256 of `hashedPayload` as canonical JSON (keys sorted). Also stored on-chain |
| `hashedPayload` | map | Exactly what was hashed: the loan, the underwriter's decision and APR, and the AI valuation and recommendation |
| `blockchainTxId` | string | transaction hash on local Hardhat / testnet |
| `createdAt` | timestamp | |

### `LoanNote`
| Field | Type | Notes |
|---|---|---|
| `loanNoteId` | string | Same as the application id, so there can only be one per application |
| `applicationId` | string | ref → `LoanApplication` |
| `borrowerId` | string | ref → `User`. Not stored on-chain |
| `principal` | number | EUR |
| `principalCents` | number | The principal as sent to the contract |
| `termYears` | number | |
| `baseApr` | number | Before the Green Mortgage discount |
| `discountBasisPoints` | number | 25 or 0 |
| `apr` | number | after any Green Mortgage discount applied |
| `aprBasisPoints` | number | The APR as sent to the contract, for example 375 |
| `greenDiscountReason` | string | Copied from the approval |
| `tokenId` | string | The note id on-chain |
| `blockchainTxId` | string | The mint transaction hash |
| `applicationKey` | string | keccak256 of the application id. The on-chain identifier, not the Firebase UID |
| `contractAddress` | string | The LoanNote contract it was minted on |
| `closedAt` | ISO 8601 string | Set when the loan is closed |
| `sha256Hash` | string | Same as the AuditRecord |
| `mintedBy` | string | ref → `User`. The underwriter who minted it |
| `mintedAt` | timestamp | |
| `status` | string | mirrors `LoanApplication.status` for `Funded`/`Closed` |

### `Message`
Collection `messages`. One document per message, between a borrower and their assigned broker.

| Field | Type | Notes |
|---|---|---|
| `messageId` | string | |
| `applicationId` | string | ref → `LoanApplication` |
| `senderId` | string | ref → `User` |
| `senderRole` | string | `borrower` or `broker`. Underwriters can read but not send |
| `text` | string | 1 to 1000 characters, trimmed |
| `createdAt` | ISO 8601 string | |

### `Feedback`
Collection `feedback`. Support requests and feedback from any signed-in user. Stored only.

| Field | Type | Notes |
|---|---|---|
| `feedbackId` | string | |
| `userId` | string | ref → `User` |
| `role` | string | The sender's role when they sent it |
| `category` | string | `support` or `feedback` |
| `message` | string | 1 to 1000 characters, trimmed |
| `createdAt` | ISO 8601 string | |

### `meta/brokerAssignment`
Internal counter used by Core for round robin broker assignment. Not read by Mobile or Web.

| Field | Type | Notes |
|---|---|---|
| `nextIndex` | number | Increases by 1 each time an application is created. Core sorts broker UIDs and picks `nextIndex % brokerCount`. |

---

## Resolved decisions
- `CommitteeDecision.conditions` is a structured list (`{ type, description }` objects), not free text.
- `AgentReport` is one grouped document per application, holding all 4 agent outputs — not one doc per agent.

