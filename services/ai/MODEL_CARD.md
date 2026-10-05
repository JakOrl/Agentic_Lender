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

The model has no calibrated uncertainty interval. No confidence score is invented. Generic house from the existing API needs an agreed mapping/subtype strategy before Week 2 integration. The prediction function rejects unknown counties/types and invalid numeric scope; unsupported BER maps to Unknown. Original raw CSV remains unchanged. Joblib artifacts must come only from a trusted local build.

Future work: validation by geography/time, better deduplication, more representative sale data, justified interval calibration and model input compatibility. Do not change the current API fixture until the combined Sprint 1 response is ready.
