//==================================================================
// Audit logic (UTL-03)
// Pure functions that reshape the saved AI reports and decisions into plain
// objects for the Audit Console page. Nothing here touches the network or
// React. Because the shape of some report sections is not fully fixed, most
// functions read fields defensively and fall back to placeholders. The first
// half covers the optional credit memo and generation details; the second
// half covers the fields the schema guarantees.
//==================================================================

import { NOT_VALUED, apr, label, textList } from "./format";
import { firstFinite } from "./dossierLogic"; // add `export` to firstFinite in dossierLogic.js

// Item shapes inside creditMemo, analysis and generation are not spelled out in the
// contract. Everything below is defensive. Check the guesses against a real saved
// agent-report and fix them here, nowhere else.

//==================================================================
// Turns any item from a report (string, object or something else) into one
// readable line, joining its role, recommendation and description where
// present.
//==================================================================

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

//==================================================================
// Applies readable to every item of a list. A single non-empty string
// becomes a one-item list; anything else gives an empty list.
//==================================================================

const readableList = (v) =>
    Array.isArray(v) ? v.map(readable) : typeof v === "string" && v ? [v] : [];

export const num = (n) => (Number.isFinite(n) ? n.toLocaleString("en-IE") : NOT_VALUED);
export const ms = (n) => (Number.isFinite(n) ? `${n.toLocaleString("en-IE")} ms` : NOT_VALUED);

//==================================================================
// Maps the market trend codes from the report to the words shown on screen.
//==================================================================
export const TREND_LABELS = {
    rising: "Rising",
    falling: "Falling",
    unchanged: "Unchanged",
    stable: "Unchanged",
    unavailable: "Unavailable",
    not_researched: "Not researched",
};

//==================================================================
// Summarises one agent's section of the report: its recommendation, summary,
// concerns, evidence ids, risk flags, assumptions, conditions and notes.
//==================================================================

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

//==================================================================
// Summarises the committee outcome from the report and decision: the final
// and policy recommendations, whether they match, agreements, disagreements,
// conditions, limitations and the evidence list.
//==================================================================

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

//==================================================================
// Summarises the market researcher section: the ECB base rate (with a note
// when unavailable or stale), evidence dates and age, source, and the
// mortgage benchmark with its trend.
//==================================================================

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

//==================================================================
// Summarises how the report was generated: provider, framework, versions,
// status, total time, and per-role model, timing, attempts and token counts.
//==================================================================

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

//==================================================================
// The four AI agents, with the report key, display title and agent number of
// each.
//==================================================================

export const AGENTS = [
    { key: "underwritingStrategist", title: "underwriting strategist", agent: 4 },
    { key: "valuation", title: "valuation agent", agent: 2 },
    { key: "affordability", title: "affordability agent", agent: 1 },
    { key: "marketResearcher", title: "market and macro researcher", agent: 3 },
];

//==================================================================
// Compares each agent's recommendation with the final decision and returns
// every vote, how many agree and whether the result was unanimous.
//==================================================================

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

//==================================================================
// Compares the AI committee decision with what the underwriter did, using
// the application status. Returns 'consistent', 'differs', or null if no
// human decision has been made.
//==================================================================

function humanVsAi(aiDecision, status) {
    if (!aiDecision) return null;
    const approved = ["Underwriter_Approved", "Funded", "Closed"].includes(status);
    const declined = status === "Declined";
    if (approved) return aiDecision === "Decline" ? "differs" : "consistent";
    if (declined) return aiDecision === "Decline" ? "consistent" : "differs";
    return null;
}

//==================================================================
// Builds the ordered audit trail: application submitted, AI valuation run,
// committee recommendation, underwriter decision and loan note minted. Each
// step has a label, time, detail and a done flag.
//==================================================================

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

//==================================================================
// Summarises how the valuation's AI run was produced: mode, whether it is a
// synthetic test fixture, fallback reason, versions, request and response
// ids, disclaimer and model version.
//==================================================================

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