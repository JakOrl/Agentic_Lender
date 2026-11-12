import json
import sys
import unittest
from copy import deepcopy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from committee import affordability_check, build_report, monthly_repayment, underwriting, validate_input
from market_evidence import market_evidence_report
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
        self.assertEqual(ok["recommendation"], "Approve")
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
            self.assertIn(body["committeeDecision"]["decision"], {"Approve", "Conditionally_Approve"})
            self.assertTrue(body["committeeDecision"]["humanReviewRequired"])
            self.assertEqual(len(body["workflowTrace"]), 4)
            self.assertFalse(body["agentReport"]["marketResearcher"]["usedForPricing"])
            strategy = body["agentReport"]["underwritingStrategist"]
            eligible = rating in {"A1", "A2", "A3", "B1", "B2", "B3"}
            self.assertEqual(strategy["greenMortgageEligibleProvisional"], eligible)
            self.assertEqual(strategy["proposedGreenDiscountBasisPoints"], 25 if eligible else 0)
            self.assertFalse(strategy["greenDiscountApplied"])
            self.assertIn("B3 or better", strategy["greenMortgagePolicyNote"])
            self.assertIn("until BER proof is verified", strategy["greenMortgagePolicyNote"])
            self.assertIn(strategy["greenMortgagePolicyNote"], strategy["riskFlags"])
            self.assertEqual(strategy["baselineApr"], 4.0)
            self.assertEqual(strategy["illustrativeDiscountedApr"], 3.75 if eligible else 4.0)
            self.assertTrue(strategy["aprIsIllustrative"])
            self.assertIn("ber_verification", [c["type"] for c in body["committeeDecision"]["conditions"]])
            self.assertFalse(strategy["approvalLikelihoodAvailable"])

    def test_green_apr_proposal_does_not_change_repayments_or_inputs(self):
        self.payload["application"].update(status="Applied", greenDiscountApplied=False)
        original = deepcopy(self.payload)
        results = []
        for rating, expected_apr in (("B3", 3.75), ("C1", 4.0)):
            payload = deepcopy(self.payload)
            payload["property"]["berRating"] = rating
            before = deepcopy(payload)
            report = build_report(payload, self.valuer)
            self.assertEqual(payload, before)
            strategy = report["agentReport"]["underwritingStrategist"]
            self.assertEqual(strategy["illustrativeDiscountedApr"], expected_apr)
            self.assertFalse(strategy["greenDiscountApplied"])
            results.append(report["agentReport"]["affordability"])
        self.assertEqual(results[0], results[1])
        self.assertEqual(results[0]["baseMonthlyRepayment"], 1565.92)
        self.assertEqual(results[0]["stressTestedRepayment"], 1966.53)
        self.assertEqual(self.payload, original)

    def test_client_claims_and_repeated_requests_cannot_apply_or_compound_discount(self):
        self.payload["property"].update(berRating="B3", berCertificateRef="unverified-reference")
        self.payload["application"].update(baselineApr=3.75, illustrativeDiscountedApr=3.5,
                                           greenDiscountApplied=True, greenProofConfirmed=True)
        self.payload["agentReport"] = {"underwritingStrategist": {"greenDiscountApplied": True}}
        original = deepcopy(self.payload)
        for attempt in range(2):
            with self.subTest(attempt=attempt):
                report = build_report(self.payload, self.valuer)
                strategy = report["agentReport"]["underwritingStrategist"]
                self.assertEqual(strategy["baselineApr"], 4.0)
                self.assertEqual(strategy["proposedGreenDiscountBasisPoints"], 25)
                self.assertEqual(strategy["illustrativeDiscountedApr"], 3.75)
                self.assertTrue(strategy["aprIsIllustrative"])
                self.assertFalse(strategy["greenDiscountApplied"])
                self.assertNotIn("greenProofConfirmed", strategy)
                self.assertTrue(report["committeeDecision"]["humanReviewRequired"])
                self.assertIn("ber_verification", [c["type"] for c in report["committeeDecision"]["conditions"]])
                self.assertEqual(self.payload, original)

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


class RecommendationPolicyTests(unittest.TestCase):
    def setUp(self):
        self.payload = json.loads((ROOT / "examples/example_request.json").read_text())
        self.payload["property"]["askingPrice"] = 400000
        self.payload["application"].update(requestedAmount=200000, grossAnnualIncome=100000,
                                           existingDebt=0, deposit=200000)
        self.valuation = {"verifiedLtv": 0.5, "askingPriceVariancePercent": 0,
                          "limitations": ["Model-based LTV is not independently verified"]}

    def recommend(self, payload=None, valuation=None):
        payload = validate_input(payload or self.payload)
        return underwriting(payload, affordability_check(payload["application"]),
                            valuation or self.valuation, market_evidence_report(ROOT / "evidence/nonexistent.json"))

    def test_approve_remains_advisory_with_missing_evidence_visible(self):
        strategy, decision = self.recommend()
        self.assertEqual(decision["decision"], "Approve")
        self.assertEqual(strategy["recommendation"], "Approve")
        self.assertTrue(decision["humanReviewRequired"])
        self.assertIn("human verification", decision["reasoningSummary"])
        self.assertEqual({c["type"] for c in decision["conditions"]},
                         {"income_and_liabilities", "professional_valuation", "market_evidence",
                          "ber_verification", "underwriter_signoff"})
        self.assertTrue(any("missing" in flag for flag in strategy["riskFlags"]))
        self.assertFalse(strategy["approvalLikelihoodAvailable"])
        self.assertFalse(strategy["greenDiscountApplied"])

    def test_specific_risks_require_conditional_approval(self):
        cases = [
            ({}, {"deposit": 199000}, "funding_gap"),
            ({"askingPrice": 210000}, {"deposit": 10000}, "affordability_review"),
            ({}, {"netMonthlyIncome": 1000}, "affordability_review"),
            ({"sizeSqm": 19.99}, {}, "model_scope_review"),
            ({"bedrooms": 0}, {}, "model_scope_review"),
        ]
        for property_changes, application_changes, condition_type in cases:
            payload = deepcopy(self.payload)
            payload["property"].update(property_changes)
            payload["application"].update(application_changes)
            with self.subTest(property=property_changes, application=application_changes):
                strategy, decision = self.recommend(payload)
                self.assertEqual(decision["decision"], "Conditionally_Approve")
                self.assertEqual(strategy["recommendation"], "Conditionally_Approve")
                self.assertTrue(decision["humanReviewRequired"])
                self.assertIn(condition_type, [c["type"] for c in decision["conditions"]])

    def test_collateral_threshold_boundaries(self):
        for change, expected in (({"verifiedLtv": 0.9}, "Approve"),
                                 ({"verifiedLtv": 0.900001}, "Decline"),
                                 ({"askingPriceVariancePercent": 10}, "Approve"),
                                 ({"askingPriceVariancePercent": 10.0001}, "Conditionally_Approve")):
            with self.subTest(change=change):
                strategy, decision = self.recommend(valuation={**self.valuation, **change})
                self.assertEqual(decision["decision"], expected)
                self.assertEqual(strategy["recommendation"], expected)
                self.assertTrue(decision["humanReviewRequired"])
                if expected == "Conditionally_Approve":
                    self.assertIn("asking_price_review", [c["type"] for c in decision["conditions"]])

    def test_affordability_decline_takes_precedence_over_followups(self):
        for changes in ({"grossAnnualIncome": 40000}, {"existingDebt": 3000},
                        {"netMonthlyIncome": 1000, "monthlyLivingCosts": 1500}):
            payload = deepcopy(self.payload)
            payload["application"].update(deposit=0, **changes)
            with self.subTest(changes=changes):
                strategy, decision = self.recommend(payload)
                self.assertEqual(decision["decision"], "Decline")
                self.assertEqual(strategy["recommendation"], "Decline")
                self.assertTrue(decision["humanReviewRequired"])
                self.assertIn("funding_gap", [c["type"] for c in decision["conditions"]])
