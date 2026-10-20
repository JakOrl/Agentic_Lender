from datetime import datetime, timezone
import json
import math
from uuid import uuid4

from service_model import InvalidInput

ELIGIBLE_BER = {"A1", "A2", "A3", "B1", "B2", "B3"}


def number(obj, key, low, high, whole=False):
    value = obj.get(key)
    if (isinstance(value, bool) or not isinstance(value, (int, float))
            or not low <= value <= high or (whole and value % 1)):
        raise InvalidInput(f"{key} must be a finite {'whole ' if whole else ''}number from {low} to {high}")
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
    prop["berRating"] = prop["berRating"].strip().upper()
    for key, low, high, whole in (("sizeSqm", 20, 600, False), ("bedrooms", 1, 10, True), ("askingPrice", 50000, 3000000, False)):
        prop[key] = number(p, key, low, high, whole)
    app = {}
    for key, low, high, whole in (("requestedAmount", 1, 3000000, False), ("termYears", 1, 40, True),
            ("grossAnnualIncome", 1, 10000000, False), ("existingDebt", 0, 1000000, False), ("deposit", 0, 3000000, False)):
        app[key] = number(a, key, low, high, whole)
    for key in ("netMonthlyIncome", "monthlyLivingCosts"):
        if key in a:
            app[key] = number(a, key, 0, 1000000)
    if app.get("netMonthlyIncome", 0) > app["grossAnnualIncome"] / 12:
        raise InvalidInput("netMonthlyIncome exceeds gross monthly income")
    return {"requestId": payload["requestId"], "applicationId": payload["applicationId"], "property": prop, "application": app}


def monthly_repayment(principal, apr, years):
    for key, value, low, high in (("principal", principal, 1, 3000000), ("apr", apr, 0, 100), ("years", years, 1, 40)):
        number({key: value}, key, low, high)
    rate, months = apr / 1200, years * 12
    return principal / months if rate == 0 else principal * rate / (-math.expm1(-months * math.log1p(rate)))


def affordability_check(a):
    stressed = monthly_repayment(a["requestedAmount"], 6, a["termYears"])
    known = "netMonthlyIncome" in a and "monthlyLivingCosts" in a
    net = a.get("netMonthlyIncome", a["grossAnnualIncome"] / 12 * 0.65)
    costs = a.get("monthlyLivingCosts", 1500)
    surplus = net - costs - a["existingDebt"] - stressed
    multiple = a["requestedAmount"] / a["grossAnnualIncome"]
    ratio = (stressed + a["existingDebt"]) / (a["grossAnnualIncome"] / 12)
    funds = a["requestedAmount"] + a["deposit"]
    flags = [message for failed, message in (
        (multiple > 4, "Above prototype 4x income limit"), (ratio > 0.4, "Above prototype 40% stressed debt/gross ratio"),
        (surplus < 0, "Negative stressed surplus"), (a["deposit"] / funds < 0.1, "Deposit below 10% of declared purchase funds")) if failed]
    return {"netDisposableSurplus": round(surplus, 2), "stressTestedRepayment": round(stressed, 2),
            "baseMonthlyRepayment": round(monthly_repayment(a["requestedAmount"], 4, a["termYears"]), 2),
            "withinRegulatoryCap": False, "regulatoryCheckPerformed": False,
            "withinPrototypeIncomeCap": multiple <= 4, "loanToGrossIncomeMultiple": round(multiple, 4),
            "stressedDebtToGrossIncome": round(ratio, 4), "depositContribution": a["deposit"], "declaredPurchaseFunds": funds,
            "usesAssumedNetIncome": "netMonthlyIncome" not in a, "usesAssumedLivingCosts": "monthlyLivingCosts" not in a,
            "recommendation": "Decline" if multiple > 4 or ratio > 0.4 or (known and surplus < 0) else "Conditionally_Approve",
            "summary": f"Prototype stressed surplus EUR {surplus:.2f}; income multiple {multiple:.2f}x; human verification required",
            "riskFlags": flags, "policyVersion": "AL_DEMO_V2",
            "assumptions": ["Illustrative APRs: 4% base, 6% stress; not live rates or regulatory eligibility",
                            "existingDebt is monthly debt service; absent net income uses 65% of gross, living costs EUR 1500"]}


def market_placeholder():
    return {"centralBankBaseRate": 0.0, "baseRateAvailable": False, "mortgageBenchmarkTrend": "not_researched",
            "effectiveDate": "", "retrievedDate": "", "sourceUrl": "", "evidenceStatus": "placeholder_not_sourced",
            "recommendation": "Conditionally_Approve", "summary": "No current market evidence supplied",
            "riskFlags": ["Zero base rate is an unavailable sentinel, not a sourced market rate"]}


def underwriting(payload, affordability, valuation, market):
    p, a = payload["property"], payload["application"]
    declined = affordability["recommendation"] == "Decline" or valuation["verifiedLtv"] > 0.9
    decision = "Decline" if declined else "Conditionally_Approve"
    gap = max(0, p["askingPrice"] - a["requestedAmount"] - a["deposit"])
    eligible = p["berRating"] in ELIGIBLE_BER
    conditions = [{"type": name, "description": description} for name, description in (
        ("income_and_liabilities", "Verify income, debt service and living costs"),
        ("professional_valuation", "Obtain an independent current property valuation"),
        ("market_evidence", "Obtain dated current market evidence"),
        ("underwriter_signoff", "Only an authorised human underwriter makes the final decision"))]
    if eligible:
        conditions.append({"type": "ber_verification", "description": "Verify property-matched official BER proof before any discount"})
    if gap > 0.01:
        conditions.append({"type": "funding_gap", "description": f"Resolve EUR {gap:.2f} purchase funding shortfall and transaction costs"})
    summary = "Prototype risk threshold exceeded; human review required" if declined else "Conditional on verified income, valuation and market evidence"
    if gap > 0.01:
        summary += f"; purchase funding shortfall EUR {gap:.2f}"
    flags = affordability["riskFlags"] + valuation["limitations"] + market["riskFlags"]
    if valuation["verifiedLtv"] > 0.9:
        flags.append("Model-based LTV exceeds prototype 90% limit")
    return {"recommendation": decision, "notes": summary, "approvalLikelihood": 0.0, "approvalLikelihoodAvailable": False,
            "greenMortgageEligibleProvisional": eligible, "baselineApr": 4.0, "proposedGreenDiscountBasisPoints": 25 if eligible else 0,
            "illustrativeDiscountedApr": 3.75 if eligible else 4.0, "greenDiscountApplied": False,
            "fundingGap": round(gap, 2), "riskFlags": flags}, {
            "decision": decision, "reasoningSummary": summary, "conditions": conditions, "humanReviewRequired": True}


def build_report(payload, valuer):
    payload = validate_input(payload)
    p, a = payload["property"], payload["application"]
    affordability = affordability_check(a)
    value = valuer.evaluate(p, a["requestedAmount"])
    market = market_placeholder()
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
                "workflowVersion": "python-components-1.0.0", "workflowTrace": ["affordability", "valuation", "marketResearcher", "underwritingStrategist"],
                "disclaimer": "Coursework prototype: listing-price proxy and illustrative rules; no appraisal, regulatory determination or lending offer"}
    json.dumps(response, allow_nan=False)
    return response
