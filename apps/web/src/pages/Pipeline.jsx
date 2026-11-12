import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet } from "../api";

export default function Pipeline() {
  const navigate = useNavigate();
  const [applications, setApplications] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const data = await apiGet("/applications");
        setApplications(data.applications);
      } catch (err) {
        if (err.status === 401 || err.message === "Not signed in") {
          navigate("/login");
        } else {
          setError(err.message);
        }
      }
    }
    load();
  }, [navigate]);

  if (error) return <p role="alert">{error}</p>;
  if (!applications) return <p>Loading...</p>;

  return (
    <div className="data-page">
      <h1 className="data-h1">Origination Pipeline</h1>

      <p className="description">Click on a loan application below</p>

      {applications.length === 0 && <p>No applications yet.</p>}

      <table>
        <thead>
          <tr className="pipelineRow">
            <th>application id</th>
            <th>requested amount</th>
            <th>ltv</th>
            <th>risk tier</th>
            <th>status</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colSpan={1} className="invisibleRow"></td>
          </tr>

          {applications.map((app) => (
            <tr
              key={app.applicationId}
              onClick={() => navigate(`/loan-dossier/${app.applicationId}`)}
              className="pipelineRow"
            >
              <td>{app.applicationId}</td>
              <td>€{app.requestedAmount}</td>
              <td>not ready yet</td>
              <td>not ready yet</td>
              <td>{app.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}