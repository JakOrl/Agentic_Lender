import sys
import unittest
from unittest.mock import patch
from pathlib import Path
import pandas as pd
from sklearn.model_selection import GroupShuffleSplit
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from valuation_model import clean_data, make_pipeline, predict_property, train, FEATURES
ROOT = Path(__file__).resolve().parents[1]

class CleaningTests(unittest.TestCase):
    def row(self, **changes):
        item = {"Title": "One Cork House", "County": "Cork", "Price": "300000",
                "Floor Area (m2)": "100", "Number of Bedrooms": "3",
                "Property Type": "Detached", "BER Rating": "B2"}
        item.update(changes)
        return item

    def test_invalid_records_and_duplicates_are_excluded(self):
        rows = [self.row(), self.row(), self.row(Title="Site", **{"Property Type":"Site"}),
                self.row(Title="Bad area", **{"Floor Area (m2)":"0.5"}),
                self.row(Title="Auction", Price="AMV: 200000"),
                self.row(Title="Missing county", County=None)]
        clean, audit = clean_data(pd.DataFrame(rows))
        self.assertEqual(len(clean), 1)
        self.assertEqual(audit["exact_duplicates_removed"], 1)
        self.assertEqual(float(clean.iloc[0].price), 300000)

    def test_unknown_ber_is_retained_without_fake_energy_rating(self):
        clean, _ = clean_data(pd.DataFrame([self.row(**{"BER Rating":"SI_666"})]))
        self.assertEqual(clean.iloc[0].berRating, "Unknown")

    def test_missing_columns_have_a_clear_error(self):
        with self.assertRaisesRegex(ValueError, "missing required columns"):
            clean_data(pd.DataFrame({"Price": [300000]}))

    def test_blank_county_and_title_are_excluded(self):
        rows = [self.row(), self.row(Title="   "), self.row(County="  ")]
        clean, audit = clean_data(pd.DataFrame(rows))
        self.assertEqual(len(clean), 1)
        self.assertEqual(audit["missing_county_or_title_removed"], 2)

    def test_comma_prices_are_parsed(self):
        clean, _ = clean_data(pd.DataFrame([self.row(Price=" 300,000 ")]))
        self.assertEqual(float(clean.iloc[0].price), 300000)

    def test_training_rejects_insufficient_cleaned_data(self):
        with patch("valuation_model.pd.read_csv", return_value=pd.DataFrame([self.row()])):
            with self.assertRaisesRegex(ValueError, "at least 100 rows"):
                train(Path("unused.csv"), Path("unused-models"))

    def test_training_rejects_a_single_title_group(self):
        rows = [self.row(Price=str(200000+i)) for i in range(100)]
        with patch("valuation_model.pd.read_csv", return_value=pd.DataFrame(rows)):
            with self.assertRaisesRegex(ValueError, "two distinct"):
                train(Path("unused.csv"), Path("unused-models"))

    def test_predictors_exclude_target_asking_price_and_title(self):
        self.assertNotIn("price", FEATURES)
        self.assertNotIn("askingPrice", FEATURES)
        self.assertNotIn("group", FEATURES)
        self.assertNotIn("Title", FEATURES)

    def test_relisted_titles_cannot_cross_split(self):
        rows = [self.row(Title=f"House {i//2}", Price=str(200000+i*1000)) for i in range(40)]
        data, _ = clean_data(pd.DataFrame(rows))
        a,b = next(GroupShuffleSplit(test_size=.2, random_state=42).split(data, groups=data.group))
        self.assertFalse(set(data.iloc[a].group) & set(data.iloc[b].group))

    def test_preprocessor_is_fitted_only_on_training_data(self):
        train, _ = clean_data(pd.DataFrame([self.row(Title=str(i)) for i in range(10)]))
        model = make_pipeline().fit(train[FEATURES], train.price)
        encoder = model.regressor_.named_steps["preprocess"].named_transformers_["categorical"]
        self.assertEqual(list(encoder.categories_[0]), ["Cork"])
        test = train[FEATURES].iloc[:1].copy()
        test["county"] = "Dublin"
        self.assertGreater(float(model.predict(test)[0]), 0)

class SavedModelTests(unittest.TestCase):
    def setUp(self):
        self.artifact = ROOT / "models/baseline.joblib"
        self.property = {"county":"Cork", "sizeSqm":112, "bedrooms":3,
                         "propertyType":"Detached", "berRating":"B2"}

    def test_saved_model_predicts_and_reloads_consistently(self):
        a = predict_property(self.artifact, self.property)
        b = predict_property(self.artifact, self.property)
        self.assertEqual(a,b)
        self.assertTrue(50000 < a["estimatedListingPrice"] < 3000000)
        self.assertEqual(a["modelVersion"], "listing-rf-1.0.0")

    def test_invalid_inputs_rejected(self):
        for patch in [{"sizeSqm":-1}, {"sizeSqm":float("nan")}, {"bedrooms":True},
                      {"bedrooms":2.5}, {"county":"Unknown"}, {"propertyType":"Site"}]:
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                predict_property(self.artifact, {**self.property, **patch})

    def test_missing_inputs_rejected(self):
        with self.assertRaises(ValueError):
            predict_property(self.artifact, {"county":"Cork"})

    def test_non_object_inputs_rejected(self):
        for value in (None, [], "Cork", 42):
            with self.subTest(value=value), self.assertRaises(ValueError):
                predict_property(self.artifact, value)

    def test_malformed_categorical_inputs_rejected(self):
        for change in ({"county": None}, {"county": " "},
                       {"propertyType": []}, {"berRating": []}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                predict_property(self.artifact, {**self.property, **change})

    def test_numeric_scope_boundaries_rejected(self):
        for change in ({"sizeSqm": True}, {"sizeSqm": float("inf")},
                       {"sizeSqm": 0}, {"sizeSqm": -1}, {"sizeSqm": "100"},
                       {"bedrooms": -1}, {"bedrooms": float("inf")}, {"bedrooms": float("nan")}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                predict_property(self.artifact, {**self.property, **change})

    def test_core_positive_area_and_nonnegative_whole_bedrooms_are_accepted(self):
        for size, bedrooms in ((5e-324, 0), (0.5, 0), (19.99, 10), (600.01, 0),
                               (1000000, 11), (112, 100), (sys.float_info.max, sys.float_info.max), (10**400, 10**400)):
            with self.subTest(size=size, bedrooms=bedrooms):
                result = predict_property(self.artifact, {**self.property, "sizeSqm": size, "bedrooms": bedrooms})
                self.assertGreater(result["estimatedListingPrice"], 0)
                self.assertTrue(any("original training filters" in item for item in result["limitations"]))

    def test_unknown_ber_predictions_do_not_invent_a_rating(self):
        a = predict_property(self.artifact, {**self.property, "berRating": None})
        b = predict_property(self.artifact, {**self.property, "berRating": "SI_666"})
        self.assertEqual(a, b)

if __name__ == "__main__": unittest.main()
