//==================================================================
// Audit Console (page)
// The read-only page where an underwriter inspects exactly how an
// application was assessed. It loads the application, valuation, AI
// committee report, committee decision and loan note, then shows the
// decision trail, how the AI run was produced, the committee consensus,
// each agent's reasoning, and the extended record (evidence, generation
// trail and limitations). From here the user can go back to the Loan
// Dossier or, if they are an underwriter and the application is awaiting
// sign-off, on to the Decision Action page.
//==================================================================

import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet, getOrNull } from "../services/api";

import { NOT_VALUED, yesNo, label, date, textList } from "../utils/format";
import { handleLoadError } from "../utils/handleLoadError";
import useRole from "../utils/useRole";
import {
  AGENTS,
  agentView,
  summariseCommittee,
  summariseConsensus,
  summariseGeneration,
  summariseMarket,
  summariseRun,
  summariseTrail,
  ms,
  num,
} from "../utils/auditLogic";

import { Card, Row } from "../components/table";
import { AgentPanel, ListRow, RawOutput, ReasoningRows } from "../components/agentPanel";

//==================================================================
// AuditConsole
// The page component. Reads the application id from the URL, loads all
// the records for that application, and renders them as sections. Shows
// an error or loading message until the data is ready. Also works out
// whether the signed-in user may go on to make the final decision.
//==================================================================

export default function AuditConsole() {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const { role } = useRole();

  const [application, setApplication] = useState(null);
  const [valuation, setValuation] = useState(null);
  const [report, setReport] = useState(null);
  const [decision, setDecision] = useState(null);
  const [loanNote, setLoanNote] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    //==================================================================
    // load
    // Fetches the application first, then the valuation, agent report,
    // decision and loan note together. Missing optional records come
    // back as null. Any failure is passed to the shared load-error handler.
    //==================================================================
    
    async function load() {
      try {
        const app = await apiGet(`/applications/${applicationId}`);
        const [val, rep, dec, note] = await Promise.all([
          getOrNull(`/applications/${applicationId}/valuation`),
          getOrNull(`/applications/${applicationId}/agent-report`),
          getOrNull(`/applications/${applicationId}/decision`),
          getOrNull(`/applications/${applicationId}/loan-note`),
        ]);
        setApplication(app);
        setValuation(val);
        setReport(rep);
        setDecision(dec);
        setLoanNote(note);
      } catch (err) {
        handleLoadError(err, navigate, setError);
      }
    }
    load();
  }, [applicationId, navigate]);

  if (error) return <div className="data-page"><p role="alert">{error}</p></div>;
  if (!application) return <div className="data-page"><p>Loading...</p></div>;

  const run = summariseRun({ valuation });
  const trail = summariseTrail({ application, valuation, report, decision, loanNote });
  const consensus = summariseConsensus({ report, decision });
  const memo = summariseCommittee({ report, decision });
  const market = summariseMarket(report);
  const gen = summariseGeneration(report);
  const views = Object.fromEntries(AGENTS.map((a) => [a.key, agentView(report?.[a.key])]));

  const hasExtended = memo.hasMemo || gen.present;
  const valuationLimitations = textList(valuation?.limitations ?? report?.valuation?.limitations);
  const canDecide = role === "underwriter" && application.status === "AI_Deliberated";

  return (
    <div className="data-page">
      <h1 className="data-h1">Audit Console: {application.applicationRef ?? application.applicationId}</h1>
      <hr className="data-hr"/>
      <p className="description">Status: {label(application.status)}</p>

      {run.isSynthetic && (
        <p role="note" className="description">
          Example data: this report came from fixed synthetic results, not the trained model.
        </p>
      )}
      <p role="note" className="description pb-4">
        The committee is advisory and every outcome requires human underwriting review.
        {run.disclaimer ? ` ${run.disclaimer}.` : ""} Figures are in the Loan Dossier.
      </p>

      <h2>Decision trail</h2>
      <div className="white-card-shadow light:black-card-shadow p-3 my-4">
        <table>
          <thead>
            <tr className="grid-cols-3">
              <th>step</th>
              <th>when</th>
              <th>detail</th>
            </tr>
          </thead>
          <tbody>
            <tr>
                <td colSpan={1} className="invisibleRow no-highlight"></td>
            </tr>
            {trail.map((s) => (
              <tr key={s.label} className={`grid-cols-3 ${s.done ? "" : "opacity-50 light:opacity-80 light:text-accentGray"}`}>
                <td>{s.label}</td>
                <td>{s.done ? date(s.at) : s.pendingText ?? "Pending"}</td>
                <td>{s.detail ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>AI run</h2>
      <div className="my-4">
        <Card heading="how this result was produced">
          <Row k="mode">{label(run.mode)}</Row>
          <Row k="fallback reason">{run.fallbackReason ?? "None"}</Row>
          <Row k="model version">{run.modelVersion ?? NOT_VALUED}</Row>
          <Row k="workflow version">{run.workflowVersion ?? NOT_VALUED}</Row>
          <Row k="response id">{run.responseId ?? NOT_VALUED}</Row>
          <Row k="request id">{run.requestId ?? NOT_VALUED}</Row>
          <Row k="run at">{date(run.createdAt)}</Row>
        </Card>
      </div>

      {!report && !decision && (
        <p className="description pb-4">
          No AI committee has run for this application yet, so there is nothing to audit.
        </p>
      )}

      {(report || decision) && (
        <>
          <h2>Committee consensus</h2>
          <div className="my-4">
            <Card heading="final recommendation">
              <Row k="decision">{label(consensus.final)}</Row>
              <Row k="agents agreeing">
                {consensus.votedCount === 0
                  ? "No agent recommendations were saved"
                  : `${consensus.agreeCount} of ${consensus.votedCount}${consensus.unanimous ? " (unanimous)" : ""}`}
              </Row>
              {consensus.votes.map((v) => (
                <Row key={v.key} k={v.title}>
                  {v.recommendation
                    ? `${label(v.recommendation)}${v.matchesFinal === false ? " (differs)" : ""}`
                    : "No recommendation saved"}
                </Row>
              ))}
              <Row k="reasoning">{memo.reasoning || NOT_VALUED}</Row>
              <ListRow k="conditions" items={memo.conditions} />
              {memo.hasMemo && (
                <>
                  <Row k="calculated policy result">{label(memo.policy)}</Row>
                  <Row k="final matches policy">
                    {memo.policyMatches === null ? NOT_VALUED : yesNo(memo.policyMatches)}
                  </Row>
                  <ListRow k="agreement" items={memo.agreement} />
                  <ListRow k="disagreements" items={memo.disagreements} />
                  <ListRow k="role assessments" items={memo.roleAssessments} />
                </>
              )}
              <Row k="decided by AI at">{date(decision?.createdAt)}</Row>
            </Card>
          </div>

          <h2>Agent reasoning</h2>

          <AgentPanel agent={4} title="underwriting strategist">
            <ReasoningRows view={views.underwritingStrategist} />
            <ListRow k="resolved conditions" items={views.underwritingStrategist.conditions} />
            <Row k="notes">{views.underwritingStrategist.notes || NOT_VALUED}</Row>
            <Row k="green mortgage policy">
              {report?.underwritingStrategist?.greenMortgagePolicyNote || NOT_VALUED}
            </Row>
            <RawOutput section={report?.underwritingStrategist} />
          </AgentPanel>

          <AgentPanel agent={2} title="valuation agent" frameFirst>
            <ReasoningRows view={views.valuation} />
            <ListRow k="model limitations" items={valuationLimitations} />
            <RawOutput section={report?.valuation} />
          </AgentPanel>

          <AgentPanel agent={1} title="affordability agent">
            <ReasoningRows view={views.affordability} />
            <RawOutput section={report?.affordability} />
          </AgentPanel>

          <AgentPanel agent={3} title="market and macro researcher" frameFirst>
            <ReasoningRows view={views.marketResearcher} />
            <Row k="ECB base rate">{market.baseRateText}</Row>
            <Row k="evidence status">{label(market.evidenceStatus)}</Row>
            <Row k="research status">{label(market.researchStatus)}</Row>
            <Row k="effective / retrieved">
              {market.effectiveDate ?? NOT_VALUED} / {market.retrievedDate ?? NOT_VALUED}
            </Row>
            <Row k="evidence age">{market.ageText}</Row>
            <Row k="source">
              {market.sourceUrl ? (
                <a href={market.sourceUrl} target="_blank" rel="noreferrer">
                  {market.sourceName ?? market.sourceUrl}
                </a>
              ) : (
                market.sourceName ?? NOT_VALUED
              )}
            </Row>
            <Row k="mortgage benchmark trend">{market.trendText}</Row>
            {market.benchmark && (
              <>
                <Row k="CBI mortgage rate">
                  {Number.isFinite(market.benchmark.rate) ? `${market.benchmark.rate.toFixed(2)}%` : NOT_VALUED}
                </Row>
                <Row k="monthly change">
                  {Number.isFinite(market.benchmark.change)
                    ? `${market.benchmark.change > 0 ? "+" : ""}${market.benchmark.change} bps`
                    : NOT_VALUED}
                </Row>
                <Row k="benchmark available">{yesNo(market.benchmark.available)}</Row>
              </>
            )}
            <Row k="used for pricing">{yesNo(market.usedForPricing)}</Row>
            <RawOutput section={report?.marketResearcher} />
          </AgentPanel>

          <h2>Extended committee record</h2>
          {!hasExtended && (
            <p className="description pb-4">
              The credit memo, evidence records and generation trail are not stored with this report.
            </p>
          )}

          {memo.evidence.length > 0 && (
            <div className="white-card-shadow light:black-card-shadow p-3 my-4">
              <h3>Evidence</h3>
              <table>
                <thead>
                  <tr className="audit-th">
                    <th>id</th>
                    <th>source</th>
                    <th>effective</th>
                    <th>retrieved</th>
                  </tr>
                </thead>
                <tbody>
                  {memo.evidence.map((e, i) => (
                    <tr key={`${e.id}-${i}`} className="dossierRow">
                      <td>{e.id}</td>
                      <td>
                        {e.url ? <a href={e.url} target="_blank" rel="noreferrer">{e.name}</a> : e.name}
                        {e.detail && <span className="description"> ({e.detail})</span>}
                      </td>
                      <td>{e.effectiveDate ?? NOT_VALUED}</td>
                      <td>{e.retrievedDate ?? NOT_VALUED}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {gen.present && (
            <div className="white-card-shadow light:black-card-shadow p-3 my-4">
              <h3>Generation trail</h3>
              <table>
                <tbody>
                  <Row k="framework">{gen.framework ?? NOT_VALUED}</Row>
                  <Row k="provider">{gen.provider ?? NOT_VALUED}</Row>
                  <Row k="workflow version">{gen.workflowVersion ?? NOT_VALUED}</Row>
                  <Row k="prompt version">{gen.promptVersion ?? NOT_VALUED}</Row>
                  <Row k="status">{label(gen.status)}</Row>
                  <Row k="total time">{ms(gen.totalMs)}</Row>
                </tbody>
              </table>
              {gen.roles.length > 0 && (
                <table className="mt-4">
                  <thead>
                    <tr className="audit-th">
                      <th>role</th>
                      <th>provider / model</th>
                      <th>prompt</th>
                      <th>attempts</th>
                      <th>time</th>
                      <th>tokens in / out</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gen.roles.map((r, i) => (
                      <tr key={`${r.name}-${i}`} className="dossierRow">
                        <td>{label(r.name)}</td>
                        <td>{r.provider ?? NOT_VALUED} / {r.model ?? NOT_VALUED}</td>
                        <td>{r.promptVersion ?? NOT_VALUED}</td>
                        <td>{num(r.attempts)}</td>
                        <td>{ms(r.timeMs)}</td>
                        <td>{num(r.tokensIn)} / {num(r.tokensOut)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {memo.limitations.length > 0 && (
            <div className="white-card-shadow light:black-card-shadow p-3 my-4">
              <h3>Limitations</h3>
              <ul className="description list-disc pl-5">
                {memo.limitations.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </div>
          )}
        </>
      )}

      <div className="my-4 p-3 white-card-shadow light:black-card-shadow w-fit">
        <button
          className="action-button-login"
          onClick={() => navigate(`/loan-dossier/${applicationId}`)}
        >
          Back to Dossier
        </button>
        {canDecide && (
          <button
            className="action-button-signup ml-2"
            onClick={() => navigate(`/decision-action/${applicationId}`)}
          >
            See Final Approval
          </button>
        )}
      </div>
    </div>
  );
}