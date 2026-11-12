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
    <div className="data-page">
      <h1 className="data-h1">Audit Console: {application.applicationId}</h1>

      <p className="description">Borrower: {application.borrowerId}</p>

      <div className="flex mb-13 justify-center">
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
            <td>recommendation: not ready yet</td>
          </tr>
          <tr>
            <td>notes: not ready yet</td>
          </tr>

          </tbody>
        </table>

      </div>

      <div className="grid grid-cols-2 gap-4 items-start mb-13">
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
            <td>asking: €{property.askingPrice}</td>
          </tr>
          <tr>
            <td>model: not ready yet</td>
          </tr>
          <tr>
            <td>overvalued: not ready yet</td>
          </tr>
          <tr>
            <td>ltv: not ready yet</td>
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
            <td>surplus: not ready yet</td>
          </tr>
          <tr>
            <td>stressed repayment: not ready yet</td>
          </tr>
          <tr>
            <td>within cap: not ready yet</td>
          </tr>

          </tbody>
        </table>
      </div>

      <div className="flex mb-13 justify-center">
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
            <td>base rate: not ready yet</td>
          </tr>
          <tr>
            <td>benchmark trend: not ready yet</td>
          </tr>

          </tbody>
        </table>
      </div>

      <div className="flex mb-10 justify-center">
        <table className="border-collapse">
          <thead>
            <tr>
              <th>committee decision</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="invisibleRow"></td>
            </tr>

          <tr>
            <td>not ready yet</td>
          </tr>
          <tr>
            <td>not ready yet</td>
          </tr>

          </tbody>
        </table>

      </div>

      <button className="progressButton"
              onClick={() => navigate(`/decision-action/${applicationId}`)}>See Final Approval</button>
    </div>
  );
}