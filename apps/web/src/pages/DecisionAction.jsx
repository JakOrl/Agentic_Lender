import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet } from "../api";

export default function DecisionAction() {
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
      <h1 className="data-h1">Decision Action: {applicationId}</h1>
      <p className="description">Borrower: {application.borrowerId}</p>

      <form className="white-card-shadow p-3 mb-4">
        <div className="radio-div mb-4">
            <input type="radio" id="approve" name="approval" value="approve" className="radio"/>
            <label for="approve" className="radio_text">Approve</label>
            <input type="radio" id="disapprove" name="approval" value="disapprove" className="radio"/>
            <label for="disapprove" className="radio_text">Deny</label>
        </div>

        <div>
              <button className="action-button-login" onClick={() => navigate(`/pipeline`)}>Submit Decision</button>
            </div>
      </form>



      <button className="progressButton"
              onClick={() => navigate(`/pipeline`)}>Go Back To Pipeline</button>
    </div>
  );
}
