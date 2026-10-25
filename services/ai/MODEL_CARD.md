# Baseline model card — listing-rf-1.0.0

Trained 5 October 2026. Purpose: coursework baseline predicting 2024 Irish advertised dwelling prices within documented scope. Not a current appraisal, sale-price prediction, calibrated lending risk model or approval system.

Design: training-only ColumnTransformer, median numeric imputer, one-hot categorical encoding with unknown categories ignored, RandomForestRegressor (120 trees, minimum leaf 3, max_features 0.8, seed 42, one worker) fitted to log1p(price), inverse expm1 at prediction. A forest is a regression model suited to nonlinear tabular relationships; the median DummyRegressor provides a simple reference. No parameter search or repeated test-set tuning was performed.

Rows: 6460 training, 1613 held out, zero normalized-title group overlap. The serialized model is compressed and kept outside Git (5,779,568 bytes). Exact source/artifact hashes and library versions are in reports/baseline_metrics.json.

| Held-out metric | Model | Training-median baseline |
|---|---:|---:|
| MAE (EUR) | 119,043.67 | 213,368.15 |
| RMSE (EUR) | 201,977.99 | 370,592.45 |
| R² | 0.6822 | -0.0700 |

MAE is the average absolute euro error. RMSE weights large errors more heavily. R² measures explained variation on this split; it is not an accuracy percentage. These errors are substantial. County-level metrics with at least 20 test examples are included in the report; low-count regions and negative regional R² require caution. County alone cannot capture neighbourhood location or condition.

This original baseline has no calibrated interval. Its CLI uses dataset subtypes,
rejects unknown counties/types and maps unsupported BER to Unknown. It remains a
separate reference model; the default API now uses the service model below.
Original raw CSV remains unchanged. Load joblib files only from trusted local builds.

## Service model - listing-coarse-rf-2.0.0

`service_model.py` maps inspected dwelling types to Core's `house`/`apartment`
categories and excludes 101 unmapped Duplex rows. Separate normalized-title groups
give 4,790 training, 1,591 calibration and 1,591 held-out rows, with zero overlap.
The fitted pipeline is the same model family; this is a different split/task,
so its metrics are not a direct before/after comparison with the baseline.

Held-out MAE EUR 123,806.60; RMSE EUR 206,663.60; R² 0.6440. Calibration absolute
residuals give a radius of EUR 280,794.99: nominal coverage 90%, observed held-out
coverage 89.88%. The lower bound is clipped at zero. This broad range is not individual
confidence or evidence of suitability for lending. Full values/hashes are in
`reports/week2_metrics.json`; the ignored artifact is 4,270,404 bytes.

Both models retain historical training filters of 20-600 sqm and 1-10 bedrooms.
Runtime numeric validation accepts any finite positive area and nonnegative
whole bedrooms, with a limitation outside those training filters. A float32
ceiling is applied only to internal numeric feature representations for extreme
values. Model mode accepts the exact BER enum in Core's API contract. Asking
price/application validation follows Core rather than the training filters.
Unrepresentable derived calculations fail with 503 instead of a partial report.

Future work: validation by geography/time, better deduplication, representative
sale data and improved interval usefulness. County-level features cannot resolve
neighbourhood, condition or current-market changes.
