import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet, getOrNull } from "../services/api";
import { auth } from "../services/firebase"; 
import { pct, eur, date, arrow } from "../utils/format";
import { signOut } from "firebase/auth";
import useRole from "../utils/useRole";

const POLL_MS = 10000;

export default function Pipeline() {
  const navigate = useNavigate();
  const [applications, setApplications] = useState(null);
  const [reports, setReports] = useState({});
  const [error, setError] = useState("");
  const { role } = useRole();

  const cols = role === "broker"
  ? "grid-cols-[minmax(0,0.2fr)_repeat(6,minmax(0,1fr))]"
  : "grid-cols-[minmax(0,0.2fr)_repeat(5,minmax(0,1fr))]";

  useEffect(() => {
    if (role !== "broker") return;

    const timer = setInterval(async () => {
      try {
        const data = await apiGet("/applications");
        setApplications(data.applications);
      } catch (err) {
        console.error("Pipeline refresh failed", err);
      }
    }, POLL_MS);

    return () => clearInterval(timer);
  }, [role]);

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

  const sorted = [...applications].sort(
    (a, b) => (b.lastMessageRole === "borrower") - (a.lastMessageRole === "borrower")
  );

  return (
    <div className="data-page">
      <h1 className="data-h1">Origination Pipeline</h1>

      <p className="description pb-4">Click an application below</p>

      {applications.length === 0 && <p>No applications yet.</p>}

      <div className="white-card-shadow light:black-card-shadow p-3 mb-4">
        <table>
          <thead>
            <tr className={`pipeline-head-row ${cols}`}>
              <th></th>
              <th>application id</th>
              <th>requested amount</th>
              <th>status</th>
              <th>ltv</th>
              <th>created at</th>
              {role === "broker" && (
                <th>messages</th>
              )}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={1} className="invisibleRow no-highlight"></td>
            </tr>

            {sorted.map((app) => (
              <tr
                key={app.applicationId}
                onClick={() => navigate(`/loan-dossier/${app.applicationId}`)}
                className={`pipelineRow ${cols}`}
              >
                <td className="no-highlight">{arrow}</td>
                <td className="no-highlight">{app.applicationId}</td>
                <td className="no-highlight">{eur(app.requestedAmount)}</td>
                <td className="no-highlight">{app.status}</td>
                <td className="no-highlight">{pct(reports[app.applicationId]?.valuation?.verifiedLtv)}</td>
                <td className="no-highlight">{date(app.createdAt)}</td>
                {role === "broker" && (
                  <td>
                    {app.lastMessageRole === "borrower" ? (
                      <span className="application-signal" title="The borrower is waiting for a reply">
                        New message 
                      </span>
                    ) : app.lastMessageRole === "broker" ? (
                      "Replied"
                    ) : (
                      ""
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="p-3 white-card-shadow light:black-card-shadow w-fit">
          <button
            className="action-button-login"
            onClick={() => navigate(`/stress-test`)}
          >
            Stress test portfolio
          </button>
        </div>
    </div>
  );
}