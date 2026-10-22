import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet } from "../api";


export default function AuditConsole() {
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
      <h1>Audit Console: {application.applicationId}</h1>

      <p className="subheading">Borrower: {application.borrowerId}</p>

      <div className="flex mb-10 justify-center">
        <table className="border-collapse mr-3">
          <thead>
            <tr>
              <th className="bordersH">underwriting strategist</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">recommendation: not ready yet</td>
          </tr>
          <tr>
            <td className="borders">notes: not ready yet</td>
          </tr>

          </tbody>
        </table>

      </div>

      <div className="flex mb-10 justify-center">
        <table className="border-collapse mr-3">
          <thead>
            <tr>
              <th className="bordersH">valuation agent</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">asking: €{property.askingPrice}</td>
          </tr>
          <tr>
            <td className="borders">model: not ready yet</td>
          </tr>
          <tr>
            <td className="borders">overvalued: not ready yet</td>
          </tr>
          <tr>
            <td className="borders">ltv: not ready yet</td>
          </tr>

          </tbody>
        </table>

        <table className="border-collapse ml-3 mr-3">
          <thead>
            <tr>
              <th className="bordersH">affordability agent</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">surplus: not ready yet</td>
          </tr>
          <tr>
            <td className="borders">stressed repayment: not ready yet</td>
          </tr>
          <tr>
            <td className="borders">within cap: not ready yet</td>
          </tr>

          </tbody>
        </table>
      </div>

      <div className="flex mb-10 justify-center">
        <table className="border-collapse mr-3">
          <thead>
            <tr>
              <th className="bordersH">market and macro researcher</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">base rate: not ready yet</td>
          </tr>
          <tr>
            <td className="borders">benchmark trend: not ready yet</td>
          </tr>

          </tbody>
        </table>

      </div>

      <div className="flex mb-10 justify-center">
        <table className="border-collapse mr-3">
          <thead>
            <tr>
              <th className="bordersH">committee decision</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">not ready yet</td>
          </tr>
          <tr>
            <td className="borders">not ready yet</td>
          </tr>

          </tbody>
        </table>

      </div>

      <button className="progressButton"
              onClick={() => navigate(`/decision-action/${applicationId}`)}>See Final Approval</button>
    </div>
  );
}