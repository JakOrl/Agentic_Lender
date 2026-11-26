import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet, getOrNull } from "../services/api";
import { auth } from "../services/firebase"; 
import { pct, eur, date } from "../utils/format";
import { signOut } from "firebase/auth";

export default function Pipeline() {
  const navigate = useNavigate();
  const [applications, setApplications] = useState(null);
  const [reports, setReports] = useState({});
  const [error, setError] = useState("");
  const arrow = ">>"

  useEffect(() => {
    async function load() {
      try {
        const data = await apiGet("/applications");

        const entries = await Promise.all(
          data.applications
            .filter((app) => app.status !== "Applied")
            .map(async (app) => {
              try {
                const rep = await getOrNull(`/applications/${app.applicationId}/agent-report`);
                return [app.applicationId, rep];
              } catch (err) {
                if (err.status === 401 || err.message === "Not signed in") throw err;
                return [app.applicationId, null];
              }
            })
        );

        setReports(Object.fromEntries(entries));
        setApplications(data.applications);
      } catch (err) {
        if (err.status === 401 || err.message === "Not signed in") {
          if (err.status === 401) {
            await signOut(auth);
          }
          navigate("/login");
        } else {
          setError(err.message);
        }
      }
    }
    load();
  }, [navigate]);

  if (error) return <div className="data-page"><p role="alert">{error}</p></div>;
  if (!applications) return <div className="data-page"><p>Loading...</p></div>;

  return (
    <div className="data-page">
      <h1 className="data-h1">Origination Pipeline</h1>

      <p className="description pb-4">Click an application below</p>

      {applications.length === 0 && <p>No applications yet.</p>}

      <div className="white-card-shadow light:black-card-shadow p-3 mb-4">
        <table>
          <thead>
            <tr className="pipeline-head-row">
              <th></th>
              <th>application id</th>
              <th>requested amount</th>
              <th>status</th>
              <th>ltv</th>
              <th>created at</th>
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
                <td>{arrow}</td>
                <td>{app.applicationId}</td>
                <td>{eur(app.requestedAmount)}</td>
                <td>{app.status}</td>
                <td>{pct(reports[app.applicationId]?.valuation?.verifiedLtv)}</td>
                <td>{date(app.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
    </div>
  );
}