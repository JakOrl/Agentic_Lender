import { NOT_VALUED, eur, textList } from "./format";

// Field names inside the agent maps are not pinned down in the contract.
// Try the likely names in order, and check them against a real saved agent-report.
// This is the only place that guessing happens.
const firstFinite = (obj, keys) => {
    for (const k of keys) if (Number.isFinite(obj?.[k])) return obj[k];
    return null;
};

const signed = (n) => `${n >= 0 ? "+" : "−"}`;

/** Asking price vs model estimate. Safe to call with any part missing. */
export function summariseValuation({ property, valuation, report }) {
    const estimate = valuation?.estimatedValue;
    const asking = property?.askingPrice;
    const range = Array.isArray(valuation?.confidenceRange) ? valuation.confidenceRange : null;
    const hasEstimate = Number.isFinite(estimate) && Number.isFinite(asking);

    const gap = hasEstimate ? asking - estimate : null;
    const gapPct = hasEstimate && estimate > 0 ? (gap / estimate) * 100 : null;

    let rangePosition = null;
    if (hasEstimate && range) {
        rangePosition =
        asking > range[1] ? "above the model range"
        : asking < range[0] ? "below the model range"
        : "inside the model range";
    }

    let gapText = NOT_VALUED;
    if (hasEstimate) {
        gapText = `${signed(gap)}${eur(Math.abs(gap))}`;
        if (gapPct !== null) gapText += ` (${signed(gap)}${Math.abs(gapPct).toFixed(1)}%)`;
    }

    return {
        estimate,
        asking,
        range,
        hasEstimate,
        gapText,
        rangePosition,
        rangeText: range ? `${eur(range[0])} to ${eur(range[1])}` : NOT_VALUED,
        limitations: textList(valuation?.limitations ?? report?.valuation?.limitations),
    };
}

/** DTI, repayments, funding gap and the regulatory-cap wording. */
export function summariseAffordability(report) {
    const a = report?.affordability;
    const repayment = a?.stressTestedRepayment;
    const surplus = a?.netDisposableSurplus;
    const hasAffordability = Number.isFinite(repayment) && Number.isFinite(surplus);

    const repaymentShare =
        hasAffordability && repayment + surplus > 0
        ? Math.round((repayment / (repayment + surplus)) * 100)
        : null;

    // withinRegulatoryCap: false with regulatoryCheckPerformed: false means
    // eligibility was not established, not that it failed.
    let capText = NOT_VALUED;
    if (a?.withinRegulatoryCap !== undefined) {
        if (a.regulatoryCheckPerformed === false) {
        capText = "Not established: the regulatory check was not performed.";
        } else {
        capText = a.withinRegulatoryCap
            ? "Within the regulatory cap."
            : "Outside the regulatory cap.";
        }
    }

    return {
        repayment,
        surplus,
        hasAffordability,
        repaymentShare,
        dtiRatio: firstFinite(a, ["stressedDebtToGrossIncome", "debtToGrossIncome", "debtToIncomeRatio"]),
        baseRepayment: firstFinite(a, ["baseRepayment", "monthlyRepayment"]),
        fundingGap:
        firstFinite(report?.underwritingStrategist, ["fundingGap"]) ??
        firstFinite(a, ["fundingGap"]),
        capText,
        withinPrototypeIncomeCap: a?.withinPrototypeIncomeCap,
        notes: [...textList(a?.assumptions), ...textList(a?.riskFlags)],
    };
}

/** Final APR from the loan note or application, plus the AI's provisional Green fields. */
export function summariseApr({ application, loanNote, report }) {
    const source = loanNote ?? application;
    const finalApr = source?.apr ?? source?.finalApr;
    const strategist = report?.underwritingStrategist;

    return {
        source,
        finalApr,
        hasApr: Number.isFinite(finalApr),
        strategist,
        hasGreenProvisional: typeof strategist?.greenMortgageEligibleProvisional === "boolean",
    };
}