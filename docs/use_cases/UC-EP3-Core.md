# Use Case UC-EP3: Process a Loan Application Through Core

| | |
|---|---|
| **Feature** | EP3 Core Data and Ledger |
| **Owner** | Jakub Orlowski |
| **Stories covered** | COR-01 to COR-08, GRN-04, GRN-06 |
| **Primary actor** | Borrower (through AL-Mobile) |
| **Other actors** | Broker and Underwriter (through AL-Web), AI Engine (system), Firebase Auth and Firestore (system) |
| **Wireframe** | Not applicable. Core is a backend service with no screens |

## Goal

A borrower's property and loan application are stored securely, valued by the AI Engine, made visible only to the staff allowed to see them, decided by an underwriter, minted on the blockchain, and can be checked later against the blockchain.

## Preconditions

- The Firebase emulators, Core and the AI Engine are running.
- The borrower has a Firebase account and is logged in on Mobile.
- At least one broker account exists (created by the seed script).
- For steps 13 onwards, the Hardhat node is running with the LoanNote contract deployed, and Core's `.env` has the `LEDGER_` settings.

## Trigger

The borrower submits a property in the mobile app.

## Main flow

1. Mobile sends the property to Core with the borrower's login token.
2. Core checks the token with Firebase Auth. If this is the user's first request, Core creates their user record with the role `borrower`. **(COR-01)**
3. Core checks the property fields, saves the property against the borrower, and returns a `propertyId`. **(COR-02)**
4. Mobile sends the loan application with that `propertyId`.
5. Core checks the fields and that the property belongs to this borrower. It assigns the next broker in turn (round robin), saves the application with status `Applied`, and returns the `applicationId`. **(COR-02)**
6. Mobile asks Core to value the application.
7. Core checks the application belongs to the borrower, uses this property, and is still `Applied`. **(COR-03)**
8. Core sends the property and loan figures to the AI Engine. It sends no name, email or user id. **(COR-05)**
9. The AI Engine returns a valuation, a four-section agent report and a committee recommendation.
10. Core checks the response is complete, then saves all three results and moves the application to `AI_Deliberated`, in a single step. **(COR-03, COR-05)**
11. The assigned broker logs in to Web and asks Core for their applications. Core returns only the applications assigned to them. **(COR-04)**
12. An underwriter logs in to Web and asks Core for applications. Core returns all of them, optionally filtered by status. **(COR-04)**
13. The underwriter approves the application on Web, ticking the BER box if they checked the certificate.
14. Core moves it to `Underwriter_Approved`. It works out the APR from the AI's base APR, and takes off 25 basis points only if the AI marked the BER eligible, a certificate reference exists and the underwriter confirmed it. **(GRN-04)**
15. The underwriter mints the loan note.
16. Core hashes the approved decision with SHA-256, mints the note on the blockchain with that hash and the final APR, then saves the LoanNote and AuditRecord and moves the application to `Funded`, in one step. **(COR-06)**
17. Later, anyone allowed to see the application asks Core to verify it. Core rehashes what Firestore holds now and compares it with the AuditRecord and the hash on-chain, and reports a match or the fields that changed. **(COR-07)**
18. When the loan is repaid or refinanced, the underwriter closes it. Core moves the application and its loan note to `Closed` and saves who closed it, when and why. **(KF-03)**

## Alternative flows

| At step | Condition | What happens |
|---|---|---|
| 2 | No token, or an invalid or expired token | Core returns 401. Nothing is saved |
| 2 | The user's role is not borrower, broker or underwriter | Core returns 403 |
| 3, 5 | A field is missing or invalid | Core returns 400 with a message listing every problem |
| 3, 5, 6 | A broker or underwriter tries to create or value something | Core returns 403. Only borrowers can |
| 5 | The property doesn't exist | Core returns 404 |
| 5, 7 | The property or application belongs to another borrower | Core returns 403 |
| 5 | No brokers exist | The application is saved with no broker (`brokerId` is null) |
| 7 | The application is for a different property, or isn't `Applied` (for example it was already valued) | Core returns 409. Nothing changes |
| 8 to 10 | The AI Engine is down, returns an error, or returns an incomplete response | Core returns 502. Nothing is saved and the application stays `Applied`, so the borrower can try again |
| 11 | A broker asks for an application assigned to another broker | Core returns 403 |
| 13 | The underwriter declines | Notes are required. The application moves to `Declined` and no APR is stored |
| 13 | The application isn't `AI_Deliberated`, for example it was already approved | Core returns 409. The first decision and APR are kept **(GRN-06)** |
| 15 | The application isn't approved, or already has a loan note | Core returns 409. The ledger isn't called |
| 16 | The ledger is down or rejects the mint | Core returns 502. Nothing is saved and the application stays `Underwriter_Approved` |
| 17 | The saved decision was changed after minting | Core reports `match: false` and lists the changed fields |
| 17 | The note isn't on the chain (for example Hardhat was restarted) | Core reports `match: false` with `chainHash: null` |
| 17 | The application hasn't been minted | Core returns 404 |
| 18 | The loan isn't `Funded`, or is already closed | Core returns 409 |
| 18 | The reason is `other` with no notes | Core returns 400 |

## Postconditions

- **Success:** the property, the application, the valuation, the agent report and the committee decision are stored. The application is `AI_Deliberated` and visible to its borrower, its assigned broker and every underwriter. Once approved and minted, it is `Funded`, with a LoanNote and AuditRecord whose hash matches the blockchain.
- **Failure:** no partial results are stored, and the application keeps its previous status.

## Business rules

- Mobile and Web never access the database directly. All database access from the apps is blocked, and every read and write goes through Core.
- A user's role is always read from the database, never from the request.
- Statuses only move forward one step: `Applied` → `AI_Deliberated` → `Underwriter_Approved` → `Funded` → `Closed`. `Declined` is only possible from `AI_Deliberated`. `Closed` and `Declined` are final.
- The AI's recommendation is advisory. Only an underwriter can approve or decline.
- The Green Mortgage discount is always worked out from the base APR, once, at approval. It can't be applied twice.
- Each application can be minted once. Only Core's wallet can mint.

## Design

- **Login check:** request → read Bearer token → Firebase verifies it → look up `users/{uid}` (create as borrower if missing) → check the role → continue to the route.
- **Status rules:** one table in `services/core/src/status.js` lists which status each status may move to. Every route that changes a status checks it there.
- **Broker assignment:** brokers are sorted by id, and a counter in `meta/brokerAssignment` picks the next one. The counter is updated in a transaction, so two applications at once can't get the same turn.
- **Audit hash:** the loan, the underwriter's decision and APR, and the AI results are written as JSON with sorted keys and hashed with SHA-256. The same hash goes in the AuditRecord and on the loan note on-chain, so changing either the decision or the record is detected.

## Test cases

Covered by 209 automated tests in `services/core/tests`, plus 8 contract tests in `blockchain/test`. Every test case is listed in `services/core/README.md`.
