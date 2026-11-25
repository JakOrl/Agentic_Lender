import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { apiGet, getOrNull } from "../api";
import { NOT_VALUED, eur, pct, yesNo, label } from "../format";
import { handleLoadError } from "../functions/handleLoadError";

const REASONS = {
    applied: "Green Mortgage discount applied.",
    ber_not_eligible: "No discount: the property's BER rating is below the B3 cut-off.",
    no_certificate: "No discount: no BER certificate reference is on file.",
    not_confirmed: "No discount: the underwriter did not confirm the BER certificate.",
};

const apr = (v) => (Number.isFinite(v) ? `${v.toFixed(2)}%` : NOT_VALUED);
const date = (v) =>
    v ? new Date(v).toLocaleString([], { dateStyle: "short", timeStyle: "short" }) : NOT_VALUED;

function flags(items) {
    if (!Array.isArray(items)) return NOT_VALUED;
    if (items.length === 0) return "None flagged";
    return items.map((f) => f?.description ?? f?.message ?? String(f)).join("; ");
}

function underwriterOutcome(status) {
    if (status === "Underwriter_Approved" || status === "Funded") return "Approved";
    if (status === "Declined") return "Declined";
    return "Pending";
}

function Section({ title, rows, children }) {
    return (
        <section className="mb-6 break-inside-avoid">
        <h2 className="text-lg font-bold border-b border-black mb-2 text-black">{title}</h2>
        {rows && (
            <table className="w-full text-sm">
            <tbody>
                {rows.map((row, index) => {
                    if (!row || row.length === 0) {
                        return (
                            <tr key={`spacer-${index}`}>
                                <td colSpan={2} className="opacity-0 py-3 border-0 no-highlight"></td>
                            </tr>
                        );
                    }

                    const [name, value] = row;

                    return (
                        <tr key={name} className="border-b border-gray-300 align-top">
                            <td className="py-1 pr-4 w-1/2 font-semibold no-highlight">
                                {name}
                            </td>
                            <td className="py-1 break-all no-highlight mb-0.5">
                                {value === undefined || value === null || value === "" ? NOT_VALUED : value}
                            </td>
                        </tr>
                    );
                })}
            </tbody>
            </table>
        )}
        {children}
        </section>
    );
}

export default function ExportSummary() {
    const { applicationId } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const printed = useRef(false);

    useEffect(() => {
        const previousTitle = document.title;
        document.title = `Case Summary - ${applicationId}`;
        return () => { document.title = previousTitle; };
    }, [applicationId]);

    useEffect(() => {
        async function load() {
        try {
            const application = await apiGet(`/applications/${applicationId}`);
            const property = await apiGet(`/properties/${application.propertyId}`);
            const [valuation, report, decision, loanNote] = await Promise.all([
            getOrNull(`/applications/${applicationId}/valuation`),
            getOrNull(`/applications/${applicationId}/agent-report`),
            getOrNull(`/applications/${applicationId}/decision`),
            getOrNull(`/applications/${applicationId}/loan-note`),
            ]);

            // Only exists once minted. A 502 (ledger down) must not break the page.
            let audit = null;
            let auditUnavailable = false;
            if (loanNote) {
            try {
                audit = await getOrNull(`/applications/${applicationId}/audit/verify`);
            } catch (err) {
                if (err.status === 401 || err.message === "Not signed in") throw err;
                auditUnavailable = true;
            }
            }

            setData({ application, property, valuation, report, decision, loanNote, audit, auditUnavailable });
        } catch (err) {
            handleLoadError(err, navigate, setError);
        }
        }
        load();
    }, [applicationId, navigate]);

    // Open the print dialog once the data has rendered
    useEffect(() => {
        if (!data || printed.current) return;
        printed.current = true;
        const t = setTimeout(() => window.print(), 400);
        return () => clearTimeout(t);
    }, [data]);

    if (error) return <div className="data-page"><p role="alert">{error}</p></div>;
    if (!data) return <div className="data-page"><p>Loading...</p></div>;

    const { application, property, valuation, report, decision, loanNote, audit, auditUnavailable } = data;

    const affordability = report?.affordability;
    const strategist = report?.underwritingStrategist;
    const market = report?.marketResearcher;

    const confidenceRange = Array.isArray(valuation?.confidenceRange)
        ? `${eur(valuation.confidenceRange[0])} to ${eur(valuation.confidenceRange[1])}`
        : NOT_VALUED;

    const withinCap =
        affordability?.regulatoryCheckPerformed === false
        ? "Not checked"
        : yesNo(affordability?.withinRegulatoryCap);

    const rateUsable =
        Number.isFinite(market?.centralBankBaseRate) &&
        market?.evidenceStatus !== "missing" &&
        market?.evidenceStatus !== "invalid";

    const green = strategist?.greenMortgageEligibleProvisional;
    const greenText =
        typeof green !== "boolean"
        ? NOT_VALUED
        : green
            ? `Eligible (${apr(strategist.baselineApr)} to ${apr(strategist.illustrativeDiscountedApr)})`
            : "Not eligible";

    // The loan note carries the APR once minted, otherwise the application does
    const aprSource = loanNote ?? application;
    const finalApr = aprSource.apr ?? aprSource.finalApr;

    let auditRows;
    if (auditUnavailable) {
        auditRows = [["Result", "Could not be checked (ledger unavailable)"]];
    } else if (!audit) {
        auditRows = [["Result", NOT_VALUED]];
    } else {
        auditRows = [
        ["Result", audit.match ? "Passed" : "Failed"],
        ["Saved decision unchanged", yesNo(audit.recordMatch)],
        ["Matches blockchain", audit.chainHash === null ? "Not found on chain" : yesNo(audit.chainMatch)],
        [
            "Changed fields",
            Array.isArray(audit.changedFields) && audit.changedFields.length > 0
            ? audit.changedFields.join(", ")
            : "None",
        ],
        ["Checked at", date(audit.checkedAt)],
        ];
    }

    return (
        <div className="export-page">
        <div className="print:hidden grid grid-cols-2 gap-2 mb-6">
            <button className="action-button-login" onClick={() => window.print()}>
                Print / Save as PDF
            </button>
            <button className="action-button-signup" onClick={() => navigate(-1)}>
                Back
            </button>
        </div>

        <h1 className="text-2xl font-bold mb-1 text-black">Case Summary: {application.applicationId}</h1>

        <Section
            title="Application"
            rows={[
            ["Borrower", application.borrowerId],
            ["Broker", application.brokerId],
            ["Underwriter", application.underwriterId],
            [],
            ["Requested amount", eur(application.requestedAmount)],
            ["Term (years)", application.termYears],
            ["Gross annual income", eur(application.grossAnnualIncome)],
            ["Existing debt (per month)", eur(application.existingDebt)],
            ["Deposit", eur(application.deposit)],
            [],
            ["Status", application.status],
            ["Created", date(application.createdAt)],
            ["Last updated", date(application.updatedAt)],
            ]}
        />

        <Section
            title="Property"
            rows={[
            ["County", property.county],
            ["Type", property.propertyType],
            ["Bedrooms", property.bedrooms],
            ["Size", `${property.sizeSqm} m²`],
            [],
            ["BER", property.berRating],
            ["BER certificate ref", property.berCertificateRef],
            ["Asking price", eur(property.askingPrice)],
            ]}
        />

        <Section
            title="Valuation"
            rows={[
            ["Model value", eur(valuation?.estimatedValue)],
            ["Confidence range", confidenceRange],
            ["Model version", valuation?.modelVersion],
            ["Verified LTV", pct(report?.valuation?.verifiedLtv)],
            ["Overvalued?", yesNo(report?.valuation?.overvalued)],
            ]}
        />

        <Section
            title="AI Report"
            rows={[
            ["Affordability: stressed repayment", eur(affordability?.stressTestedRepayment)],
            ["Affordability: net disposable surplus", eur(affordability?.netDisposableSurplus)],
            ["Affordability: within regulatory cap", withinCap],
            ["Affordability: summary", affordability?.summary],
            ["Affordability: risk flags", flags(affordability?.riskFlags)],
            [],
            ["Valuation: summary", report?.valuation?.summary],
            ["Valuation: risk flags", flags(report?.valuation?.riskFlags)],
            [],
            ["Market: ECB base rate", rateUsable ? `${market.centralBankBaseRate}%` : NOT_VALUED],
            ["Market: benchmark trend", label(market?.mortgageBenchmarkTrend)],
            ["Market: summary", market?.summary],
            [],
            ["Strategist: recommendation", label(strategist?.recommendation)],
            ["Strategist: notes", strategist?.notes],
            ["Strategist: green mortgage (provisional)", greenText],
            ["Strategist: risk flags", flags(strategist?.riskFlags)],
            ]}
        />

        <Section
            title="Decisions"
            rows={[
            ["AI committee decision", label(decision?.decision)],
            ["AI reasoning", decision?.reasoningSummary],
            ["Underwriter decision", underwriterOutcome(application.status)],
            ]}
        >
            {Array.isArray(decision?.conditions) && decision.conditions.length > 0 && (
            <div className="mt-2 text-sm">
                <p className="font-semibold">Conditions</p>
                <ul className="list-disc ml-5">
                {decision.conditions.map((c, i) => (
                    <li key={i}>
                    {c.type ? `${label(c.type)}: ` : ""}
                    {c.description}
                    </li>
                ))}
                </ul>
            </div>
            )}
        </Section>

        <Section
            title="APR Breakdown"
            rows={
            Number.isFinite(finalApr)
                ? [
                    ["Base APR", apr(aprSource.baseApr)],
                    ["Green discount", `${((aprSource.discountBasisPoints ?? 0) / 100).toFixed(2)}%`],
                    ["Final APR", apr(finalApr)],
                    [
                    "Discount reason",
                    aprSource.greenDiscountReason &&
                        (REASONS[aprSource.greenDiscountReason] ?? label(aprSource.greenDiscountReason)),
                    ],
                ]
                : [["APR", "Set when an underwriter approves the application"]]
            }
        />

        {loanNote && (
            <>
            <Section
                title="Loan Note"
                rows={[
                ["Token id", loanNote.tokenId],
                ["Transaction id", loanNote.blockchainTxId],
                ["SHA-256 hash", loanNote.sha256Hash],
                ["Principal", eur(loanNote.principal)],
                ["Minted at", date(loanNote.mintedAt)],
                ]}
            />
            <Section title="Audit Check" rows={auditRows} />
            </>
        )}

        <div className="print:hidden grid grid-cols-2 gap-2 mt-10 mb-6">
            <button className="action-button-login" onClick={() => window.print()}>
                Print / Save as PDF
            </button>
            <button className="action-button-signup" onClick={() => navigate(-1)}>
                Back
            </button>
        </div>
        </div>
    );
}