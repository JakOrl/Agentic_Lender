import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet } from "../api"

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

  return (
    <div>
      <h1>Origination Pipeline</h1>

      <p className="subheading">click on a loan application below</p>

      if (error) return <p role="alert">{error}</p>;
      if (!application || !property) return <p>Loading...</p>;
      {applications && applications.length === 0 && <p>No applications yet.</p>}

      <table className="border-collapse">
        <thead>
          <tr>
            <th className="bordersH">application id</th>
            <th className="bordersH">requested amount</th>
            <th className="bordersH">ltv</th>
            <th className="bordersH">risk tier</th>
            <th className="bordersH">status</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colSpan={5} className="h-5"></td>
          </tr>

          {applications.map((app) => (
            <tr 
              key={app.applicationId}
              onClick={() => navigate(`/loan-dossier/${app.applicationId}`)}
              className="cursor-pointer">

                <td className="borders">{app.applicationId}</td>
                <td className="borders">€{app.requestedAmount}</td>
                <td className="borders">not ready yet</td>
                <td className="borders">not ready yet</td>
                <td className="borders">{app.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}