import { useNavigate } from "react-router-dom";

const applications = [
  { applicationId: "app_123", requestedAmount: 280000, ltv: 82, riskTier: "medium", status: "AI_Deliberated" },
  { applicationId: "app_234", requestedAmount: 280000, ltv: 82, riskTier: "medium", status: "AI_Deliberated" },
  { applicationId: "app_345", requestedAmount: 280000, ltv: 82, riskTier: "medium", status: "AI_Deliberated" },
  { applicationId: "app_456", requestedAmount: 280000, ltv: 82, riskTier: "medium", status: "AI_Deliberated" },
  { applicationId: "app_567", requestedAmount: 280000, ltv: 82, riskTier: "medium", status: "AI_Deliberated" },
];

export default function Pipeline() {
  const navigate = useNavigate();

  return (
    <div>
      <h1>Origination Pipeline</h1>

      <p className="subheading">click on a loan application below</p>
      <table className="border-collapse">
        <thead>
          <tr>
            <th className="bordersH">application id</th>
            <th className="bordersH">requested amount (€)</th>
            <th className="bordersH">ltv (%)</th>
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
                <td className="borders">{app.requestedAmount}</td>
                <td className="borders">{app.ltv}</td>
                <td className="borders">{app.riskTier}</td>
                <td className="borders">{app.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}