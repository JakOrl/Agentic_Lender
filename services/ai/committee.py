from datetime import datetime, timezone
import json
import math
from uuid import uuid4

from market_evidence import market_evidence_report
from service_model import InvalidInput
from valuation_model import BERS, input_limitations, validate_property_numbers


ILLUSTRATIVE_BASE_APR = 4.0
GREEN_MORTGAGE_ELIGIBLE_BERS = frozenset({"A1", "A2", "A3", "B1", "B2", "B3"})
GREEN_MORTGAGE_DISCOUNT_BASIS_POINTS = 25
GREEN_MORTGAGE_POLICY_NOTE = (
    "Agreed BER cutoff: B3 or better (A1, A2, A3, B1, B2, B3). "
    "Eligibility is provisional until BER proof is verified. "
    "Core/the underwriter must verify BER proof before applying any discount."
    " APR figures are illustrative proposals; no rate is applied by the AI."
)


def number(obj, key, positive=False, whole=False):
    value = obj.get(key)
    if (isinstance(value, bool) or not isinstance(value, (int, float))
            or (isinstance(value, float) and not math.isfinite(value))
            or value < 0 or (positive and value == 0) or (whole and value % 1)):
        scope = "positive" if positive else "nonnegative"
        raise InvalidInput(f"{key} must be a finite {scope} {'whole ' if whole else ''}number")
    return value


def validate_input(payload):
    if not isinstance(payload, dict) or payload.get("schemaVersion") != "1.0.0":
        raise InvalidInput("schemaVersion must be 1.0.0")
    p, a = payload.get("property"), payload.get("application")
    if not isinstance(p, dict) or not isinstance(a, dict):
        raise InvalidInput("property and application must be objects")
    for obj, key in ((payload, "requestId"), (payload, "applicationId"), (p, "propertyId")):
        if not isinstance(obj.get(key), str) or not 1 <= len(obj[key].strip()) <= 128:
            raise InvalidInput(f"{key} must be a nonempty identifier up to 128 characters")
    for key in ("county", "propertyType", "berRating"):
        if not isinstance(p.get(key), str) or not 1 <= len(p[key].strip()) <= 100:
            raise InvalidInput(f"{key} must be a nonempty string")
    prop = {k: p[k] for k in ("propertyId", "county", "propertyType", "berRating")}
    if prop["berRating"] not in BERS:
        raise InvalidInput("berRating must match the Core contract")
    try:
        validate_property_numbers(p)
    except ValueError as exc:
        raise InvalidInput(str(exc)) from exc
    prop.update(sizeSqm=p["sizeSqm"], bedrooms=p["bedrooms"])
    prop["askingPrice"] = number(p, "askingPrice", positive=True)
    app = {}
    for key in ("requestedAmount", "termYears", "grossAnnualIncome", "existingDebt", "deposit"):
        app[key] = number(a, key, positive=key not in {"existingDebt", "deposit"}, whole=key == "termYears")
    for key in ("netMonthlyIncome", "monthlyLivingCosts"):
        if key in a:
            app[key] = number(a, key)
    if app.get("netMonthlyIncome", 0) > app["grossAnnualIncome"] / 12:
        raise InvalidInput("netMonthlyIncome exceeds gross monthly income")
    return {"requestId": payload["requestId"], "applicationId": payload["applicationId"], "property": prop, "application": app}


def monthly_repayment(principal, apr, years):
    for key, value in (("principal", principal), ("apr", apr), ("years", years)):
        number({key: value}, key, positive=key != "apr", whole=key == "years")
    rate, months = apr / 1200, years * 12
    return principal / months if rate == 0 else principal * (rate / (-math.expm1(-months * math.log1p(rate))))


def affordability_check(a, stress_apr=6):
    stressed = monthly_repayment(a["requestedAmount"], stress_apr, a["termYears"])
    known = "netMonthlyIncome" in a and "monthlyLivingCosts" in a
    net = a.get("netMonthlyIncome", a["grossAnnualIncome"] / 12 * 0.65)
    costs = a.get("monthlyLivingCosts", 1500)
    surplus = net - costs - a["existingDebt"] - stressed
    multiple = a["requestedAmount"] / a["grossAnnualIncome"]
    ratio = (stressed + a["existingDebt"]) / a["grossAnnualIncome"] * 12
    funds = a["requestedAmount"] + a["deposit"]
    flags = [message for failed, message in (
        (multiple > 4, "Above prototype 4x income limit"), (ratio > 0.4, "Above prototype 40% stressed debt/gross ratio"),
        (surplus < 0, "Negative stressed surplus"), (a["deposit"] / funds < 0.1, "Deposit below 10% of declared purchase funds")) if failed]
    return {"netDisposableSurplus": round(surplus, 2), "stressTestedRepayment": round(stressed, 2),
            "baseMonthlyRepayment": round(monthly_repayment(a["requestedAmount"], ILLUSTRATIVE_BASE_APR, a["termYears"]), 2),
            "withinRegulatoryCap": False, "regulatoryCheckPerformed": False,
            "withinPrototypeIncomeCap": multiple <= 4, "loanToGrossIncomeMultiple": round(multiple, 4),
            "stressedDebtToGrossIncome": round(ratio, 4), "depositContribution": a["deposit"], "declaredPurchaseFunds": funds,
            "usesAssumedNetIncome": "netMonthlyIncome" not in a, "usesAssumedLivingCosts": "monthlyLivingCosts" not in a,
            "recommendation": ("Decline" if multiple > 4 or ratio > 0.4 or (known and surplus < 0)
                               else "Conditionally_Approve" if flags else "Approve"),
            "summary": f"Prototype stressed surplus EUR {surplus:.2f}; income multiple {multiple:.2f}x; human verification required",
            "riskFlags": flags, "policyVersion": "AL_DEMO_V2",
            "assumptions": [f"Illustrative APRs: {ILLUSTRATIVE_BASE_APR:g}% base, {stress_apr:g}% stress; not live rates or regulatory eligibility",
                            "existingDebt is monthly debt service; absent net income uses 65% of gross, living costs EUR 1500"]}


def underwriting(payload, affordability, valuation, market):
    p, a = payload["property"], payload["application"]
    declined = affordability["recommendation"] == "Decline" or valuation["verifiedLtv"] > 0.9
    gap = max(0, p["askingPrice"] - a["requestedAmount"] - a["deposit"])
    green_eligible = p["berRating"] in GREEN_MORTGAGE_ELIGIBLE_BERS
    discount_basis_points = GREEN_MORTGAGE_DISCOUNT_BASIS_POINTS if green_eligible else 0
    followups = []
    if affordability["riskFlags"]:
        followups.append({"type": "affordability_review", "description": "Resolve affordability flags: " + "; ".join(affordability["riskFlags"])})
    if valuation["askingPriceVariancePercent"] > 10:
        followups.append({"type": "asking_price_review", "description": "Review asking price more than 10% above the model estimate"})
    if input_limitations(p):
        followups.append({"type": "model_scope_review", "description": "Review property inputs outside the model's original training filters"})
    if gap > 0.01:
        followups.append({"type": "funding_gap", "description": f"Resolve EUR {gap:.2f} purchase funding shortfall and transaction costs"})
    if declined:
        decision = "Decline"
        summary = "Prototype risk threshold exceeded; human review required"
    elif followups:
        decision = "Conditionally_Approve"
        summary = "Conditional recommendation: " + "; ".join(item["description"] for item in followups) + "; human review required"
    else:
        decision = "Approve"
        summary = "Passes prototype financial checks; human verification of income, valuation and market evidence is still required"
    conditions = [{"type": name, "description": description} for name, description in (
        ("income_and_liabilities", "Verify income, debt service and living costs"),
        ("professional_valuation", "Obtain an independent current property valuation"),
        ("market_evidence", "Review the dated market source and refresh missing, invalid or stale evidence"),
        ("ber_verification", "Core/the underwriter must verify the BER certificate reference and provisional eligibility before applying any discount"),
        ("underwriter_signoff", "Only an authorised human underwriter makes the final decision"))] + followups
    if declined and gap > 0.01:
        summary += f"; purchase funding shortfall EUR {gap:.2f}"
    flags = affordability["riskFlags"] + valuation["limitations"] + market["riskFlags"] + [GREEN_MORTGAGE_POLICY_NOTE]
    if valuation["verifiedLtv"] > 0.9:
        flags.append("Model-based LTV exceeds prototype 90% limit")
    return {"recommendation": decision, "notes": summary, "approvalLikelihood": 0.0, "approvalLikelihoodAvailable": False,
            "fundingGap": round(gap, 2), "riskFlags": flags,
            "greenMortgageEligibleProvisional": green_eligible,
            "baselineApr": ILLUSTRATIVE_BASE_APR, "aprIsIllustrative": True,
            "proposedGreenDiscountBasisPoints": discount_basis_points,
            "illustrativeDiscountedApr": round(ILLUSTRATIVE_BASE_APR - discount_basis_points / 100, 2),
            "greenDiscountApplied": False, "greenMortgagePolicyNote": GREEN_MORTGAGE_POLICY_NOTE}, {
            "decision": decision, "reasoningSummary": summary, "conditions": conditions, "humanReviewRequired": True}


def build_report(payload, valuer):
    payload = validate_input(payload)
    p, a = payload["property"], payload["application"]
    affordability = affordability_check(a)
    value = valuer.evaluate(p, a["requestedAmount"])
    market = market_evidence_report()
    strategist, decision = underwriting(payload, affordability, value, market)
    now, token = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"), uuid4().hex
    valuation = {**value, "valuationId": "val_" + token, "propertyId": p["propertyId"], "createdAt": now}
    detail = {**value, "askingPrice": p["askingPrice"], "modelValue": value["estimatedValue"],
              "overvalued": value["askingPriceVariancePercent"] > 10, "recommendation": "Decline" if value["verifiedLtv"] > 0.9 else "Conditionally_Approve",
              "summary": "Model-based collateral metrics; qualified valuation required", "riskFlags": value["limitations"]}
    response = {"schemaVersion": "1.0.0", "responseId": "ai_" + token, "generatedAt": now, "mode": "model_demo",
                "requestId": payload["requestId"], "valuation": valuation,
                "agentReport": {"reportId": "rep_" + token, "applicationId": payload["applicationId"], "createdAt": now,
                                "affordability": affordability, "valuation": detail, "marketResearcher": market, "underwritingStrategist": strategist},
                "committeeDecision": {**decision, "decisionId": "dec_" + token, "applicationId": payload["applicationId"], "createdAt": now},
                "workflowVersion": "python-components-1.3.0", "workflowTrace": ["affordability", "valuation", "marketResearcher", "underwritingStrategist"],
                "disclaimer": "Coursework prototype: listing-price proxy and illustrative rules; no appraisal, regulatory determination or lending offer"}
    json.dumps(response, allow_nan=False)
    return response


def build_stress_test(payload, valuer):
    scenario_apr = number(payload, "scenarioApr")
    try:
        scenario_apr = float(scenario_apr)
    except OverflowError as exc:
        raise InvalidInput("scenarioApr must be a finite nonnegative number") from exc
    payload = validate_input(payload)
    application = payload["application"]
    valuation = valuer.evaluate(payload["property"], application["requestedAmount"])
    market = market_evidence_report()

    def assess(apr):
        affordability = affordability_check(application, stress_apr=apr)
        strategy, decision = underwriting(payload, affordability, valuation, market)
        return {"apr": apr, "monthlyRepayment": affordability["stressTestedRepayment"],
                "netDisposableSurplus": affordability["netDisposableSurplus"],
                "debtToGrossIncome": affordability["stressedDebtToGrossIncome"],
                "usesAssumedNetIncome": affordability["usesAssumedNetIncome"],
                "usesAssumedLivingCosts": affordability["usesAssumedLivingCosts"],
                "riskFlags": strategy["riskFlags"], "committeeDecision": decision}

    baseline, scenario = assess(ILLUSTRATIVE_BASE_APR), assess(scenario_apr)
    comparison = {key + "Delta": round(scenario[key] - baseline[key], precision)
                  for key, precision in (("monthlyRepayment", 2), ("netDisposableSurplus", 2),
                                         ("debtToGrossIncome", 4))}
    comparison["recommendationChanged"] = (baseline["committeeDecision"]["decision"]
                                            != scenario["committeeDecision"]["decision"])
    response = {"schemaVersion": "1.0.0", "requestId": payload["requestId"],
                "applicationId": payload["applicationId"], "mode": "model_demo",
                "simulationOnly": True, "humanReviewRequired": True,
                "baseline": baseline, "scenario": scenario, "comparison": comparison,
                "valuation": valuation,
                "assumptions": ["Baseline uses the illustrative 4% APR, not a saved or approved loan rate",
                                "Scenario uses the supplied APR exactly; no extra stress margin or green discount",
                                "The same model valuation is used for both calculations",
                                "Missing net income uses 65% of gross; missing living costs use EUR 1500"],
                "disclaimer": "Coursework simulation only; no saved result, application status or approved rate is changed"}
    json.dumps(response, allow_nan=False)
    return response
