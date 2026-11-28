import { NOT_VALUED, eur, label, textList } from "./format";

// The AI compares the illustrative 4% baseline against `scenarioApr`, which is an
// ABSOLUTE rate in percent. A +200 bps shock is therefore 6, not 2.
export const BASELINE_APR = 4;
export const MIN_BPS = 100;
export const MAX_BPS = 300;
export const STEP_BPS = 25;
export const bpsToApr = (bps) => BASELINE_APR + bps / 100;

// Portfolio scope: valued applications that are not terminal.
export const ACTIVE_STATUSES = ["AI_Deliberated", "Underwriter_Approved", "Funded"];

const RANK = { Approve: 0, Conditionally_Approve: 1, Decline: 2 };

export const signedEur = (n) =>
    Number.isFinite(n) ? `${n >= 0 ? "+" : "−"}${eur(Math.abs(n))}` : NOT_VALUED;

// debtToGrossIncome is a fraction, so a delta of 0.05 is 5 percentage points.
export const signedPts = (n) =>
    Number.isFinite(n) ? `${n >= 0 ? "+" : "−"}${(Math.abs(n) * 100).toFixed(1)} pts` : NOT_VALUED;

export const dtiText = (n) => (Number.isFinite(n) ? `${(n * 100).toFixed(1)}%` : NOT_VALUED);

// Core's documented example shows fewer fields than the AI contract, so every
// field is optional. Check against a real /stress-test response.
const readSide = (s) => ({
    apr: s?.apr,
    repayment: s?.monthlyRepayment,
    surplus: s?.netDisposableSurplus,
    dti: s?.debtToGrossIncome,
    decision: s?.committeeDecision?.decision ?? s?.recommendation ?? s?.decision,
    assumedIncome: s?.usesAssumedNetIncome,
    assumedCosts: s?.usesAssumedLivingCosts,
    flags: textList(s?.riskFlags),
});

const diff = (a, b) => (Number.isFinite(a) && Number.isFinite(b) ? b - a : null);

export function summariseStress(result) {
    const baseline = readSide(result?.baseline);
    const scenario = readSide(result?.scenario);
    const c = result?.comparison;

    const changed =
        typeof c?.recommendationChanged === "boolean"
        ? c.recommendationChanged
        : baseline.decision && scenario.decision
            ? baseline.decision !== scenario.decision
            : null;

    return {
        baseline,
        scenario,
        repaymentDelta: c?.monthlyRepaymentDelta ?? diff(baseline.repayment, scenario.repayment),
        surplusDelta: c?.netDisposableSurplusDelta ?? diff(baseline.surplus, scenario.surplus),
        dtiDelta: c?.debtToGrossIncomeDelta ?? diff(baseline.dti, scenario.dti),
        changed,
        worsened:
        baseline.decision && scenario.decision
            ? (RANK[scenario.decision] ?? 0) > (RANK[baseline.decision] ?? 0)
            : null,
        // Flags are mostly identical on both sides, so show shared ones once
        // and list only what the rate shock adds.
        addedFlags: scenario.flags.filter((f) => !baseline.flags.includes(f)),
        assumptions: textList(result?.assumptions),
        disclaimer: result?.disclaimer,
    };
}

/** Totals across every application that returned a result. */
export function summarisePortfolio(summaries) {
    const done = summaries.filter(Boolean);
    const sum = (pick) => done.reduce((t, s) => t + (Number.isFinite(pick(s)) ? pick(s) : 0), 0);

    return {
        count: done.length,
        baselineTotal: sum((s) => s.baseline.repayment),
        scenarioTotal: sum((s) => s.scenario.repayment),
        deltaTotal: sum((s) => s.repaymentDelta),
        changed: done.filter((s) => s.changed).length,
        worsened: done.filter((s) => s.worsened).length,
        toDecline: done.filter(
        (s) => s.scenario.decision === "Decline" && s.baseline.decision !== "Decline"
        ).length,
    };
}

export const decisionText = (d) => label(d);