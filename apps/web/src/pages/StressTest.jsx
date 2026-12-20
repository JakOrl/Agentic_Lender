//==================================================================
// Stress Test (page)
// Lets staff simulate an interest-rate shock. A slider picks how many
// basis points to add to the baseline APR, and the backend re-runs the
// affordability and recommendation for each application at that rate.
// Opened for a single application (/stress-test/:applicationId) it
// shows a baseline versus scenario comparison; opened without an id it
// runs every active application and shows portfolio totals plus a row
// per application. Nothing is saved and borrowers cannot use it.
//==================================================================

import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { apiGet, apiPost } from "../services/api";

import { NOT_VALUED, eur, label, apr, yesNo } from "../utils/format";
import { handleLoadError } from "../utils/handleLoadError";
import useRole from "../utils/useRole";
import {
    ACTIVE_STATUSES,
    MAX_BPS,
    MIN_BPS,
    STEP_BPS,
    BASELINE_APR,
    bpsToApr,
    decisionText,
    dtiText,
    signedEur,
    signedPts,
    summarisePortfolio,
    summariseStress,
} from "../utils/stressLogic";

import { Card, Row } from "../components/table";
import Notes from "../components/notes";

const CONCURRENCY = 4;

//==================================================================
// runPool
// Runs an async worker over a list of items, with at most `limit`
// running at once. Resolves when every item has been processed.
//==================================================================

async function runPool(items, limit, worker) {
    const queue = [...items];
    const runners = Array.from({ length: Math.min(limit, queue.length) }, async () => {
        while (queue.length) await worker(queue.shift());
    });
    await Promise.all(runners);
}

//==================================================================
// Bar
// A labelled horizontal bar showing a euro value as a share of `max`.
// `faded` draws it lighter, used for the baseline bar.
//==================================================================

function Bar({ name, value, max, faded }) {
    const width = max > 0 && Number.isFinite(value) ? (value / max) * 100 : 0;
    return (
        <div className="my-2">
        <div className="flex justify-between font-mono text-sm">
            <span>{name}</span>
            <span>{eur(value)}</span>
        </div>
        <div style={{ background: "rgba(128,128,128,0.15)", height: 14 }}>
            <div
            style={{
                width: `${width}%`,
                height: "100%",
                background: "currentColor",
                opacity: faded ? 0.4 : 1,
            }}
            />
        </div>
        </div>
    );
}

//==================================================================
// StressTest
// The page component. Loads either the one application in the URL or
// all active applications, holds the slider value and the per-row
// results, and renders the controls, portfolio totals, results table
// and single-application comparison cards.
//==================================================================

export default function StressTest() {
    const { applicationId } = useParams();
    const navigate = useNavigate();
    const { role } = useRole();

    const [apps, setApps] = useState(null);
    const [error, setError] = useState("");
    const [bps, setBps] = useState(200);
    const [ranBps, setRanBps] = useState(null);
    const [rows, setRows] = useState({});
    const [running, setRunning] = useState(false);
    const runId = useRef(0);

    const single = !!applicationId;

    useEffect(() => {
        let cancelled = false;

        //==================================================================
        // load
        // Fetches the single application, or the list of applications
        // filtered to the active statuses, and stores them in state.
        // Failures go to handleLoadError.
        //==================================================================

        async function load() {
            try {
                if (single) {
                    const app = await apiGet(`/applications/${applicationId}`);

                    if (!cancelled) setApps([app]);
                } else {
                    const data = await apiGet("/applications");

                    if (!cancelled) {
                        setApps(
                            data.applications.filter((a) =>
                                ACTIVE_STATUSES.includes(a.status)
                            )
                        );
                    }
                }
            } catch (err) {
                if (!cancelled) {
                    handleLoadError(err, navigate, setError);
                }
            }
        }

        load();

        return () => {
            cancelled = true;
            runId.current += 1;
        };
    }, [applicationId, single, navigate]);

    //==================================================================
    // run
    // Runs the simulation at the chosen basis points. Posts a stress
    // test for each application (a few at a time) and records each
    // row as done or failed. Results from an older run are ignored if
    // a newer run or a change of page has started since.
    //==================================================================
    
    async function run() {
        const id = ++runId.current;
        const scenarioApr = bpsToApr(bps);

        setRanBps(bps);
        setRunning(true);
        setRows(Object.fromEntries(apps.map((a) => [a.applicationId, { state: "running" }])));

        await runPool(apps, CONCURRENCY, async (app) => {
        try {
            const result = await apiPost(`/applications/${app.applicationId}/stress-test`, {
            scenarioApr,
            });
            if (id === runId.current) {
            setRows((p) => ({ ...p, [app.applicationId]: { state: "done", result } }));
            }
        } catch (err) {
            if (err.status === 401 || err.message === "Not signed in") {
            navigate("/login");
            return;
            }
            if (id === runId.current) {
            setRows((p) => ({
                ...p,
                [app.applicationId]: { state: "error", message: err.message },
            }));
            }
        }
        });

        if (id === runId.current) setRunning(false);
    }

    if (error) return <div className="data-page"><p role="alert">{error}</p></div>;
    if (!apps) return <div className="data-page"><p>Loading...</p></div>;

    if (role === "borrower") {
        return (
        <div className="data-page">
            <p role="alert">The stress-test simulator is for staff only.</p>
        </div>
        );
    }

    const parsed = apps.map((a) => {
        const r = rows[a.applicationId];
        return {
        app: a,
        state: r?.state ?? "idle",
        message: r?.message,
        s: r?.result ? summariseStress(r.result) : null,
        };
    });
    const totals = summarisePortfolio(parsed.map((p) => p.s));
    const failed = parsed.filter((p) => p.state === "error").length;
    const stale = ranBps !== null && ranBps !== bps;
    const scenarioApr = bpsToApr(bps);
    const maxTotal = Math.max(totals.baselineTotal, totals.scenarioTotal);
    const one = single ? parsed[0]?.s : null;

    return (
        <div className="data-page">
        <h1 className="data-h1">
            Stress Test{single ? `: ${applicationId}` : ": Active Portfolio"}
        </h1>
        <hr className="data-hr"/>   

        <p role="note" className="description pb-1">
            This simulates an interest-rate shock, compared with the illustrative{" "}
            {apr(BASELINE_APR)} baseline rather than a saved loan rate. 
        </p>
        <p role="note" className="description pb-4">
            Nothing is saved, and no application status or approved rate changes.
        </p>

        <div className="white-card-shadow light:black-card-shadow p-3 my-4">
            <h2>Rate shock</h2>
            <label htmlFor="bps" className="font-mono text-sm">
            +{bps} bps → scenario APR {apr(scenarioApr)}
            </label>
            <input
            id="bps"
            type="range"
            min={MIN_BPS}
            max={MAX_BPS}
            step={STEP_BPS}
            value={bps}
            onChange={(e) => setBps(Number(e.target.value))}
            className="w-full my-2"
            disabled={running}
            />
            <div className="flex justify-between font-mono text-sm">
            <span>+{MIN_BPS} bps</span>
            <span>+{MAX_BPS} bps</span>
            </div>

            <p className="description pt-2">
            {single
                ? "Runs this application at the scenario rate."
                : `Runs ${apps.length} active application${apps.length === 1 ? "" : "s"} (${ACTIVE_STATUSES.map(label).join(", ")}).`}
            </p>

            <button
            className="action-button-login mt-2"
            onClick={run}
            disabled={running || apps.length === 0}
            >
            {running ? "Running..." : ranBps === null ? "Run simulation" : "Run again"}
            </button>
            {stale && !running && (
            <p role="status" className="description">
                Results below are for +{ranBps} bps. Run again to update them for +{bps} bps.
            </p>
            )}
        </div>

        {apps.length === 0 && <p>No active applications to test.</p>}

        {ranBps !== null && (
            <>
            <div className="white-card-shadow light:black-card-shadow p-3 my-4">
                <h2>Portfolio impact at +{ranBps} bps</h2>
                <Bar name="monthly repayments at baseline" value={totals.baselineTotal} max={maxTotal} faded />
                <Bar name="monthly repayments at scenario" value={totals.scenarioTotal} max={maxTotal} />
                <table className="mt-3">
                <tbody>
                    <Row k="applications simulated">{totals.count} of {apps.length}</Row>
                    <Row k="extra monthly repayments">{signedEur(totals.deltaTotal)}</Row>
                    <Row k="recommendation changed">{totals.changed}</Row>
                    <Row k="recommendation worsened">{totals.worsened}</Row>
                    <Row k="newly recommended to decline">{totals.toDecline}</Row>
                    {failed > 0 && <Row k="failed">{failed}</Row>}
                </tbody>
                </table>
            </div>

            <div className="white-card-shadow light:black-card-shadow p-3 my-4">
                <h2>By application</h2>
                <table>
                <thead>
                    <tr className="pipeline-head-row">
                    <th>application</th>
                    <th>status</th>
                    <th>monthly repayment</th>
                    <th>debt-to-gross-income</th>
                    <th>recommendation</th>
                    </tr>
                </thead>
                <tbody>
                    {parsed.map(({ app, state, message, s }) => (
                    <tr
                        key={app.applicationId}
                        className="pipelineRow"
                        onClick={() => navigate(`/loan-dossier/${app.applicationId}`)}
                    >
                        <td>{app.applicationId}</td>
                        <td>{label(app.status)}</td>
                        {state === "done" && s ? (
                        <>
                            <td>
                            {eur(s.baseline.repayment)} → {eur(s.scenario.repayment)}{" "}
                            <span className="description">({signedEur(s.repaymentDelta)})</span>
                            </td>
                            <td>
                            {dtiText(s.baseline.dti)} → {dtiText(s.scenario.dti)}{" "}
                            <span className="description">({signedPts(s.dtiDelta)})</span>
                            </td>
                            <td>
                            {decisionText(s.baseline.decision)} → {decisionText(s.scenario.decision)}
                            {s.changed ? (s.worsened ? " (worse)" : " (changed)") : ""}
                            </td>
                        </>
                        ) : (
                        <td colSpan={3}>
                            {state === "running" && "Running..."}
                            {state === "error" && `Failed: ${message}`}
                            {state === "idle" && NOT_VALUED}
                        </td>
                        )}
                    </tr>
                    ))}
                </tbody>
                </table>
                <p className="description">Click a row to open its dossier.</p>
            </div>
            </>
        )}

        {one && (
            <div className="my-4 grid grid-cols-2 gap-4 items-start">
            <Card heading="at baseline">
                <Row k="APR">{apr(one.baseline.apr)}</Row>
                <Row k="monthly repayment">{eur(one.baseline.repayment)}</Row>
                <Row k="net disposable surplus">{eur(one.baseline.surplus)}</Row>
                <Row k="debt-to-gross-income">{dtiText(one.baseline.dti)}</Row>
                <Row k="recommendation">{decisionText(one.baseline.decision)}</Row>
                <Row k="net income assumed">{yesNo(one.baseline.assumedIncome)}</Row>
                <Row k="living costs assumed">{yesNo(one.baseline.assumedCosts)}</Row>
                <Row k="risk flags (apply to both)">
                {one.baseline.flags.length ? <Notes items={one.baseline.flags} /> : "None recorded"}
                </Row>
            </Card>
            <Card heading="at scenario">
                <Row k="APR">{apr(one.scenario.apr)}</Row>
                <Row k="monthly repayment">{eur(one.scenario.repayment)}</Row>
                <Row k="net disposable surplus">{eur(one.scenario.surplus)}</Row>
                <Row k="debt-to-gross-income">{dtiText(one.scenario.dti)}</Row>
                <Row k="recommendation">{decisionText(one.scenario.decision)}</Row>
                <Row k="net income assumed">{yesNo(one.scenario.assumedIncome)}</Row>
                <Row k="living costs assumed">{yesNo(one.scenario.assumedCosts)}</Row>
                <Row k="flags added by the shock">
                {one.addedFlags.length ? <Notes items={one.addedFlags} /> : "None added"}
                </Row>
            </Card>
            </div>
        )}

        {one && one.assumptions.length > 0 && (
            <div className="white-card-shadow light:black-card-shadow p-3 my-4">
            <h2>Assumptions</h2>
            <Notes items={one.assumptions} />
            {one.disclaimer && <p className="description">{one.disclaimer}</p>}
            </div>
        )}

        <div className="my-4 white-card-shadow light:black-card-shadow p-3 w-fit">
            {single ? (
            <>
                <button
                className="action-button-login mr-2"
                onClick={() => navigate(`/loan-dossier/${applicationId}`)}
                >
                Back to Dossier
                </button>
                <button className="action-button-signup" onClick={() => navigate("/stress-test")}>
                Whole portfolio
                </button>
            </>
            ) : (
            <button className="action-button-signup" onClick={() => navigate("/pipeline")}>
                Back to Pipeline
            </button>
            )}
        </div>
        </div>
    );
}