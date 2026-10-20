# GRN-01: proposed green mortgage rule

Team agreement pending. This is a coursework product proposal, not a bank product or regulatory rule.

- Proposed eligible BER grades: A1, A2, A3, B1, B2 and B3. C1–G, missing, invalid and Unknown do not qualify.
- Core/underwriter must verify official BER proof, certificate/reference, validity and the match to the financed property. A typed rating or uploaded file alone is insufficient. Resolve mismatched, expired or superseded evidence first.
- Proposed discount: subtract **0.25 percentage points (25 basis points)** from the approved base APR; 4.00% becomes 3.75%. This is not a 25% reduction.
- Core stores the approved baseline and verified proof/reviewer/time. Apply the discount once, idempotently, from that baseline; repeated requests must not compound it. Baselines below 0.25% require separate review.
- AI returns provisional eligibility only. `greenDiscountApplied` stays false; missing/unverified proof retains the baseline APR. Only an authorised human through Core applies a discount or changes a LoanNote.
- Do not send identity, address or certificate documents to the AI service. A2/B3 versus C1/Unknown boundaries are tested locally; official proof checks, persistence and repeat-request handling remain Core integration work.

The team must agree this rule before integration. No team notification or agreement is claimed by this file.
