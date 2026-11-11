import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet } from "../api";

export default function LoanDossier() {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [property, setProperty] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const app = await apiGet(`/applications/${applicationId}`);
        const prop = await apiGet(`/properties/${app.propertyId}`);
        setApplication(app);
        setProperty(prop);
      } catch (err) {
        if (err.status === 401 || err.message === "Not signed in") {
          navigate("/login");
        }
        else if (err.status === 403) {
          setError("You don't have access to this application.");
        }
        else if (err.status === 404) {
          setError("Application not found.")
        }
        else {
          setError(err.message)
        }
      }
    }
    load();
  }, [applicationId, navigate]);

  if (error) return <p role="alert">{error}</p>;
  if (!application || !property) return <p>Loading...</p>;

  return (
    <div className="data-page">
      <h1 className="data-h1">Loan Dossier: {application.applicationId}</h1>

      <p className="description">Borrower: {application.borrowerId}</p>

      <div className="grid grid-cols-2 gap-4 items-start">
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
              <td>€{application.requestedAmount}</td>
            </tr>
            <tr className="dossierRow">
              <td>term</td>
              <td>{application.termYears}</td>
            </tr>
            <tr className="dossierRow">
              <td>gross annual income</td>
              <td>€{application.grossAnnualIncome}</td>
            </tr>
            <tr className="dossierRow">
              <td>existing debt (month)</td>
              <td>€{application.existingDebt}</td>
            </tr>
            <tr className="dossierRow">
              <td>deposit</td>
              <td>€{application.deposit}</td>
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
              <td>€{property.askingPrice}</td>
            </tr>
            <tr className="dossierRow">
              <td>model value</td>
              <td>not ready yet</td>
            </tr>
            <tr className="dossierRow">
              <td>confidence range</td>
              <td>not ready yet</td>
            </tr>
            <tr className="dossierRow">
              <td>verified ltv</td>
              <td>not ready yet</td>
            </tr>
            <tr className="dossierRow">
              <td>overvalued?</td>
              <td>not ready yet</td>
            </tr>

          </tbody>
        </table>
      </div>

      <h2>DTI Breakdown - Not ready yet (fake bar)</h2>        
      <div className="progress-bar-div">
        <div className="flex justify-between font-mono text-sm">
          <span>stress test repayment share</span>
          <span>net disposable surplus</span>
        </div>

        <progress id="dti" max="100" value="70">70%</progress>
      </div>

      <button className="progressButton" 
              onClick={() => navigate(`/audit-console/${application.applicationId}`)}>
              See Audit/Deliberation
      </button>
    </div>
  );
}