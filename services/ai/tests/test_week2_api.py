import json
import sys
import unittest
from copy import deepcopy
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app import create_app
from service_model import ModelUnavailable


class Week2ApiTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app({"AI_MODE": "model", "ALLOW_FIXTURE_FALLBACK": True})
        self.client = self.app.test_client()
        self.payload = json.loads((ROOT / "examples/example_request.json").read_text())

    def test_health_contract_and_request_identity(self):
        health = self.client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json["mode"], "model_demo")
        r = self.client.post("/valuate", json=self.payload)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json["requestId"], self.payload["requestId"])
        self.assertEqual(r.json["valuation"]["propertyId"], self.payload["property"]["propertyId"])
        self.assertEqual(r.json["agentReport"]["applicationId"], self.payload["applicationId"])
        self.assertEqual(r.json["committeeDecision"]["createdAt"], r.json["generatedAt"])
        self.assertTrue(r.json["committeeDecision"]["humanReviewRequired"])
        self.assertFalse(r.json["valuation"]["confidenceScoreAvailable"])
        self.assertEqual(r.json["schemaVersion"], "1.0.0")

    def test_transport_validation_and_scope(self):
        self.assertEqual(self.client.post("/valuate", data="x").status_code, 415)
        self.assertEqual(self.client.post("/valuate", json=[]).status_code, 400)
        self.assertEqual(self.client.post("/valuate", data="{", content_type="application/json").status_code, 400)
        self.assertEqual(self.client.post("/valuate", json={}).status_code, 422)
        self.assertEqual(self.client.post("/valuate", json={"x": "a" * 70000}).status_code, 413)
        for section, key, value in (("property", "bedrooms", True), ("property", "county", "Mars"),
                ("property", "sizeSqm", float("nan")), ("property", "propertyType", "Detached"),
                ("property", "berRating", []), ("property", "berRating", "Unknown"),
                ("property", "berRating", "invalid"), ("property", "berRating", "b2"),
                ("property", "berRating", " B2 "), ("application", "termYears", 2.5),
                ("application", "existingDebt", -1), ("application", "requestedAmount", 10**100),
                ("application", "netMonthlyIncome", 1000000)):
            payload = deepcopy(self.payload)
            payload[section][key] = value
            with self.subTest(key=key, value=value):
                self.assertEqual(self.client.post("/valuate", json=payload).status_code, 422)

    def test_private_extras_and_no_network(self):
        self.payload["property"]["email"] = "private@example.invalid"
        self.payload["application"]["name"] = "Private Person"
        with patch("socket.socket.connect", side_effect=AssertionError("Unexpected network")) as connect:
            r = self.client.post("/valuate", json=self.payload)
            self.assertEqual(r.status_code, 200)
            self.assertNotIn("Private", r.get_data(as_text=True))
            self.assertNotIn("private@example.invalid", r.get_data(as_text=True))
            connect.assert_not_called()

    def test_missing_model_default_error_and_explicit_fallback(self):
        for fallback in (False, True):
            client = create_app({"AI_MODE": "model", "MODEL_PATH": "/nonexistent/model", "ALLOW_FIXTURE_FALLBACK": fallback}).test_client()
            health = client.get("/health")
            r = client.post("/valuate", json=self.payload)
            self.assertEqual(health.status_code, 200 if fallback else 503)
            self.assertEqual(r.status_code, 200 if fallback else 503)
            self.assertEqual(health.json["fallbackActive"], fallback)
            if fallback:
                self.assertEqual(r.json["mode"], "synthetic_fixture")
                self.assertIn("fallbackReason", r.json)
            else:
                self.assertNotIn("valuation", r.json)

    def test_inference_failure_never_uses_fixture(self):
        with patch.object(self.app.extensions["ai_valuer"], "evaluate", side_effect=ModelUnavailable("test")):
            r = self.client.post("/valuate", json=self.payload)
        self.assertEqual(r.status_code, 503)
        self.assertNotIn("valuation", r.json)

    def test_invalid_mode_rejected(self):
        with self.assertRaises(ValueError):
            create_app({"AI_MODE": "invalid"})
