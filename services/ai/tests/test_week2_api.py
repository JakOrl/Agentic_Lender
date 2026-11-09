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

    def test_green_policy_uses_b3_cutoff_and_does_not_apply_an_unverified_discount(self):
        for rating, eligible in (("A1", True), ("B3", True), ("C1", False), ("G", False)):
            self.payload["property"]["berRating"] = rating
            with self.subTest(rating=rating):
                response = self.client.post("/valuate", json=self.payload)
                self.assertEqual(response.status_code, 200)
                strategy = response.json["agentReport"]["underwritingStrategist"]
                self.assertEqual(strategy["greenMortgageEligibleProvisional"], eligible)
                self.assertEqual(strategy["proposedGreenDiscountBasisPoints"], 25 if eligible else 0)
                self.assertEqual(strategy["baselineApr"], 4.0)
                self.assertEqual(strategy["illustrativeDiscountedApr"], 3.75 if eligible else 4.0)
                self.assertTrue(strategy["aprIsIllustrative"])
                self.assertFalse(strategy["greenDiscountApplied"])
                self.assertIn("B3 or better", strategy["greenMortgagePolicyNote"])
                self.assertTrue(response.json["committeeDecision"]["humanReviewRequired"])
                self.assertIn("ber_verification", [c["type"] for c in response.json["committeeDecision"]["conditions"]])

    def test_invalid_or_missing_ber_never_returns_a_green_apr_proposal(self):
        for rating in (None, "", "Unknown", "b3", " B3 ", True, []):
            payload = deepcopy(self.payload)
            if rating is None:
                del payload["property"]["berRating"]
            else:
                payload["property"]["berRating"] = rating
            with self.subTest(rating=rating):
                response = self.client.post("/valuate", json=payload)
                self.assertEqual(response.status_code, 422)
                self.assertEqual(response.json["error"], "invalid_contract_fields")
                self.assertNotIn("agentReport", response.json)
                self.assertNotIn("valuation", response.json)

    def test_real_model_returns_all_three_advisory_decisions(self):
        cases = (({}, "Approve"), ({"deposit": 0}, "Conditionally_Approve"),
                 ({"grossAnnualIncome": 30000}, "Decline"))
        for changes, expected in cases:
            payload = deepcopy(self.payload)
            payload["application"].update(changes)
            with self.subTest(expected=expected):
                response = self.client.post("/valuate", json=payload)
                self.assertEqual(response.status_code, 200)
                body = response.json
                self.assertEqual(body["mode"], "model_demo")
                self.assertEqual(body["committeeDecision"]["decision"], expected)
                self.assertEqual(body["agentReport"]["underwritingStrategist"]["recommendation"], expected)
                self.assertTrue(body["committeeDecision"]["humanReviewRequired"])
                self.assertFalse(body["agentReport"]["underwritingStrategist"]["greenDiscountApplied"])
                self.assertEqual(body["agentReport"]["underwritingStrategist"]["baselineApr"], 4.0)
                self.assertEqual(body["agentReport"]["underwritingStrategist"]["illustrativeDiscountedApr"], 3.75)
                self.assertTrue(body["agentReport"]["underwritingStrategist"]["aprIsIllustrative"])
                self.assertEqual(body["agentReport"]["marketResearcher"]["evidenceStatus"], "placeholder_not_sourced")
                self.assertFalse(body["agentReport"]["marketResearcher"]["baseRateAvailable"])
                self.assertEqual(body["workflowVersion"], "python-components-1.2.0")
                if expected == "Conditionally_Approve":
                    self.assertEqual(body["agentReport"]["underwritingStrategist"]["fundingGap"], 82000)
                    self.assertIn("funding_gap", [c["type"] for c in body["committeeDecision"]["conditions"]])

    def test_transport_validation_and_scope(self):
        self.assertEqual(self.client.post("/valuate", data="x").status_code, 415)
        self.assertEqual(self.client.post("/valuate", json=[]).status_code, 400)
        self.assertEqual(self.client.post("/valuate", data="{", content_type="application/json").status_code, 400)
        self.assertEqual(self.client.post("/valuate", json={}).status_code, 422)
        self.assertEqual(self.client.post("/valuate", json={"x": "a" * 70000}).status_code, 413)
        for section, key, value in (("property", "bedrooms", True), ("property", "county", "Mars"),
                ("property", "sizeSqm", float("nan")), ("property", "sizeSqm", float("inf")),
                ("property", "sizeSqm", 0), ("property", "sizeSqm", -1), ("property", "sizeSqm", True),
                ("property", "sizeSqm", "100"), ("property", "sizeSqm", None),
                ("property", "bedrooms", -1), ("property", "bedrooms", 0.5),
                ("property", "bedrooms", float("inf")), ("property", "bedrooms", float("nan")),
                ("property", "bedrooms", "0"), ("property", "propertyType", "Detached"),
                ("property", "berRating", []), ("property", "berRating", "Unknown"),
                ("property", "berRating", "invalid"), ("property", "berRating", "b2"),
                ("property", "berRating", " B2 "), ("application", "termYears", 2.5),
                ("application", "existingDebt", -1), ("application", "requestedAmount", float("inf")),
                ("application", "netMonthlyIncome", 1000000)):
            payload = deepcopy(self.payload)
            payload[section][key] = value
            with self.subTest(key=key, value=value):
                self.assertEqual(self.client.post("/valuate", json=payload).status_code, 422)

    def test_core_positive_area_and_nonnegative_whole_bedrooms(self):
        for size, bedrooms in ((5e-324, 0), (0.5, 0), (19.99, 10), (20, 0), (600, 10),
                               (600.01, 0), (1000000, 11), (112, 100),
                               (sys.float_info.max, sys.float_info.max), (10**400, 10**400)):
            payload = deepcopy(self.payload)
            payload["property"].update(sizeSqm=size, bedrooms=bedrooms)
            with self.subTest(size=size, bedrooms=bedrooms):
                result = self.client.post("/valuate", json=payload)
                self.assertEqual(result.status_code, 200, result.get_data(as_text=True))
                self.assertEqual(result.json["mode"], "model_demo")
                self.assertGreater(result.json["valuation"]["estimatedValue"], 0)
                self.assertTrue(result.json["committeeDecision"]["humanReviewRequired"])

    def test_core_valid_numbers_do_not_inherit_training_or_demo_limits(self):
        cases = [("property", "askingPrice", v) for v in (0.5, 40000, 3000001, sys.float_info.max)]
        for key, values in (("requestedAmount", (0.5, 3000001, 10**100, sys.float_info.max)),
                            ("termYears", (41, 100, 10**100, sys.float_info.max)),
                            ("grossAnnualIncome", (0.5, 10000001, sys.float_info.max)),
                            ("existingDebt", (0, 1000001, sys.float_info.max)),
                            ("deposit", (0, 3000001, sys.float_info.max)),
                            ("monthlyLivingCosts", (1000001, sys.float_info.max))):
            cases.extend(("application", key, v) for v in values)
        for section, key, value in cases:
            payload = deepcopy(self.payload)
            payload[section][key] = value
            with self.subTest(key=key, value=value):
                result = self.client.post("/valuate", json=payload)
                self.assertEqual(result.status_code, 200, result.get_data(as_text=True))
                self.assertTrue(result.json["committeeDecision"]["humanReviewRequired"])
                self.assertEqual(result.json["valuation"]["modelVersion"], "listing-coarse-rf-2.0.0")
                self.assertEqual(result.json["agentReport"]["applicationId"], payload["applicationId"])
                json.dumps(result.json, allow_nan=False)

    def test_invalid_core_numbers_and_unrepresentable_calculations(self):
        for key in ("requestedAmount", "termYears", "grossAnnualIncome", "existingDebt", "deposit"):
            values = [-1, True, "100", None, float("nan"), float("inf")]
            if key not in {"existingDebt", "deposit"}:
                values.append(0)
            for value in values:
                payload = deepcopy(self.payload)
                payload["application"][key] = value
                with self.subTest(key=key, value=value):
                    result = self.client.post("/valuate", json=payload)
                    self.assertEqual(result.status_code, 422)
                    self.assertNotIn("valuation", result.json)
        self.payload["application"].update(requestedAmount=sys.float_info.max, deposit=sys.float_info.max)
        result = self.client.post("/valuate", json=self.payload)
        self.assertEqual(result.status_code, 503)
        self.assertNotIn("valuation", result.json)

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
