import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet, getOrNull } from "../api";
import { NOT_VALUED, eur, pct, yesNo, label } from "../format";
import { handleLoadError } from "../functions/handleLoadError";

export default function AuditConsole() {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [property, setProperty] = useState(null);
  const [report, setReport] = useState(null);
  const [decision, setDecision] = useState(null);
  const [error, setError] = useState("");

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

  if (error) return <p role="alert">{error}</p>;
  if (!application || !property) return <p>Loading...</p>;

  const strategist = report?.underwritingStrategist;
  const valuation = report?.valuation;
  const affordability = report?.affordability;
  const market = report?.marketResearcher;

  return (
    <div className="data-page">
      <h1 className="data-h1">Audit Console: {application.applicationId}</h1>

      <p className="description">Borrower: {application.borrowerId}</p>
      <p className="description pb-4">Status: {application.status}</p>

      <div className="flex mb-8 justify-center white-card-shadow light:black-card-shadow p-3">
        <table>
          <thead>
            <tr>
              <th>underwriting strategist</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="invisibleRow"></td>
            </tr>

            <tr>
              <td>recommendation: {label(strategist?.recommendation)}</td>
            </tr>
            <tr>
              <td>notes: {strategist?.notes || NOT_VALUED}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-2 gap-4 items-start mb-8 white-card-shadow light:black-card-shadow p-3">
        <table>
          <thead>
            <tr>
              <th>valuation agent</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="invisibleRow"></td>
            </tr>

            <tr>
              <td>asking: {eur(property.askingPrice)}</td>
            </tr>
            <tr>
              <td>model: {eur(valuation?.modelValue)}</td>
            </tr>
            <tr>
              <td>overvalued: {yesNo(valuation?.overvalued)}</td>
            </tr>
            <tr>
              <td>ltv: {pct(valuation?.verifiedLtv)}</td>
            </tr>
          </tbody>
        </table>

        <table>
          <thead>
            <tr>
              <th>affordability agent</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="invisibleRow"></td>
            </tr>

            <tr>
              <td>surplus: {eur(affordability?.netDisposableSurplus)}</td>
            </tr>
            <tr>
              <td>stressed repayment: {eur(affordability?.stressTestedRepayment)}</td>
            </tr>
            <tr>
              <td>within cap: {yesNo(affordability?.withinRegulatoryCap)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex mb-8 justify-center white-card-shadow light:black-card-shadow p-3">
        <table>
          <thead>
            <tr>
              <th>market and macro researcher</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="invisibleRow"></td>
            </tr>

            <tr>
              <td>
                base rate:{" "}
                {Number.isFinite(market?.centralBankBaseRate)
                  ? `${market.centralBankBaseRate}%`
                  : NOT_VALUED}
              </td>
            </tr>
            <tr>
              <td>benchmark trend: {market?.mortgageBenchmarkTrend || NOT_VALUED}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex mb-8 justify-center white-card-shadow light:black-card-shadow p-3">
        <table className="border-collapse">
          <thead>
            <tr>
              <th>committee decision (AI Recommendation)</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="invisibleRow"></td>
            </tr>

            {decision ? (
              <>
                <tr>
                  <td>recommendation: {label(decision.decision)}</td>
                </tr>
                <tr>
                  <td>summary: {decision.reasoningSummary || NOT_VALUED}</td>
                </tr>
                <tr>
                  <td>
                    conditions:{" "}
                    {Array.isArray(decision.conditions) && decision.conditions.length > 0 ? (
                      <ul>
                        {decision.conditions.map((c, i) => (
                          <li key={i}>{c.description}</li>
                        ))}
                      </ul>
                    ) : (
                      "none"
                    )}
                  </td>
                </tr>
              </>
            ) : (
              <tr>
                <td>{NOT_VALUED}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <button
        className="progressButton"
        onClick={() => navigate(`/decision-action/${applicationId}`)}
      >
        See Final Approval
      </button>
    </div>
  );
}