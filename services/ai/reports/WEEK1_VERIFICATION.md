# Verification status - 25 October 2026

The Week 1 baseline commits are in main; the later service model, committee and
input-validation corrections are on `AL_AI`. All 44 AI tests passed on
25 October, including the provisional all-accepted-BER rule and unchanged human
approval/discount-application boundary. The 23 October checks also passed in a
fresh Python 3.11 environment:
19 Core-validator/AI HTTP comparisons, full retraining with identical metrics and
artifact hashes, and missing-dependency fixture/fallback checks. See
[the AI README](../README.md#sprint-1) for the short Sprint 1 record. COR-05 is
implemented; real-model Firestore verification remains outstanding.

The dated sections below preserve the earlier verification results.

# Week 1 verification

## Recorded checks — 13 October 2026

23/23 unittest cases passed in both the existing service environment and a fresh temporary Python 3.11 environment with the Week 1 dependencies. Six tests cover the existing API fixture; seventeen cover model training, cleaning and prediction. Additional tests cover blank county/title, missing CSV columns, comma-formatted prices, insufficient rows/title groups, malformed property objects/categories, numeric boundaries and unknown BER. The original fixture remains schemaVersion 1.0.0, synthetic_fixture mode and humanReviewRequired=true; app.py and ai-schema.md match the latest main versions checked during this review.

Full retraining with the revised source reproduced reports/baseline_metrics.json exactly, including CSV hash, sequential cleaning counts, 6,460 training/1,613 held-out rows, all metrics and the 5,779,568-byte model checksum. Training and prediction work without cloud credentials or provider calls. The added validation checks do not change the trained artifact on the inspected dataset. No new network HTTP smoke run is claimed; API checks used Flask's test client.

## Current local checks — 16 October 2026

After merging fetched main (`58059e9`) into AL_AI in local merge commit
`50b2097`, all 23 tests passed again in the existing Python 3.11 service
environment. The API fixture and AI schema remain unchanged from main.
The source CSV and saved model hashes match `baseline_metrics.json`.
Dependency consistency passed (`pip check`) earlier on the same date. No new
full retraining, fresh environment installation or network HTTP smoke run
is claimed for this date.

Part one is commit `7eb1644`. JakOrl reviewed PR #16, left the comment
"Good job", and merged it into main as `58059e9` on 16 October 2026.
This part-two package adds the results, model card, proposed agent approach,
verification record, README overview and updated assistance declaration.
Local AL_AI contains the fetched main history. Raw data, model binaries,
caches and the environment remain excluded from the changes.
Part-two teammate review and merge remain outstanding. Sharing and agreement
on the proposed agent approach are separate team actions, not claimed here.
