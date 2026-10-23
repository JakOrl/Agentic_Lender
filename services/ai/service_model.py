import argparse
import hashlib
import json
import math
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import GroupShuffleSplit
from valuation_model import (BERS, FEATURES, clean_data, input_limitations, make_pipeline,
                             prediction_frame, score, validate_property_numbers)

VERSION = "listing-coarse-rf-2.0.0"
TYPE_MAP = {name: "house" for name in (
    "Detached", "Semi-D", "Terrace", "House", "Houses", "End of Terrace", "Bungalow", "Townhouse"
)} | {"Apartment": "apartment", "Studio": "apartment"}


class InvalidInput(ValueError):
    pass


class ModelUnavailable(RuntimeError):
    pass


def calibration_radius(residuals):
    values = np.asarray(residuals, dtype=float)
    if len(values) < 10 or not np.isfinite(values).all() or (values < 0).any():
        raise ValueError("Need at least ten finite, nonnegative calibration residuals")
    return float(np.sort(values)[math.ceil((len(values) + 1) * 0.9) - 1])


def train_service(csv, output, report_path):
    data, audit = clean_data(pd.read_csv(csv))
    data["propertyType"] = data.propertyType.map(TYPE_MAP)
    excluded = int(data.propertyType.isna().sum())
    data = data.dropna(subset=["propertyType"])
    if len(data) < 100 or data.group.nunique() < 4:
        raise ValueError("Insufficient supported data or distinct listing groups")
    dev_idx, test_idx = next(GroupShuffleSplit(test_size=0.2, random_state=42).split(data, groups=data.group))
    development, test = data.iloc[dev_idx], data.iloc[test_idx]
    train_idx, cal_idx = next(GroupShuffleSplit(test_size=0.25, random_state=43).split(development, groups=development.group))
    training, calibration = development.iloc[train_idx], development.iloc[cal_idx]
    groups = [set(part.group) for part in (training, calibration, test)]
    if any(groups[a] & groups[b] for a, b in ((0, 1), (0, 2), (1, 2))):
        raise ValueError("Listing group leakage")
    model = make_pipeline().fit(training[FEATURES], training.price)
    radius = calibration_radius(np.abs(calibration.price.to_numpy() - model.predict(calibration[FEATURES])))
    predicted = model.predict(test[FEATURES])
    bundle = {"model": model, "version": VERSION, "features": FEATURES,
              "counties": sorted(training.county.unique()), "types": sorted(training.propertyType.unique()),
              "radius_eur": radius, "nominal_coverage": 0.9}
    output.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, output, compress=3)
    report = {"model_version": VERSION, "source_sha256": hashlib.sha256(csv.read_bytes()).hexdigest(),
              "artifact_sha256": hashlib.sha256(output.read_bytes()).hexdigest(),
              "artifact_bytes": output.stat().st_size, "cleaned_rows": audit["retained_rows"],
              "excluded_unmapped_rows": excluded, "train_rows": len(training),
              "calibration_rows": len(calibration), "test_rows": len(test), "group_overlap": 0,
              "split_seeds": [42, 43], "model": score(test.price, predicted),
              "interval_radius_eur": radius, "nominal_coverage": 0.9,
              "held_out_coverage": float((np.abs(test.price.to_numpy() - predicted) <= radius).mean())}
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2) + "\n")
    return report


class ServiceValuer:
    def __init__(self, path):
        try:
            self.bundle = joblib.load(path)
            b = self.bundle
            if (b["version"] != VERSION or b["features"] != FEATURES
                    or set(b["types"]) != {"house", "apartment"} or not b["counties"]
                    or not callable(b["model"].predict) or b["nominal_coverage"] != 0.9
                    or not math.isfinite(b["radius_eur"]) or b["radius_eur"] <= 0):
                raise ValueError("Invalid service-model metadata")
        except Exception as exc:
            raise ModelUnavailable("Service model unavailable; train with the pinned environment") from exc

    def evaluate(self, prop, requested):
        try:
            validate_property_numbers(prop)
        except ValueError as exc:
            raise InvalidInput(str(exc)) from exc
        counties = {c.casefold(): c for c in self.bundle["counties"]}
        county = counties.get(prop["county"].strip().casefold())
        if county is None or prop["propertyType"] not in self.bundle["types"]:
            raise InvalidInput("Unsupported county or propertyType; use house or apartment")
        row = {key: prop[key] for key in FEATURES}
        row["county"] = county
        row["berRating"] = prop["berRating"] if prop["berRating"] in BERS else "Unknown"
        try:
            estimate = float(self.bundle["model"].predict(prediction_frame(row))[0])
            if not math.isfinite(estimate) or estimate <= 0:
                raise ValueError("Invalid prediction")
        except Exception as exc:
            raise ModelUnavailable("Model inference failed") from exc
        radius = self.bundle["radius_eur"]
        return {"estimatedValue": round(estimate, 2),
                "confidenceRange": [round(max(0, estimate - radius), 2), round(estimate + radius, 2)],
                "modelVersion": VERSION, "predictionStatus": "model_generated_listing_price_proxy",
                "confidenceScore": 0.0, "confidenceScoreAvailable": False,
                "nominalIntervalCoverage": 0.9, "intervalMethod": "separate_calibration_absolute_residual",
                "verifiedLtv": round(requested / estimate, 6),
                "askingPriceVariancePercent": round((prop["askingPrice"] / estimate - 1) * 100, 4),
                "limitations": ["2024 advertised-price proxy; not a current professional valuation",
                                "Model-based LTV is not independently verified",
                                "Nominal interval coverage assumes comparable listings; no per-property guarantee"] + input_limitations(prop)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=Path(__file__).parent / "models/service_model.joblib")
    parser.add_argument("--report", type=Path, default=Path(__file__).parent / "reports/week2_metrics.json")
    args = parser.parse_args()
    print(json.dumps(train_service(args.data, args.output, args.report), indent=2))
