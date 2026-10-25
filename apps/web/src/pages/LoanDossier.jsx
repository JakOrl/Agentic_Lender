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
    <div>
      <h1>Loan Dossier: {application.applicationId}</h1>

      <p className="subheading">Borrower: {application.borrowerId}</p>
      <div className="flex mb-10 justify-center">
        <table className="border-collapse mr-3">
          <thead>
            <tr>
              <th className="bordersH">borrower & loan</th>
              <th className="bordersH">value</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={2} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">requested amount</td>
            <td className="borders">€{application.requestedAmount}</td>
          </tr>
          <tr>
            <td className="borders">term</td>
            <td className="borders">{application.termYears}</td>
          </tr>
          <tr>
            <td className="borders">gross annual income</td>
            <td className="borders">€{application.grossAnnualIncome}</td>
          </tr>
          <tr>
            <td className="borders">existing debt (months)</td>
            <td className="borders">€{application.existingDebt}</td>
          </tr>
          <tr>
            <td className="borders">deposit</td>
            <td className="borders">€{application.deposit}</td>
          </tr>

          </tbody>
        </table>

        <table className="border-collapse ml-3">
          <thead>
            <tr>
              <th className="bordersH">property & valuation</th>
              <th className="bordersH">value</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={2} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">asking price</td>
            <td className="borders">€{property.askingPrice}</td>
          </tr>
          <tr>
            <td className="borders">model value</td>
            <td className="borders">not ready yet</td>
          </tr>
          <tr>
            <td className="borders">confidence range</td>
            <td className="borders">not ready yet</td>
          </tr>
          <tr>
            <td className="borders">verified ltv</td>
            <td className="borders">not ready yet</td>
          </tr>
          <tr>
            <td className="borders">overvalued?</td>
            <td className="borders">not ready yet</td>
          </tr>

          </tbody>
        </table>
      </div>

      <div className="flex mb-10 justify-center">
        <table className="border-collapse ml-3">
          <thead>
            <tr>
              <th className="bordersH">other</th>
              <th className="bordersH">value</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={2} className="h-5"></td>
            </tr>

          <tr>
              <td className="borders">county</td>
              <td className="borders">{property.county}</td>
            </tr>
            <tr>
              <td className="borders">type</td>
              <td className="borders">{property.propertyType}</td>
            </tr>
            <tr>
              <td className="borders">bedrooms</td>
              <td className="borders">{property.bedrooms} beds</td>
            </tr>
            <tr>
              <td className="borders">size </td>
              <td className="borders">{property.sizeSqm} m²</td>
            </tr>
            <tr>
              <td className="borders">BER</td>
              <td className="borders">{property.berRating}</td>
            </tr>

          </tbody>
        </table>
      </div>

      <h2>DTI Breakdown</h2>
      <p className="subheading">Not ready yet (fake bar)</p>
        
      <div className="justify-center mb-5">
        <progress id="dti" max="100" value="70" className="w-full">70%</progress>
        
        <div className="flex justify-between font-mono text-sm">
          <span>stress test repayment share</span>
          <span>net disposable surplus</span>
        </div>
        
      </div>

      <button className="progressButton" 
              onClick={() => navigate(`/audit-console/${application.applicationId}`)}>
                See Audit/Deliberation
      </button>
    </div>
  );
}