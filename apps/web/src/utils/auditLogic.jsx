import { NOT_VALUED, apr, label, textList } from "./format";
import { firstFinite } from "./dossierLogic"; // add `export` to firstFinite in dossierLogic.js

// Item shapes inside creditMemo, analysis and generation are not spelled out in the
// contract. Everything below is defensive. Check the guesses against a real saved
// agent-report and fix them here, nowhere else.

const readable = (x) => {
    if (typeof x === "string") return x;
    if (!x || typeof x !== "object") return String(x ?? "");
    const head = x.role ?? x.name ?? x.type;
    const body = x.description ?? x.message ?? x.text ?? x.summary ?? x.finding;
    if (x.recommendation && body) {
        return `${head ? `${label(head)}: ` : ""}${label(x.recommendation)}. ${body}`;
    }
    if (x.recommendation) return `${head ? `${label(head)}: ` : ""}${label(x.recommendation)}`;
    if (body) return head ? `${label(head)}: ${body}` : body;
    return JSON.stringify(x);
};

const readableList = (v) =>
    Array.isArray(v) ? v.map(readable) : typeof v === "string" && v ? [v] : [];

export const num = (n) => (Number.isFinite(n) ? n.toLocaleString("en-IE") : NOT_VALUED);
export const ms = (n) => (Number.isFinite(n) ? `${n.toLocaleString("en-IE")} ms` : NOT_VALUED);

export const TREND_LABELS = {
    rising: "Rising",
    falling: "Falling",
    unchanged: "Unchanged",
    stable: "Unchanged",
    unavailable: "Unavailable",
    not_researched: "Not researched",
};

/** One agent's reasoning: its recommendation, narrative, concerns and flags. */
export function agentView(section) {
    const an = section?.analysis;
    return {
        present: !!section,
        recommendation: an?.recommendation ?? section?.recommendation,
        summary: an?.summary ?? section?.summary,
        concerns: readableList(an?.concerns),
        evidenceIds: Array.isArray(an?.evidenceIds) ? an.evidenceIds : [],
        riskFlags: textList(section?.riskFlags),
        assumptions: textList(section?.assumptions),
        conditions: readableList(an?.conditions ?? section?.conditions),
        notes: section?.notes,
    };
}

/** Final committee result, policy result and where they agree. */
export function summariseCommittee({ report, decision }) {
    const memo = report?.creditMemo;
    const final = memo?.recommendation ?? decision?.decision;
    const policy = memo?.policyRecommendation;
    const rawConditions = Array.isArray(decision?.conditions)
        ? decision.conditions
        : Array.isArray(memo?.conditions)
        ? memo.conditions
        : [];

    return {
        hasMemo: !!memo,
        final,
        policy,
        policyMatches: final && policy ? final === policy : null,
        agreement: readableList(memo?.agreementSummary),
        disagreements: readableList(memo?.disagreements),
        roleAssessments: readableList(memo?.roleAssessments),
        reasoning: decision?.reasoningSummary ?? memo?.executiveSummary,
        conditions: rawConditions.map((c) =>
        c?.type && c?.description ? `${label(c.type)}: ${c.description}` : readable(c)
        ),
        limitations: textList(memo?.limitations),
        evidence: (Array.isArray(memo?.evidence) ? memo.evidence : []).map((e) => ({
        id: e?.id ?? e?.evidenceId ?? NOT_VALUED,
        name: e?.sourceName ?? e?.title ?? e?.name ?? e?.type ?? NOT_VALUED,
        detail: e?.summary ?? e?.description ?? e?.series ?? e?.seriesKey ?? null,
        url: e?.sourceUrl ?? e?.url ?? null,
        effectiveDate: e?.effectiveDate ?? null,
        retrievedDate: e?.retrievedDate ?? null,
        })),
    };
}

/** ECB base rate evidence and the CBI mortgage benchmark. */
export function summariseMarket(report) {
    const m = report?.marketResearcher;
    const b = m?.mortgageBenchmark;
    const rate = m?.centralBankBaseRate;

    // 0 is a sentinel when evidence is missing, so only trust it when flagged available
    // (or when stale, which keeps the last known value).
    let baseRateText = "Unavailable";
    if (m?.baseRateAvailable === true && Number.isFinite(rate)) baseRateText = apr(rate);
    else if (m?.evidenceStatus === "stale" && Number.isFinite(rate)) {
        baseRateText = `${apr(rate)} (stale, last known value)`;
    }

    return {
        present: !!m,
        baseRateText,
        evidenceStatus: m?.evidenceStatus,
        researchStatus: m?.researchStatus,
        effectiveDate: m?.effectiveDate,
        retrievedDate: m?.retrievedDate,
        ageText: Number.isFinite(m?.evidenceAgeDays)
        ? `${m.evidenceAgeDays} of max ${m?.maxEvidenceAgeDays ?? 7} days`
        : NOT_VALUED,
        sourceName: m?.sourceName,
        sourceUrl: m?.sourceUrl,
        usedForPricing: m?.usedForPricing,
        trendText: TREND_LABELS[m?.mortgageBenchmarkTrend] ?? label(m?.mortgageBenchmarkTrend),
        benchmark: b
        ? {
            rate: firstFinite(b, ["rate", "latestRate", "currentRate"]),
            change: firstFinite(b, ["basisPointChange", "changeBasisPoints", "bpsChange"]),
            direction: b.direction ?? b.monthlyDirection,
            available: b.available ?? b.benchmarkAvailable,
            status: b.status,
            sourceUrl: b.sourceUrl ?? b.dataUrl,
            }
        : null,
    };
}

/** How the report was generated: framework, providers, models, attempts. */
export function summariseGeneration(report) {
    const g = report?.generation;
    return {
        present: !!g,
        provider: g?.provider,
        framework: g?.framework,
        workflowVersion: g?.workflowVersion,
        promptVersion: g?.promptVersion,
        status: g?.status,
        totalMs: g?.generationTimeMs,
        roles: (Array.isArray(g?.roles) ? g.roles : []).map((r) => ({
        name: r?.role ?? r?.name,
        provider: r?.provider,
        model: r?.model,
        promptVersion: r?.promptVersion,
        timeMs: firstFinite(r, ["generationTimeMs", "timeMs", "durationMs"]),
        attempts: firstFinite(r, ["attempts"]),
        tokensIn: firstFinite(r, ["inputTokens", "promptTokens"]),
        tokensOut: firstFinite(r, ["outputTokens", "completionTokens"]),
        })),
    };
}

// ---------------------------------------------------------------------------
// Schema-guaranteed layer: AgentReport (four maps), CommitteeDecision, ValuationResult.aiRun,
// LoanApplication decision fields, LoanNote. Works without creditMemo or generation.
// ---------------------------------------------------------------------------

export const AGENTS = [
    { key: "underwritingStrategist", title: "underwriting strategist", agent: 4 },
    { key: "valuation", title: "valuation agent", agent: 2 },
    { key: "affordability", title: "affordability agent", agent: 1 },
    { key: "marketResearcher", title: "market and macro researcher", agent: 3 },
];

/** Each agent's recommendation against the final committee decision. */
export function summariseConsensus({ report, decision }) {
    const final = decision?.decision ?? report?.creditMemo?.recommendation;
    const votes = AGENTS.map(({ key, title }) => {
        const recommendation = agentView(report?.[key]).recommendation;
        return {
        key,
        title,
        recommendation,
        matchesFinal: recommendation && final ? recommendation === final : null,
        };
    });
    const voted = votes.filter((v) => v.recommendation);
    const agreeCount = voted.filter((v) => v.matchesFinal).length;

    return {
        final,
        votes,
        votedCount: voted.length,
        agreeCount,
        unanimous: voted.length > 0 && agreeCount === voted.length,
    };
}

/** Human vs AI: did the underwriter go along with the committee's recommendation? */
function humanVsAi(aiDecision, status) {
    if (!aiDecision) return null;
    const approved = ["Underwriter_Approved", "Funded", "Closed"].includes(status);
    const declined = status === "Declined";
    if (approved) return aiDecision === "Decline" ? "differs" : "consistent";
    if (declined) return aiDecision === "Decline" ? "consistent" : "differs";
    return null;
}

/** One ordered trail: application, AI run, committee, underwriter, ledger. */
export function summariseTrail({ application, valuation, report, decision, loanNote }) {
    const status = application?.status;
    const decided = !!application?.decidedAt;
    const comparison = humanVsAi(decision?.decision, status);

    const underwriterDetail = [
        application?.underwriterNotes ? `Notes: ${application.underwriterNotes}` : null,
        comparison === "differs" ? "Differs from the AI recommendation." : null,
        comparison === "consistent" ? "Consistent with the AI recommendation." : null,
        application?.greenProofConfirmed === true ? "BER certificate confirmed." : null,
    ].filter(Boolean).join(" ");

    return [
        { label: "Application submitted", at: application?.createdAt, detail: null },
        {
        label: "AI valuation run",
        at: valuation?.createdAt ?? report?.createdAt,
        detail: valuation?.aiRun?.mode ? label(valuation.aiRun.mode) : null,
        },
        {
        label: "Committee recommendation",
        at: decision?.createdAt,
        detail: decision?.decision ? label(decision.decision) : null,
        },
        {
        label: status === "Declined" ? "Underwriter declined" : "Underwriter approved",
        at: decided ? application.decidedAt : null,
        detail: underwriterDetail || null,
        pendingText: "Awaiting underwriter decision",
        },
        {
        label: "Loan note minted",
        at: loanNote?.mintedAt,
        detail: loanNote?.blockchainTxId ? `Tx ${loanNote.blockchainTxId}` : null,
        pendingText: "Not minted",
        },
    ].map((s) => ({ ...s, done: !!s.at }));
}

/** ValuationResult.aiRun: how and where the result was produced. */
export function summariseRun({ valuation }) {
    const run = valuation?.aiRun;
    return {
        present: !!run,
        mode: run?.mode,
        isSynthetic: run?.mode === "synthetic_fixture",
        fallbackReason: run?.fallbackReason,
        workflowVersion: run?.workflowVersion,
        responseId: run?.responseId,
        requestId: run?.requestId,
        disclaimer: run?.disclaimer,
        modelVersion: valuation?.modelVersion,
        createdAt: valuation?.createdAt,
    };
}