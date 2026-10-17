import { useParams, useNavigate } from "react-router-dom";

export default function DecisionAction() {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  
  return (
    <div>
      <h1>Decision Action: {applicationId}</h1>

      <button className="progressButton"
              onClick={() => navigate(`/pipeline`)}>Go Back To Pipeline</button>
    </div>
  );
}
