import { useParams, useNavigate } from "react-router-dom";

const borrowerLoan = 
  {requestedAmount: 280000, termYears: 30, grossAnnualIncome: 65000, existingDebt: 400, deposit: 35000}

const propertyValuation =
  {askingPrice: 300000, modelValue: 295000, confidenceRange: [280000, 310000], verifiedLtv: 0.82, overvalued: false}


export default function LoanDossier() {
  const { applicationId } = useParams();
  const navigate = useNavigate();

  return (
    <div>
      <h1>Loan Dossier: {applicationId}</h1>

      <p className="subheading">Borrower: user_789</p>
      <div className="flex mb-10 justify-center">
        <table className="border-collapse mr-3">
          <thead>
            <tr>
              <th className="bordersH">borrower & loan</th>
              <th className="bordersH">value</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={2} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">requested amount</td>
            <td className="borders">€{borrowerLoan.requestedAmount}</td>
          </tr>
          <tr>
            <td className="borders">term</td>
            <td className="borders">{borrowerLoan.termYears}</td>
          </tr>
          <tr>
            <td className="borders">gross annual income</td>
            <td className="borders">€{borrowerLoan.grossAnnualIncome}</td>
          </tr>
          <tr>
            <td className="borders">existing debt (months)</td>
            <td className="borders">{borrowerLoan.existingDebt}</td>
          </tr>
          <tr>
            <td className="borders">deposit</td>
            <td className="borders">€{borrowerLoan.deposit}</td>
          </tr>

          </tbody>
        </table>

        <table className="border-collapse ml-3">
          <thead>
            <tr>
              <th className="bordersH">property & valuation</th>
              <th className="bordersH">value</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td colSpan={2} className="h-5"></td>
            </tr>

          <tr>
            <td className="borders">asking price</td>
            <td className="borders">€{propertyValuation.askingPrice}</td>
          </tr>
          <tr>
            <td className="borders">model value</td>
            <td className="borders">€{propertyValuation.modelValue}</td>
          </tr>
          <tr>
            <td className="borders">confidence range</td>
            <td className="borders">€{propertyValuation.confidenceRange[0]}-€{propertyValuation.confidenceRange[1]}</td>
          </tr>
          <tr>
            <td className="borders">verified ltv</td>
            <td className="borders">{propertyValuation.verifiedLtv * 100}%</td>
          </tr>
          <tr>
            <td className="borders">overvalued?</td>
            <td className="borders">{propertyValuation.overvalued.toString()}</td>
          </tr>

          </tbody>
        </table>
      </div>

      <h2>DTI Breakdown</h2>
        
      <div className="justify-center mb-5">
        <progress id="dti" max="100" value="70" className="w-full">70%</progress>
        
        <div className="flex justify-between font-mono text-sm">
          <span>stress test repayment share</span>
          <span>net disposable surplus</span>
        </div>
        
      </div>

      
      

      <button className="progressButton" 
              onClick={() => navigate(`/audit-console/${applicationId}`)}>See Audit/Deliberation</button>
    </div>
  );
}