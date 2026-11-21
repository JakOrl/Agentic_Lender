import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet, getOrNull } from "../api";
import { NOT_VALUED, eur, pct, yesNo, label } from "../format";
import { handleLoadError } from "../functions/handleLoadError";
import { auth } from "../firebase";
import { onAuthStateChanged } from "firebase/auth";
import CanvasFrame from "../components/canvasFrame";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const IMG_BASE = "absolute -translate-x-1/2 -translate-y-1/2 max-w-none";

const AGENT_FRAMES = {
  1: { src: "/frames/agent-1", 
        imgClass: "left-1/2 top-1/2 w-[80%] [clip-path:inset(13%_12%_11%_12%)] opac-animation", 
        frameCount: 56},
  2: { src: "/frames/agent-2", 
        imgClass: "left-1/2 top-[calc(50%+4px)] w-[90%] [clip-path:inset(16%_20%_17%_20%)] opac-animation", 
        frameCount: 67},
  3: { src: "/frames/agent-3", 
        imgClass: "left-[calc(50%-10px)] top-[calc(50%+12px)] w-[130%] [clip-path:inset(12%_22%_15%_31%)] opac-animation", 
        frameCount: 75},
  4: { src: "/frames/agent-4", 
        imgClass: "left-1/2 top-[calc(50%+6px)] w-[70%] [clip-path:inset(7%_6%_9%_6%)] opac-animation", 
        frameCount: 23},
};

function AgentFrame({ agent }) {
  const { src, imgClass, frameCount } = AGENT_FRAMES[agent];
  return (
    <div className="audit-console-frame">
      <CanvasFrame
        src={src}
        frameCount={frameCount}
        fps={25}
        className={`${IMG_BASE} ${imgClass}`}
      />
    </div>
  );
}

export default function AuditConsole() {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [property, setProperty] = useState(null);
  const [report, setReport] = useState(null);
  const [decision, setDecision] = useState(null);
  const [error, setError] = useState("");
  const [role, setRole] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const app = await apiGet(`/applications/${applicationId}`);
        const prop = await apiGet(`/properties/${app.propertyId}`);
        const [rep, dec] = await Promise.all([
          getOrNull(`/applications/${applicationId}/agent-report`),
          getOrNull(`/applications/${applicationId}/decision`),
        ]);

        setApplication(app);
        setProperty(prop);
        setReport(rep);
        setDecision(dec);
      } catch (err) {
        handleLoadError(err, navigate, setError);
      }
    }
    load();
  }, [applicationId, navigate]);

  useEffect(() => {
    let cancelled = false;

    const stopListening = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setRole("");
        return;
      }

      try {
        const idToken = await user.getIdToken();
        const res = await fetch(`${API_URL}/me`, {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) throw new Error(`GET /me failed with ${res.status}`);
        const data = await res.json();
        if (!cancelled) setRole(data.role || "");
      } catch (err) {
        console.error("Failed to load role", err);
        if (!cancelled) setRole("");
      }
    });

    return () => {
      cancelled = true;
      stopListening();
    };
  }, []);

  if (error) return <div className="data-page"><p role="alert">{error}</p></div>;
  if (!application || !property) return <div className="data-page"><p>Loading...</p></div>;

  const strategist = report?.underwritingStrategist;
  const valuation = report?.valuation;
  const affordability = report?.affordability;
  const market = report?.marketResearcher;

  return (
    <div className="data-page">
      <h1 className="data-h1">Audit Console: {application.applicationId}</h1>

      <p className="description">Borrower: {application.borrowerId}</p>
      <p className="description pb-4">Status: {application.status}</p>

      {/* Underwriting strategist */}
      <div className="grid grid-cols-2 gap-4 items-center">
        <div
          className="blue-card-shadow p-3 h-90 bg-accentGray
          light:black-card-shadow light:bg-mainBlueFaded"
        >
          <AgentFrame agent={4} />
        </div>

        <div className="white-card-shadow light:black-card-shadow p-3">
          <table>
            <thead>
              <tr className="audit-th">
                <th colSpan={2}>underwriting strategist</th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <td colSpan={2} className="invisibleRow"></td>
              </tr>

              <tr className="dossierRow">
                <td>recommendation</td>
                <td>{label(strategist?.recommendation)}</td>
              </tr>
              <tr className="dossierRow">
                <td>notes</td>
                <td>{strategist?.notes || NOT_VALUED}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Valuation agent */}
      <div className="grid grid-cols-2 gap-4 items-center">
        <div className="white-card-shadow light:black-card-shadow p-3">
          <table>
            <thead>
              <tr className="audit-th">
                <th colSpan={2}>valuation agent</th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <td colSpan={2} className="invisibleRow"></td>
              </tr>

              <tr className="dossierRow">
                <td>asking</td>
                <td>{eur(property.askingPrice)}</td>
              </tr>
              <tr className="dossierRow">
                <td>model</td>
                <td>{eur(valuation?.modelValue)}</td>
              </tr>
              <tr className="dossierRow">
                <td>overvalued</td>
                <td>{yesNo(valuation?.overvalued)}</td>
              </tr>
              <tr className="dossierRow">
                <td>ltv</td>
                <td>{pct(valuation?.verifiedLtv)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="white-card-shadow light:black-card-shadow p-3 h-90">
          <AgentFrame agent={2} />
        </div>
      </div>

      {/* Affordability agent */}
      <div className="grid grid-cols-2 gap-4 items-center">
        <div className="white-card-shadow light:black-card-shadow p-3 h-90">
          <AgentFrame agent={1}/>
        </div>

        <div className="white-card-shadow light:black-card-shadow p-3">
          <table>
            <thead>
              <tr className="audit-th">
                <th colSpan={2}>affordability agent</th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <td colSpan={2} className="invisibleRow"></td>
              </tr>

              <tr className="dossierRow">
                <td>surplus</td>
                <td>{eur(affordability?.netDisposableSurplus)}</td>
              </tr>
              <tr className="dossierRow">
                <td>stressed repayment</td>
                <td>{eur(affordability?.stressTestedRepayment)}</td>
              </tr>
              <tr className="dossierRow">
                <td>within cap</td>
                <td>{yesNo(affordability?.withinRegulatoryCap)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Market and macro researcher */}
      <div className="grid grid-cols-2 gap-4 items-center mb-12">
        <div className="white-card-shadow light:black-card-shadow p-3">
          <table>
            <thead>
              <tr className="audit-th">
                <th colSpan={2}>market and macro researcher</th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <td colSpan={2} className="invisibleRow"></td>
              </tr>

              <tr className="dossierRow">
                <td>base rate</td>
                <td>
                  {Number.isFinite(market?.centralBankBaseRate)
                    ? `${market.centralBankBaseRate}%`
                    : NOT_VALUED}
                </td>
              </tr>
              <tr className="dossierRow">
                <td>benchmark trend</td>
                <td>{market?.mortgageBenchmarkTrend || NOT_VALUED}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div
          className="blue-card-shadow p-3 h-90 bg-accentGray
          light:black-card-shadow light:bg-mainBlueFaded"
        >
          <AgentFrame agent={3} />
        </div>
      </div>

      <div className="white-card-shadow light:black-card-shadow p-3 mb-4">
        <h2>Committee Decision (AI Recommendation)</h2>
        {decision ? (
          <div>
            <p>
              <strong>{label(decision.decision)}</strong>
            </p>
            <p>{decision.reasoningSummary || NOT_VALUED}</p>
            {Array.isArray(decision.conditions) &&
              decision.conditions.length > 0 && (
                <ul>
                  {decision.conditions.map((c, i) => (
                    <li key={i}>{c.description}</li>
                  ))}
                </ul>
              )}
          </div>
        ) : (
          <p>{NOT_VALUED}</p>
        )}
        <p className="description">
          Requested {eur(application.requestedAmount)} against a verified LTV of{" "}
          {pct(report?.valuation?.verifiedLtv)}.
        </p>
      </div>

      {role === "underwriter" && (
        <button
          className="progressButton"
          onClick={() => navigate(`/decision-action/${applicationId}`)}
        >
          See Final Approval
        </button>
      )}
    </div>
  );
}