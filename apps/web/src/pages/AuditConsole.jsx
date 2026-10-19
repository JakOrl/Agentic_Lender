import { useParams, useNavigate } from "react-router-dom";


export default function AuditConsole() {
  const { applicationId } = useParams();
  const navigate = useNavigate();

  return (
    <div>
      <h1>Audit Console: {applicationId}</h1>

      <button className="progressButton"
              onClick={() => navigate(`/decision-action/${applicationId}`)}>See Final Approval</button>
    </div>
  );
}