# Downloaded Dataset Profile

**Profile date:** 21 September 2026
**Source:** <https://www.kaggle.com/datasets/adnankhalid007/ireland-house-properties-dataset-2024>

The raw archive and CSV remain local under the Git-ignored `data/` directory.

## Acquisition record

| Item | Verified value |
|---|---|
| Archive | `ireland-house-properties-dataset-2024.zip` |
| Archive bytes | 1,547,449 |
| Archive SHA-256 | `eef29f18db6d3ff90a00537a4697ba0d403d799a3eb6ade51f22fe645c9c7571` |
| Archive integrity | Passed `unzip -t` |
| Extracted file | `daft_housing_data.csv` |
| CSV bytes | 4,185,875 |
| CSV SHA-256 | `d4c1ea0be20fa1b6b4720dcdea92fb8bda22b209efc4174689ff319f4d40ec4c` |
| Data rows | 14,289, excluding the header |
| Columns | 14 |
| Licence evidence | Kaggle page states MIT; archive contains no separate licence file |

The catalogue page says 14,259 entries, while the downloaded CSV contains
14,289 data rows. The training record must use the inspected file count and hash.

## Downloaded headers

`Title`, `Price`, `Number of Bedrooms`, `Number of Bathrooms`, `Property Type`,
`Floor Area (m2)`, `BER Rating`, `Latitude`, `Longitude`, `Listing Views`, `Area`,
`County`, `Features`, `Date of Construction`.

## First-pass findings

| Finding | Count / range | Implication |
|---|---:|---|
| Exact duplicate rows | 8 | Deduplicate before splitting |
| Non-numeric `Price` strings | 1,400 | Parse `AMV:` explicitly; do not silently discard |
| `Site` property type | 2,713 | Exclude from a dwelling AVM or model separately |
| Non-numeric floor area | 2,714 | Mostly `N/A`; never coerce silently to zero |
| Maximum numeric floor area | 1,821,087 m2 | Investigate as an extreme outlier |
| Missing latitude/longitude | 30 each | Decide whether geography is required |
| Missing area/county | 1 each | Reject or map only with documented evidence |
| Missing features text | 5,115 | Exclude free text from the baseline |
| Construction year `NA` | 7,421 | Treat as missing inside the fitted pipeline |
| Numeric construction-year range | 1760-2024 | Validate plausibility and chronology |
| Unexpected BER `SI_666` | 843 | Verify meaning or map to explicit unknown |
| BER `N/A` | 3,098 | Preserve missingness |
| Bedroom range | 0-36 | Investigate extremes and non-dwellings |
| Bathroom range | 0-25 | Investigate extremes |
| Numeric price range | EUR 12,500-EUR 35,000,000 | Review non-comparable land/luxury records |

These observations are profiling evidence, not an approved cleaning policy.
Every later exclusion and transformation must be recorded.

## Week 1 cleaning policy — 5 October 2026

Kaggle public metadata API was checked on 5 October 2026 and returned licenseName MIT for adnankhalid007/ireland-house-properties-dataset-2024. URL: https://www.kaggle.com/api/v1/datasets/list?search=ireland-house-properties-dataset-2024 . This verifies the publisher's licence label; the downloaded archive still has no separate licence text. Original CSV SHA-256 is recorded in reports/baseline_metrics.json and matches the acquisition record above. No raw data is redistributed.

The target is advertised listing Price, not verified sale price. Features are County, Floor Area (m2), Number of Bedrooms, Property Type and BER Rating, renamed to county, sizeSqm, bedrooms, propertyType and berRating. Asking price is never a predictor. Title is used only for group splitting and never fed to the model. Bathrooms, latitude/longitude, area, views, construction year and free text are excluded because they are absent from the current Core property contract or unsuitable for this initial baseline.

Fixed scope: dwelling types Detached, Semi-D, Terrace, End of Terrace, Apartment, Bungalow, Duplex, Townhouse, House, Houses and Studio; exclude Sites and ambiguous Property/New Homes. Strip price whitespace and commas, require ordinary numeric prices EUR 50,000–3,000,000. AMV auction guide prices and other unparseable strings are excluded, not silently treated as normal listing prices. Require floor area 20–600 m² and integer bedrooms 1–10. These are declared prototype scope limits, not rules learned from the held-out data. This excludes some legitimate small/large/luxury properties as well as obvious unit errors. Do not claim coverage outside these limits.

Drop exact duplicate rows first. Apply the filters sequentially, then require nonmissing, nonblank County and Title. Unknown, N/A, exempt or unexpected BER values become Unknown; no fake rating is imputed. Numerical imputation is inside the fitted pipeline and fitted on training data only (scope checks already reject missing size/bedrooms). Categorical encoding is fitted on training data only. No winsorization, clipping, inferred area units or invented counties.

The 13 October 2026 local revision rejects whitespace-only County/Title values and gives a clear error for missing required columns. The publisher's licence label above is historical evidence from 5 October, not a new licence check. AI assistance was used for the original profile and this revision; the full declaration and confirmed model details must be completed before proposing this work for review.

Sequential exclusion counts (nonoverlapping; AMV count is diagnostic and overlaps exclusions):

| Step | Rows |
|---|---:|
| raw_rows | 14289 |
| exact_duplicates_removed | 8 |
| non_dwelling_removed | 2739 |
| invalid_or_nonstandard_price_removed | 992 |
| invalid_size_removed | 2243 |
| invalid_bedrooms_removed | 31 |
| missing_county_or_title_removed | 203 |
| retained_rows | 8073 |
| unknown_ber_retained | 471 |

Split the cleaned data approximately 80/20 using GroupShuffleSplit, seed 42, grouping normalized listing titles. Relistings with identical normalized titles cannot cross sets. Similar addresses with different titles can still cross sets; geographic and temporal independence are not proven. No reliable listing date is available, so there is no future-market validation. The test set was used to report this fixed baseline, not to select hyperparameters. No claimed causal effect of BER.
