import { useParams, useNavigate } from "react-router-dom";

const underwritingStrategist = 
  {recommendation: "Conditionally_Approve", notes: "Deposit slightly below preferred LTV band"}

const valuationAgentData = 
  {askingPrice: 300000, modelValue: 295000, overvalued: false, verifiedLtv: 0.8}

const affordabilityAgentData = 
  {netDisposableSurplus: 1200, stressTestedRepayment: 1450, withinRegulatoryCap: true}

const marketMacroResearchertData = 
  {centralBankBaseRate: 3.25, mortgageBenchmarkTrend: "stable"}


export default function AuditConsole() {
  const { applicationId } = useParams();
  const navigate = useNavigate();

  return (
    <div>
      <h1>Audit Console: {applicationId}</h1>

      <p className="subheading">Borrower: user_789</p>

      <div className="flex mb-10 justify-center">
        <table className="border-collapse mr-3">
          <thead>
            <tr>
              <th className="bordersH">underwriting strategist</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">recommendation: {underwritingStrategist.recommendation}</td>
          </tr>
          <tr>
            <td className="borders">notes: {underwritingStrategist.notes}</td>
          </tr>

          </tbody>
        </table>

      </div>

      <div className="flex mb-10 justify-center">
        <table className="border-collapse mr-3">
          <thead>
            <tr>
              <th className="bordersH">valuation agent</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">asking: €{valuationAgentData.askingPrice}</td>
          </tr>
          <tr>
            <td className="borders">model: €{valuationAgentData.modelValue}</td>
          </tr>
          <tr>
            <td className="borders">overvalued: {valuationAgentData.overvalued.toString()}</td>
          </tr>
          <tr>
            <td className="borders">ltv: {valuationAgentData.verifiedLtv * 100}%</td>
          </tr>

          </tbody>
        </table>

        <table className="border-collapse ml-3 mr-3">
          <thead>
            <tr>
              <th className="bordersH">affordability agent</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">surplus: €{affordabilityAgentData.netDisposableSurplus}</td>
          </tr>
          <tr>
            <td className="borders">stressed repayment: €{affordabilityAgentData.stressTestedRepayment}</td>
          </tr>
          <tr>
            <td className="borders">within cap: {affordabilityAgentData.withinRegulatoryCap.toString()}</td>
          </tr>

          </tbody>
        </table>
      </div>

      <div className="flex mb-10 justify-center">
        <table className="border-collapse mr-3">
          <thead>
            <tr>
              <th className="bordersH">market and macro researcher</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">base rate: {marketMacroResearchertData.centralBankBaseRate}</td>
          </tr>
          <tr>
            <td className="borders">benchmark trend: {marketMacroResearchertData.mortgageBenchmarkTrend}</td>
          </tr>

          </tbody>
        </table>

      </div>

      <div className="flex mb-10 justify-center">
        <table className="border-collapse mr-3">
          <thead>
            <tr>
              <th className="bordersH">committee decision</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={1} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">conditionally approve - deposit slightly below preferred ltv band</td>
          </tr>
          <tr>
            <td className="borders">condition: increase deposit by €5000</td>
          </tr>

          </tbody>
        </table>

      </div>

      <button className="progressButton"
              onClick={() => navigate(`/decision-action/${applicationId}`)}>See Final Approval</button>
    </div>
  );
}