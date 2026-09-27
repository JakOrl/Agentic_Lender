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

