"""Week 1 listing-price baseline. No API or lending decisions are changed."""
from pathlib import Path
import argparse
import hashlib
import json
import platform
import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

VERSION = "listing-rf-1.0.0"
FEATURES = ["county", "sizeSqm", "bedrooms", "propertyType", "berRating"]
NUMERIC = ["sizeSqm", "bedrooms"]
CATEGORICAL = ["county", "propertyType", "berRating"]
TYPES = {"Detached", "Semi-D", "Terrace", "House", "Houses", "Studio", "End of Terrace", "Apartment", "Bungalow", "Duplex", "Townhouse"}
BERS = {"A1", "A2", "A3", "B1", "B2", "B3", "C1", "C2", "C3", "D1", "D2", "E1", "E2", "F", "G"}

def validate_property_numbers(property_data):
    size, bedrooms = property_data.get("sizeSqm"), property_data.get("bedrooms")
    if (isinstance(size, bool) or not isinstance(size, (int, float)) or size <= 0
            or (isinstance(size, float) and not np.isfinite(size))):
        raise ValueError("sizeSqm must be a finite number greater than 0")
    if (isinstance(bedrooms, bool) or not isinstance(bedrooms, (int, float))
            or (isinstance(bedrooms, float) and not np.isfinite(bedrooms))
            or bedrooms < 0 or bedrooms % 1):
        raise ValueError("bedrooms must be a finite whole number, 0 or more")

def prediction_frame(row):
    row = row.copy()
    for key in NUMERIC:
        row[key] = min(row[key], float(np.finfo(np.float32).max))
    return pd.DataFrame([row])

def input_limitations(property_data):
    if not 20 <= property_data["sizeSqm"] <= 600 or not 1 <= property_data["bedrooms"] <= 10:
        return ["Input is outside the saved model's original training filters; prediction is less supported"]
    return []

def clean_data(raw):
    """Fixed domain rules, no learned thresholds or price-derived predictors."""
    required = {"Title", "County", "Price", "Floor Area (m2)",
                "Number of Bedrooms", "Property Type", "BER Rating"}
    missing = required - set(raw.columns)
    if missing:
        raise ValueError(f"Dataset is missing required columns: {sorted(missing)}")
    audit = {"raw_rows": len(raw), "exact_duplicates_removed": int(raw.duplicated().sum())}
    frame = raw.drop_duplicates().copy()
    price_text = frame["Price"].astype(str).str.strip()
    audit["amv_rows_excluded"] = int(price_text.str.startswith("AMV:").sum())
    price = pd.to_numeric(price_text.str.replace(",", "", regex=False), errors="coerce")
    size = pd.to_numeric(frame["Floor Area (m2)"], errors="coerce")
    beds = pd.to_numeric(frame["Number of Bedrooms"], errors="coerce")
    rules = [
        ("non_dwelling_removed", frame["Property Type"].isin(TYPES)),
        ("invalid_or_nonstandard_price_removed", price.between(50000, 3000000)),
        ("invalid_size_removed", size.between(20, 600)),
        ("invalid_bedrooms_removed", beds.between(1, 10) & beds.mod(1).eq(0)),
        ("missing_county_or_title_removed",
         frame["County"].fillna("").astype(str).str.strip().ne("")
         & frame["Title"].fillna("").astype(str).str.strip().ne("")),
    ]
    for name, mask in rules:
        audit[name] = int((~mask.loc[frame.index]).sum())
        frame = frame.loc[mask.loc[frame.index]].copy()
    result = pd.DataFrame({
        "county": frame["County"].str.strip(), "sizeSqm": size.loc[frame.index],
        "bedrooms": beds.loc[frame.index], "propertyType": frame["Property Type"],
        "berRating": frame["BER Rating"].where(frame["BER Rating"].isin(BERS), "Unknown"),
        "price": price.loc[frame.index],
        "group": frame["Title"].str.lower().str.replace(r"\s+", " ", regex=True).str.strip(),
    }).reset_index(drop=True)
    audit["unknown_ber_retained"] = int(result.berRating.eq("Unknown").sum())
    audit["retained_rows"] = len(result)
    return result, audit

def make_pipeline():
    preprocess = ColumnTransformer([
        ("numeric", SimpleImputer(strategy="median"), NUMERIC),
        ("categorical", OneHotEncoder(handle_unknown="ignore", sparse_output=False), CATEGORICAL),
    ])
    estimator = Pipeline([("preprocess", preprocess), ("forest", RandomForestRegressor(
        n_estimators=120, min_samples_leaf=3, max_features=0.8, random_state=42, n_jobs=1))])
    return TransformedTargetRegressor(regressor=estimator, func=np.log1p, inverse_func=np.expm1)

def score(actual, predicted):
    return {"mae_eur": float(mean_absolute_error(actual, predicted)),
            "rmse_eur": float(np.sqrt(mean_squared_error(actual, predicted))),
            "r_squared": float(r2_score(actual, predicted))}

def train(csv_path, output):
    raw = pd.read_csv(csv_path)
    data, audit = clean_data(raw)
    if len(data) < 100:
        raise ValueError("Insufficient cleaned data: need at least 100 rows")
    if data.group.nunique() < 2:
        raise ValueError("Need at least two distinct listing-title groups to split data")
    # Titles stay out of predictors; group by normalized title to reduce relisting leakage.
    train_idx, test_idx = next(GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
                              .split(data, groups=data.group))
    training, testing = data.iloc[train_idx], data.iloc[test_idx]
    assert not set(training.group) & set(testing.group)
    model = make_pipeline()
    model.fit(training[FEATURES], training.price)
    predicted = model.predict(testing[FEATURES])
    dummy = DummyRegressor(strategy="median").fit(training[FEATURES], training.price)
    output.mkdir(parents=True, exist_ok=True)
    artifact = output / "baseline.joblib"
    joblib.dump({"model": model, "version": VERSION, "features": FEATURES,
                 "counties": sorted(training.county.unique().tolist()),
                 "property_types": sorted(training.propertyType.unique().tolist())}, artifact, compress=3)
    report = {"model_version": VERSION, "target": "2024 advertised listing price; not achieved sale value",
              "source_sha256": hashlib.sha256(csv_path.read_bytes()).hexdigest(),
              "cleaning": audit, "train_rows": len(training), "test_rows": len(testing),
              "split": "GroupShuffleSplit by normalized listing title; 80/20; seed 42",
              "group_overlap": 0, "model": score(testing.price, predicted),
              "median_baseline": score(testing.price, dummy.predict(testing[FEATURES])),
              "artifact_sha256": hashlib.sha256(artifact.read_bytes()).hexdigest(),
              "artifact_bytes": artifact.stat().st_size,
              "versions": {"python": platform.python_version(), "sklearn": sklearn.__version__,
                           "pandas": pd.__version__, "numpy": np.__version__, "joblib": joblib.__version__}}
    for county, subset in testing.groupby("county"):
        if len(subset) >= 20:
            report.setdefault("county_metrics", {})[county] = {"rows": len(subset), **score(subset.price, model.predict(subset[FEATURES]))}
    return report

def predict_property(artifact_path, property_data):
    """Load only our locally generated trusted joblib artifact."""
    if not isinstance(property_data, dict):
        raise ValueError("Property must be a dictionary")
    required = set(FEATURES)
    if required - property_data.keys():
        raise ValueError("Missing required property fields")
    validate_property_numbers(property_data)
    for field in ("county", "propertyType"):
        if not isinstance(property_data[field], str) or not property_data[field].strip():
            raise ValueError(f"{field} must be a nonempty string")
    if property_data["berRating"] is not None and not isinstance(property_data["berRating"], str):
        raise ValueError("berRating must be a string or null for unknown")
    bundle = joblib.load(artifact_path)
    if property_data["county"] not in bundle["counties"] or property_data["propertyType"] not in bundle["property_types"]:
        raise ValueError("Unknown county or unsupported property type")
    row = {key: property_data[key] for key in FEATURES}
    row["berRating"] = row["berRating"] if row["berRating"] in BERS else "Unknown"
    value = float(bundle["model"].predict(prediction_frame(row))[0])
    return {"estimatedListingPrice": round(value, 2), "modelVersion": bundle["version"],
            "limitations": ["2024 listing-price proxy, not achieved sale price or current market appraisal",
                            "No calibrated confidence interval; no lending decision"] + input_limitations(property_data)}

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=Path(__file__).parent / "models")
    parser.add_argument("--report", type=Path, default=Path(__file__).parent / "reports/baseline_metrics.json")
    args = parser.parse_args()
    report = train(args.data, args.output)
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))
