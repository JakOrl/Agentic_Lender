import { useParams, useNavigate } from "react-router-dom";

export default function LoanDossier() {
  const { applicationId } = useParams();
  const navigate = useNavigate();

  return (
    <div>
      <h1>Loan Dossier: {applicationId}</h1>

      <button className="progressButton" 
              onClick={() => navigate(`/audit-console/${applicationId}`)}>See Audit/Deliberation</button>
    </div>
  );
}