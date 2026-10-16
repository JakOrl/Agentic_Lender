# Week 1 verification

## Recorded checks — 13 October 2026

23/23 unittest cases passed in both the existing service environment and a fresh temporary Python 3.11 environment with the Week 1 dependencies. Six tests cover the existing API fixture; seventeen cover model training, cleaning and prediction. Additional tests cover blank county/title, missing CSV columns, comma-formatted prices, insufficient rows/title groups, malformed property objects/categories, numeric boundaries and unknown BER. The original fixture remains schemaVersion 1.0.0, synthetic_fixture mode and humanReviewRequired=true; app.py and ai-schema.md match the latest main versions checked during this review.

Full retraining with the revised source reproduced reports/baseline_metrics.json exactly, including CSV hash, sequential cleaning counts, 6,460 training/1,613 held-out rows, all metrics and the 5,779,568-byte model checksum. Training and prediction work without cloud credentials or provider calls. The added validation checks do not change the trained artifact on the inspected dataset. No new network HTTP smoke run is claimed; API checks used Flask's test client.

## Current local checks — 16 October 2026

After merging fetched main (`bfe38be`) into AL_AI in local merge commit
`d4fa276`, all 23 tests passed again in the existing Python 3.11 service
environment. The API fixture and AI schema remain unchanged from main.
The source CSV and saved model hashes match `baseline_metrics.json`.
Dependency consistency passed (`pip check`). No new full retraining, fresh
environment installation or network HTTP smoke run is claimed for this date.

Part one is commit `7eb1644`, published on AL_AI in open PR #16. It has not
been reviewed or merged in the state checked on 16 October. This evidence
and handoff package forms the local part-two commit; it has not been pushed. Local AL_AI contains the fetched main history. Raw data,
model binaries, caches and the environment remain excluded from the commit.
Team review, merge and sharing the proposed agent approach remain outstanding.
