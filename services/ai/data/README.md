# AL-AI Dataset and Model Plan

## Selected foundation dataset

**Ireland House Properties Dataset 2024**  
Kaggle identifier: `adnankhalid007/ireland-house-properties-dataset-2024`  
Source: <https://www.kaggle.com/datasets/adnankhalid007/ireland-house-properties-dataset-2024>

The Kaggle page describes a Daft.ie residential-listing dataset with price,
bedrooms, bathrooms, property type, floor area, BER rating, coordinates, area,
county, views, descriptive features and construction date. The page states an
MIT licence.

This is third-party listing data, not an official record of completed sale
prices. Asking-price bias, collection bias, duplicates, stale listings and data
quality issues must be documented before any model is described as useful.

## Local download

Raw data stays in this directory and is ignored by Git. Using the official
Kaggle CLI after configuring credentials outside the repository:

```bash
cd services/ai/data
kaggle datasets download \
  -d adnankhalid007/ireland-house-properties-dataset-2024
unzip ireland-house-properties-dataset-2024.zip -d raw
shasum -a 256 ireland-house-properties-dataset-2024.zip
```

Never commit a Kaggle token, raw archive, extracted CSV, cleaned dataset or model
artefact. `DATA_PROFILE.md` records the verified local file metadata without
including the data itself.

## Candidate model fields

| Contract field | Dataset field | Planned handling |
|---|---|---|
| `askingPrice` / target | `Price` | Parse numeric and `AMV:` formats; retain provenance |
| `sizeSqm` | `Floor Area (m2)` | Reject non-positive values; investigate outliers |
| `bedrooms` | `Number of Bedrooms` | Parse integer; inspect extreme/non-dwelling rows |
| property type | `Property Type` | Normalise categories; exclude/model sites separately |
| `berRating` | `BER Rating` | Validate known categories; retain unknown explicitly |
| `county` | `County` | Normalise names; keep an unknown category |
| locality | `Area` | Assess sparsity and overfitting risk |
| optional geography | latitude/longitude | Validate Irish bounds and privacy/leakage risk |

## Later training gate

The synthetic fixture must not be replaced until the repository contains:

1. a reproducible raw-data record and checksum;
2. a reviewed cleaning and missingness report;
3. duplicate/leakage-safe training and test splits;
4. simple baseline comparisons;
5. holdout MAE, RMSE, median absolute error and R-squared;
6. error breakdowns by county, property type, price band and BER availability;
7. a versioned preprocessing/model artefact;
8. evidence-based prediction intervals;
9. tests mapping Core contract fields to the trained features;
10. a model card explaining limitations and intended use.

Until those gates pass, the API retains:

```text
mode: synthetic_fixture
predictionStatus: synthetic_not_model_generated
```

