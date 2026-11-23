import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet, apiPost, getOrNull } from "../api";
import { NOT_VALUED, eur, pct, yesNo, label } from "../format";
import { handleLoadError } from "../functions/handleLoadError";
import CountyMap from "../components/countyMap";
import { auth } from "../firebase";
import { onAuthStateChanged } from "firebase/auth";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const REASONS = {
  applied: "Green Mortgage discount applied.",
  ber_not_eligible: "No discount: the property's BER rating is below the B3 cut-off.",
  no_certificate: "No discount: no BER certificate reference is on file.",
  not_confirmed: "No discount: the underwriter did not confirm the BER certificate.",
};

const aprFmt = (v) => (Number.isFinite(v) ? `${v.toFixed(2)}%` : NOT_VALUED);

export default function LoanDossier() {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [property, setProperty] = useState(null);
  const [valuation, setValuation] = useState(null);
  const [report, setReport] = useState(null);
  const [loanNote, setLoanNote] = useState(null);
  const [error, setError] = useState("");

  const [minting, setMinting] = useState(false);
  const [mintResult, setMintResult] = useState(null);
  const [mintError, setMintError] = useState("");
  const [role, setRole] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const app = await apiGet(`/applications/${applicationId}`);
        const prop = await apiGet(`/properties/${app.propertyId}`);
        const [val, rep, note] = await Promise.all([
          getOrNull(`/applications/${applicationId}/valuation`),
          getOrNull(`/applications/${applicationId}/agent-report`),
          getOrNull(`/applications/${applicationId}/loan-note`),
        ]);

        setApplication(app);
        setProperty(prop);
        setValuation(val);
        setReport(rep);
        setLoanNote(note);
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

  async function handleMint() {
    setMintError("");
    setMinting(true);
    try {
      const result = await apiPost(`/applications/${applicationId}/mint`, {});
      setMintResult(result);
      setApplication((a) => ({ ...a, status: result.status ?? "Funded" }));
      setLoanNote(await getOrNull(`/applications/${applicationId}/loan-note`));
    } catch (err) {
      if (err.status === 401 || err.message === "Not signed in") {
        navigate("/login");
      } else {
        setMintError(err.message);
      }
    } finally {
      setMinting(false);
    }
  }

  if (error) return <div className="data-page"><p role="alert">{error}</p></div>;
  if (!application || !property) return <div className="data-page"><p>Loading...</p></div>;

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

  const aprSource = loanNote ?? application;
  const finalApr = aprSource.apr ?? aprSource.finalApr;
  const hasApr = Number.isFinite(finalApr);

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

      <div className="grid grid-cols-2 gap-4 items-start mb-10">
        <div className="grid gap-8">

          <div className="white-card-shadow light:black-card-shadow p-3">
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
                  <td>Requested Amount</td>
                  <td>{eur(application.requestedAmount)}</td>
                </tr>
                <tr className="dossierRow">
                  <td>Term</td>
                  <td>{application.termYears}</td>
                </tr>
                <tr className="dossierRow">
                  <td>Gross Annual Income</td>
                  <td>{eur(application.grossAnnualIncome)}</td>
                </tr>
                <tr className="dossierRow">
                  <td>Existing Debt (per month)</td>
                  <td>{eur(application.existingDebt)}</td>
                </tr>
                <tr className="dossierRow">
                  <td>Deposit</td>
                  <td>{eur(application.deposit)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          
          <div className="white-card-shadow light:black-card-shadow p-3">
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
                  <td>County</td>
                  <td>{property.county}</td>
                </tr>
                <tr className="dossierRow">
                  <td>Type</td>
                  <td className="capitalize">{property.propertyType}</td>
                </tr>
                <tr className="dossierRow">
                  <td>Bedrooms</td>
                  <td>{property.bedrooms} Beds</td>
                </tr>
                <tr className="dossierRow">
                  <td>Size </td>
                  <td>{property.sizeSqm} m²</td>
                </tr>
                <tr className="dossierRow">
                  <td>BER</td>
                  <td>{property.berRating}</td>
                </tr>
              </tbody>
            </table>
          </div>
          
        </div>

        <div className="white-card-shadow light:black-card-shadow p-3">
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
                <td>Asking Price</td>
                <td>{eur(property.askingPrice)}</td>
              </tr>
              <tr className="dossierRow">
                <td>Model Value</td>
                <td>{eur(valuation?.estimatedValue)}</td>
              </tr>
              <tr className="dossierRow">
                <td>Confidence Range</td>
                <td>{confidenceRange}</td>
              </tr>
              <tr className="dossierRow">
                <td>Verified LTV</td>
                <td>{pct(report?.valuation?.verifiedLtv)}</td>
              </tr>
              <tr className="dossierRow">
                <td>Overvalued?</td>
                <td>{yesNo(report?.valuation?.overvalued)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <h2>See {property.county}</h2>
      <div className="p-3 white-card-shadow light:black-card-shadow mb-10">
        <CountyMap county={property.county}/>
      </div>

      <div className="white-card-shadow light:black-card-shadow p-3 my-4">
        <h2>APR Breakdown</h2>
        {hasApr ? (
          <>
            <table>
              <tbody>
                <tr className="dossierRow">
                  <td>Base APR</td>
                  <td>{aprFmt(aprSource.baseApr)}</td>
                </tr>
                <tr className="dossierRow">
                  <td>Green Discount</td>
                  <td>{((aprSource.discountBasisPoints ?? 0) / 100).toFixed(2)}%</td>
                </tr>
                <tr className="dossierRow">
                  <td>Final APR</td>
                  <td>{aprFmt(finalApr)}</td>
                </tr>
              </tbody>
            </table>
            {aprSource.greenDiscountReason && (
              <p className="description">
                {REASONS[aprSource.greenDiscountReason] ?? label(aprSource.greenDiscountReason)}
              </p>
            )}
          </>
        ) : (
          <p className="description">
            APR is set when an underwriter approves the application.
          </p>
        )}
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


      {role === "underwriter" && application.status === "Underwriter_Approved" && (
        <div className="my-4">
          <button className="progressButton" onClick={handleMint} disabled={minting}>
            {minting ? "Minting..." : "Mint loan note"}
          </button>
        </div>
      )}

      {role === "underwriter" && mintError && <p role="alert">{mintError}</p>}

      {role === "underwriter" && mintResult && (
        <div className="white-card-shadow light:black-card-shadow p-3 my-4">
          <h2>Loan note minted</h2>
          <p className="description">Status: {mintResult.status}</p>
          <p className="description">Token id: {mintResult.tokenId}</p>
          <p className="description">Transaction id: {mintResult.blockchainTxId}</p>
        </div>
      )}

      <button
        className="progressButton"
        onClick={() => navigate(`/audit-console/${application.applicationId}`)}
      >
        See Audit/Deliberation
      </button>
    </div>
  );
}