import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet, getOrNull } from "../api";
import { NOT_VALUED, eur, pct, yesNo } from "../format";
import { handleLoadError } from "../functions/handleLoadError";

export default function LoanDossier() {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [property, setProperty] = useState(null);
  const [valuation, setValuation] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const app = await apiGet(`/applications/${applicationId}`);
        const prop = await apiGet(`/properties/${app.propertyId}`);
        const [val, rep] = await Promise.all([
          getOrNull(`/applications/${applicationId}/valuation`),
          getOrNull(`/applications/${applicationId}/agent-report`),
        ]);

        setApplication(app);
        setProperty(prop);
        setValuation(val);
        setReport(rep);
      } catch (err) {
        handleLoadError(err, navigate, setError);
      }
    }
    load();
  }, [applicationId, navigate]);

  if (error) return <p role="alert">{error}</p>;
  if (!application || !property) return <p>Loading...</p>;

  const isSynthetic = valuation?.aiRun?.mode === "synthetic_fixture";

  const confidenceRange = Array.isArray(valuation?.confidenceRange)
    ? `${eur(valuation.confidenceRange[0])} to ${eur(valuation.confidenceRange[1])}`
    : NOT_VALUED;

  const affordability = report?.affordability;
  const repayment = affordability?.stressTestedRepayment;
  const surplus = affordability?.netDisposableSurplus;
  const hasAffordability = Number.isFinite(repayment) && Number.isFinite(surplus);
  const repaymentShare =
    hasAffordability && repayment + surplus > 0
      ? Math.round((repayment / (repayment + surplus)) * 100)
      : null;

  return (
    <div className="data-page">
      <h1 className="data-h1">Loan Dossier: {application.applicationId}</h1>

      <p className="description">Borrower: {application.borrowerId}</p>
      <p className="description pb-4">Status: {application.status}</p>

      {isSynthetic && (
        <p role="note" className="description">
          Example data: this valuation came from fixed synthetic results, not the trained model.
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 items-start white-card-shadow light:black-card-shadow p-3">
        <div className="grid gap-14">
          <table>
            <thead>
              <tr className="dossierRow">
                <th>borrower & loan</th>
                <th>value</th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <td colSpan={2} className="invisibleRow"></td>
              </tr>

              <tr className="dossierRow">
                <td>requested amount</td>
                <td>{eur(application.requestedAmount)}</td>
              </tr>
              <tr className="dossierRow">
                <td>term</td>
                <td>{application.termYears}</td>
              </tr>
              <tr className="dossierRow">
                <td>gross annual income</td>
                <td>{eur(application.grossAnnualIncome)}</td>
              </tr>
              <tr className="dossierRow">
                <td>existing debt (month)</td>
                <td>{eur(application.existingDebt)}</td>
              </tr>
              <tr className="dossierRow">
                <td>deposit</td>
                <td>{eur(application.deposit)}</td>
              </tr>
            </tbody>
          </table>

          <table>
            <thead>
              <tr className="dossierRow">
                <th>other</th>
                <th>value</th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <td colSpan={2} className="invisibleRow"></td>
              </tr>

              <tr className="dossierRow">
                <td>county</td>
                <td>{property.county}</td>
              </tr>
              <tr className="dossierRow">
                <td>type</td>
                <td>{property.propertyType}</td>
              </tr>
              <tr className="dossierRow">
                <td>bedrooms</td>
                <td>{property.bedrooms} beds</td>
              </tr>
              <tr className="dossierRow">
                <td>size </td>
                <td>{property.sizeSqm} m²</td>
              </tr>
              <tr className="dossierRow">
                <td>BER</td>
                <td>{property.berRating}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <table>
          <thead>
            <tr className="dossierRow">
              <th>property & valuation</th>
              <th>value</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={2} className="invisibleRow"></td>
            </tr>

            <tr className="dossierRow">
              <td>asking price</td>
              <td>{eur(property.askingPrice)}</td>
            </tr>
            <tr className="dossierRow">
              <td>model value</td>
              <td>{eur(valuation?.estimatedValue)}</td>
            </tr>
            <tr className="dossierRow">
              <td>confidence range</td>
              <td>{confidenceRange}</td>
            </tr>
            <tr className="dossierRow">
              <td>verified ltv</td>
              <td>{pct(report?.valuation?.verifiedLtv)}</td>
            </tr>
            <tr className="dossierRow">
              <td>overvalued?</td>
              <td>{yesNo(report?.valuation?.overvalued)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="white-card-shadow light:black-card-shadow p-3 my-4">
        <h2>DTI Breakdown</h2>
        {hasAffordability && repaymentShare !== null ? (
          <div className="progress-bar-div">
            <div className="flex justify-between font-mono text-sm">
              <span>stress test repayment: {eur(repayment)}</span>
              <span>net disposable surplus: {eur(surplus)}</span>
            </div>

            <progress id="dti" max="100" value={repaymentShare}>
              {repaymentShare}%
            </progress>
            <p className="description">
              {affordability.withinRegulatoryCap
                ? "Within the regulatory cap."
                : "Outside the regulatory cap."}
            </p>
          </div>
        ) : (
          <p className="description">{NOT_VALUED}</p>
        )}
      </div>

      <button
        className="progressButton"
        onClick={() => navigate(`/audit-console/${application.applicationId}`)}
      >
        See Audit/Deliberation
      </button>
    </div>
  );
}