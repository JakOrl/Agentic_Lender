import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from committee import affordability_check, build_report, monthly_repayment, validate_input
from service_model import InvalidInput, ServiceValuer


class CommitteeTests(unittest.TestCase):
    def setUp(self):
        self.payload = json.loads((ROOT / "examples/example_request.json").read_text())
        self.valuer = ServiceValuer(ROOT / "models/service_model.joblib")

    def test_known_repayment_zero_rate_and_invalid_values(self):
        self.assertAlmostEqual(monthly_repayment(100000, 6, 30), 599.5505, places=3)
        self.assertEqual(monthly_repayment(120000, 0, 20), 500)
        self.assertAlmostEqual(monthly_repayment(100000, 6, 41), 547.022155, places=5)
        self.assertAlmostEqual(monthly_repayment(3600000, 0, 50), 6000)
        self.assertLess(monthly_repayment(0.5, 6, 30), 0.01)
        for values in ((0, 4, 30), (100000, -1, 30), (100000, 4, float("nan"))):
            with self.subTest(values=values), self.assertRaises(InvalidInput):
                monthly_repayment(*values)

    def test_affordable_high_risk_deposit_and_supplied_costs(self):
        a = {**self.payload["application"], "requestedAmount": 100000, "grossAnnualIncome": 100000}
        ok = affordability_check(a)
        self.assertEqual(ok["recommendation"], "Conditionally_Approve")
        self.assertFalse(ok["regulatoryCheckPerformed"])
        self.assertTrue(ok["usesAssumedNetIncome"])
        self.assertEqual(ok["declaredPurchaseFunds"], a["requestedAmount"] + a["deposit"])
        for changes in ({"grossAnnualIncome": 10000}, {"netMonthlyIncome": 1000, "monthlyLivingCosts": 1500}):
            self.assertEqual(affordability_check({**a, **changes})["recommendation"], "Decline")

    def test_complete_advisory_report_with_agreed_b3_cutoff(self):
        self.payload["application"].update(requestedAmount=100000, grossAnnualIncome=100000, deposit=310000)
        for rating in ("A1", "A2", "A3", "B1", "B2", "B3", "C1", "C2", "C3", "D1", "D2", "E1", "E2", "F", "G"):
            self.payload["property"]["berRating"] = rating
            body = build_report(self.payload, self.valuer)
            self.assertEqual(body["committeeDecision"]["decision"], "Conditionally_Approve")
            self.assertTrue(body["committeeDecision"]["humanReviewRequired"])
            self.assertEqual(len(body["workflowTrace"]), 4)
            self.assertEqual(body["agentReport"]["marketResearcher"]["evidenceStatus"], "placeholder_not_sourced")
            strategy = body["agentReport"]["underwritingStrategist"]
            eligible = rating in {"A1", "A2", "A3", "B1", "B2", "B3"}
            self.assertEqual(strategy["greenMortgageEligibleProvisional"], eligible)
            self.assertEqual(strategy["proposedGreenDiscountBasisPoints"], 25 if eligible else 0)
            self.assertFalse(strategy["greenDiscountApplied"])
            self.assertIn("B3 or better", strategy["greenMortgagePolicyNote"])
            self.assertIn("until BER proof is verified", strategy["greenMortgagePolicyNote"])
            self.assertIn(strategy["greenMortgagePolicyNote"], strategy["riskFlags"])
            self.assertTrue(set(strategy).isdisjoint({"baselineApr", "illustrativeDiscountedApr"}))
            self.assertIn("ber_verification", [c["type"] for c in body["committeeDecision"]["conditions"]])
            self.assertFalse(strategy["approvalLikelihoodAvailable"])

    def test_decline_funding_gap_and_privacy_filter(self):
        self.payload["application"].update(requestedAmount=900000, grossAnnualIncome=30000, name="Private Person")
        self.payload["property"]["email"] = "private@example.invalid"
        body = build_report(self.payload, self.valuer)
        self.assertEqual(body["committeeDecision"]["decision"], "Decline")
        self.assertTrue(body["agentReport"]["underwritingStrategist"]["greenMortgageEligibleProvisional"])
        self.assertFalse(body["agentReport"]["underwritingStrategist"]["greenDiscountApplied"])
        self.assertNotIn("Private", json.dumps(body))
        self.assertNotIn("email", validate_input(self.payload)["property"])
        self.payload["application"]["requestedAmount"] = 100000
        self.payload["application"]["deposit"] = 0
        body = build_report(self.payload, self.valuer)
        self.assertEqual(body["agentReport"]["underwritingStrategist"]["fundingGap"], 310000)
        self.assertIn("funding_gap", [c["type"] for c in body["committeeDecision"]["conditions"]])
