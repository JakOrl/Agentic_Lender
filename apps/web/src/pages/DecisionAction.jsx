import { useParams, useNavigate } from "react-router-dom";

export default function DecisionAction() {
  const { applicationId } = useParams();
  
  if (!applicationId) return <p className="flex h-full min-h-[70vh] items-center">Enter the Decision page from a selected Audit page</p>

  return (
    <div>
      <h1>Decision Action: {applicationId}</h1>
    </div>
  );
}
