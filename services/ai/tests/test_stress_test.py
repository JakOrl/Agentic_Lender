import json
import sys
import unittest
from copy import deepcopy
from pathlib import Path
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app import create_app
from committee import build_stress_test
from service_model import ModelUnavailable


class StressTestApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app({"AI_MODE": "model", "ALLOW_FIXTURE_FALLBACK": False})
        cls.client = cls.app.test_client()

    def setUp(self):
        self.payload = json.loads((ROOT / "examples/stress_test_request.json").read_text())

    def post(self, payload=None):
        return self.client.post("/stress-test", json=self.payload if payload is None else payload)

    def test_real_model_comparison_has_expected_payments_and_identity(self):
        response = self.post()
        self.assertEqual(response.status_code, 200)
        body = response.json
        self.assertEqual(body["mode"], "model_demo")
        self.assertEqual(body["requestId"], self.payload["requestId"])
        self.assertEqual(body["applicationId"], self.payload["applicationId"])
        self.assertTrue(body["simulationOnly"])
        self.assertTrue(body["humanReviewRequired"])
        self.assertEqual(body["baseline"]["apr"], 4)
        self.assertEqual(body["baseline"]["monthlyRepayment"], 1565.92)
        self.assertEqual(body["scenario"]["apr"], 6)
        self.assertEqual(body["scenario"]["monthlyRepayment"], 1966.53)
        self.assertEqual(body["comparison"]["monthlyRepaymentDelta"], 400.61)
        self.assertEqual(body["comparison"]["netDisposableSurplusDelta"], -400.61)
        self.assertAlmostEqual(body["scenario"]["debtToGrossIncome"], (1966.53 + 350) / 8000, places=4)
        for result in (body["baseline"], body["scenario"]):
            self.assertTrue(result["committeeDecision"]["humanReviewRequired"])
            self.assertTrue(result["usesAssumedNetIncome"])
            self.assertTrue(result["usesAssumedLivingCosts"])
            self.assertIn("underwriter_signoff", [c["type"] for c in result["committeeDecision"]["conditions"]])
        self.assertEqual(body["valuation"]["predictionStatus"], "model_generated_listing_price_proxy")

    def test_zero_lower_equal_and_higher_rates_use_the_exact_scenario(self):
        for apr, repayment in ((0, 911.11), (2, 1212.35), (4, 1565.92), (8, 2406.75)):
            with self.subTest(apr=apr):
                response = self.post({**self.payload, "scenarioApr": apr})
                self.assertEqual(response.status_code, 200)
                body = response.json
                self.assertEqual(body["scenario"]["apr"], apr)
                self.assertEqual(body["scenario"]["monthlyRepayment"], repayment)
                self.assertEqual(body["comparison"]["monthlyRepaymentDelta"], round(repayment - 1565.92, 2))
                if apr == 4:
                    self.assertEqual(body["baseline"], body["scenario"])
                    self.assertFalse(body["comparison"]["recommendationChanged"])

    def test_risk_uses_the_scenario_and_keeps_all_three_advisory_outcomes(self):
        self.payload["property"]["askingPrice"] = 400000
        self.payload["application"].update(requestedAmount=200000, grossAnnualIncome=100000,
                                           deposit=200000, existingDebt=0)
        valuer = Mock()
        valuer.evaluate.return_value = {"verifiedLtv": 0.5, "askingPriceVariancePercent": 0, "limitations": []}
        for changes, expected in (({}, "Approve"), ({"deposit": 199000}, "Conditionally_Approve"),
                                  ({"existingDebt": 2300}, "Decline")):
            payload = deepcopy(self.payload)
            payload["application"].update(changes)
            with self.subTest(expected=expected):
                body = build_stress_test(payload, valuer)
                self.assertEqual(body["scenario"]["committeeDecision"]["decision"], expected)
                if expected == "Decline":
                    self.assertEqual(body["baseline"]["committeeDecision"]["decision"], "Approve")
                    self.assertTrue(body["comparison"]["recommendationChanged"])
                    self.assertIn("Above prototype 40% stressed debt/gross ratio", body["scenario"]["riskFlags"])

    def test_supplied_net_income_and_costs_are_used(self):
        self.payload["application"].update(netMonthlyIncome=5000, monthlyLivingCosts=1800)
        body = self.post().json
        self.assertEqual(body["scenario"]["netDisposableSurplus"], 883.47)
        self.assertFalse(body["scenario"]["usesAssumedNetIncome"])
        self.assertFalse(body["scenario"]["usesAssumedLivingCosts"])

    def test_both_rates_share_one_valuation(self):
        valuer = self.app.extensions["ai_valuer"]
        with patch.object(valuer, "evaluate", wraps=valuer.evaluate) as evaluate:
            self.assertEqual(self.post().status_code, 200)
        evaluate.assert_called_once()

    def test_invalid_or_missing_rate_is_rejected_without_a_partial_result(self):
        for apr in (None, -1, True, "6", [], {}, float("nan"), float("inf"), 10**400):
            payload = {**self.payload, "scenarioApr": apr}
            if apr is None:
                del payload["scenarioApr"]
            with self.subTest(apr=apr):
                response = self.post(payload)
                self.assertEqual(response.status_code, 422)
                self.assertEqual(response.json["error"], "invalid_contract_fields")
                self.assertNotIn("scenario", response.json)

    def test_invalid_application_and_property_are_rejected(self):
        for section, key, value in (("application", "requestedAmount", -1),
                                    ("application", "netMonthlyIncome", 999999),
                                    ("property", "county", "not-a-county"),
                                    ("property", "berRating", "Unknown")):
            payload = deepcopy(self.payload)
            payload[section][key] = value
            with self.subTest(key=key):
                self.assertEqual(self.post(payload).status_code, 422)

    def test_http_payload_errors_and_size_limit(self):
        cases = (("text", "text/plain", 415), ("{", "application/json", 400),
                 ("[]", "application/json", 400), ("null", "application/json", 400),
                 (json.dumps({"padding": "x" * 65536}), "application/json", 413))
        for data, content_type, status in cases:
            with self.subTest(status=status, data=data[:10]):
                response = self.client.post("/stress-test", data=data, content_type=content_type)
                self.assertEqual(response.status_code, status)

    def test_fixture_missing_model_and_fallback_never_return_a_fake_simulation(self):
        configs = [{"AI_MODE": "fixture"}] + [
            {"AI_MODE": "model", "MODEL_PATH": str(ROOT / "models/nonexistent.joblib"),
             "ALLOW_FIXTURE_FALLBACK": fallback} for fallback in (False, True)]
        for config in configs:
            with self.subTest(config=config):
                response = create_app(config).test_client().post("/stress-test", json=self.payload)
                self.assertEqual(response.status_code, 503)
                self.assertEqual(response.json["error"], "model_unavailable")
                self.assertNotIn("scenario", response.json)

    def test_inference_and_unrepresentable_calculations_fail_without_partial_output(self):
        valuer = self.app.extensions["ai_valuer"]
        with patch.object(valuer, "evaluate", side_effect=ModelUnavailable("internal details")):
            response = self.post()
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json["error"], "calculation_unavailable")
        self.assertNotIn("internal details", response.text)
        self.assertEqual(self.post({**self.payload, "scenarioApr": 1e308}).status_code, 503)

    def test_simulation_preserves_inputs_saved_report_and_evidence_without_network_calls(self):
        original_report = self.client.post("/valuate", json=self.payload).json
        self.payload.update(agentReport=original_report["agentReport"],
                            committeeDecision=original_report["committeeDecision"], simulationOnly=False)
        self.payload["application"].update(status="Underwriter_Approved", greenDiscountApplied=True)
        original = deepcopy(self.payload)
        evidence = ROOT / "evidence/ecb_mro.json"
        snapshot, modified = evidence.read_bytes(), evidence.stat().st_mtime_ns
        with patch("socket.socket.connect", side_effect=AssertionError("Unexpected network request")):
            first = self.post().json
            self.assertEqual(self.post().json, first)
            direct = build_stress_test(self.payload, self.app.extensions["ai_valuer"])
        self.assertTrue(direct["simulationOnly"])
        self.assertEqual(self.payload, original)
        self.assertEqual(evidence.read_bytes(), snapshot)
        self.assertEqual(evidence.stat().st_mtime_ns, modified)
        after = self.client.post("/valuate", json=self.payload).json
        self.assertEqual(after["agentReport"]["affordability"], original_report["agentReport"]["affordability"])
        self.assertEqual(after["agentReport"]["underwritingStrategist"], original_report["agentReport"]["underwritingStrategist"])
        self.assertEqual(after["agentReport"]["affordability"]["baseMonthlyRepayment"], 1565.92)
        self.assertEqual(after["agentReport"]["affordability"]["stressTestedRepayment"], 1966.53)
        self.assertFalse(after["agentReport"]["underwritingStrategist"]["greenDiscountApplied"])

    def test_private_and_client_supplied_pricing_fields_are_not_echoed_or_applied(self):
        self.payload["application"].update(name="PRIVATE_SENTINEL", baselineApr=1, greenProofConfirmed=True)
        self.payload["property"]["email"] = "PRIVATE_SENTINEL"
        response = self.post()
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("PRIVATE_SENTINEL", response.text)
        self.assertEqual(response.json["baseline"]["apr"], 4)
        self.assertEqual(response.json["scenario"]["apr"], 6)


if __name__ == "__main__":
    unittest.main()
