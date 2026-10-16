import { useParams, useNavigate } from "react-router-dom";


export default function AuditConsole() {
  const { applicationId } = useParams();
  const navigate = useNavigate();

  if (!applicationId) return <p className="flex h-full min-h-[70vh] items-center">Enter the Audit page from a selected Dossier</p>

  return (
    <div>
      <h1>Audit Console: {applicationId}</h1>

      <button className="progressButton"
              onClick={() => navigate(`/decision-action/${applicationId}`)}>See Final Approval</button>
    </div>
  );
}