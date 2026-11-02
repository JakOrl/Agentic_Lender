import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from service_model import InvalidInput, ModelUnavailable, ServiceValuer, calibration_radius


class ServiceModelTests(unittest.TestCase):
    def setUp(self):
        self.valuer = ServiceValuer(ROOT / "models/service_model.joblib")
        self.prop = json.loads((ROOT / "examples/example_request.json").read_text())["property"]

    def test_coarse_categories_reload_and_changing_input(self):
        a = self.valuer.evaluate(self.prop, 200000)
        again = ServiceValuer(ROOT / "models/service_model.joblib").evaluate(self.prop, 200000)
        b = self.valuer.evaluate({**self.prop, "sizeSqm": 250}, 200000)
        apartment = self.valuer.evaluate({**self.prop, "propertyType": "apartment"}, 200000)
        self.assertEqual(a, again)
        self.assertNotEqual(a["estimatedValue"], b["estimatedValue"])
        self.assertGreater(apartment["estimatedValue"], 0)
        self.assertLess(a["confidenceRange"][0], a["estimatedValue"])
        self.assertGreater(a["confidenceRange"][1], a["estimatedValue"])
        self.assertAlmostEqual(a["verifiedLtv"], 200000 / a["estimatedValue"], places=5)

    def test_unknown_county_type_and_ber(self):
        for change in ({"county": "Mars"}, {"propertyType": "Detached"}):
            with self.subTest(change=change), self.assertRaises(InvalidInput):
                self.valuer.evaluate({**self.prop, **change}, 200000)
        unknown = self.valuer.evaluate({**self.prop, "berRating": "Unknown"}, 200000)
        self.assertEqual(unknown, self.valuer.evaluate({**self.prop, "berRating": "invalid"}, 200000))

    def test_core_positive_area_and_nonnegative_whole_bedrooms(self):
        for size, bedrooms in ((5e-324, 0), (19.99, 10), (600.01, 0),
                               (1000000, 11), (112, 100), (sys.float_info.max, sys.float_info.max), (10**400, 10**400)):
            with self.subTest(size=size, bedrooms=bedrooms):
                result = self.valuer.evaluate({**self.prop, "sizeSqm": size, "bedrooms": bedrooms}, 200000)
                self.assertGreater(result["estimatedValue"], 0)
                self.assertTrue(any("original training filters" in item for item in result["limitations"]))
        for change in ({"sizeSqm": 0}, {"sizeSqm": -1}, {"sizeSqm": float("inf")},
                       {"bedrooms": -1}, {"bedrooms": float("inf")}, {"bedrooms": 0.5}):
            with self.subTest(change=change), self.assertRaises(InvalidInput):
                self.valuer.evaluate({**self.prop, **change}, 200000)

    def test_missing_corrupt_and_wrong_model(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "bad.joblib"
            with self.assertRaises(ModelUnavailable):
                ServiceValuer(path)
            path.write_bytes(b"invalid")
            with self.assertRaises(ModelUnavailable):
                ServiceValuer(path)
        with self.assertRaises(ModelUnavailable):
            ServiceValuer(ROOT / "models/baseline.joblib")

    def test_nonfinite_prediction_fails(self):
        for value in (np.nan, np.inf, -1):
            with self.subTest(value=value), patch.object(self.valuer.bundle["model"], "predict", return_value=[value]):
                with self.assertRaises(ModelUnavailable):
                    self.valuer.evaluate(self.prop, 200000)

    def test_calibration_rank_and_rejection(self):
        self.assertEqual(calibration_radius(range(1, 11)), 10)
        for values in ([1] * 9, [float("nan")] * 10, [-1] * 10):
            with self.subTest(values=values), self.assertRaises(ValueError):
                calibration_radius(values)
