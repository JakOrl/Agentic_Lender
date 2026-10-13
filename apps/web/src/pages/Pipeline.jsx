export default function Pipeline() {
  return (
    <div>
      <h1>Origination Pipeline</h1>

      <table>
        <thead>
          <tr>
            <th className="bordersH active:bg-[#454C51]">application id</th>
            <th className="bordersH">requested amound (€)</th>
            <th className="bordersH">ltv (%)</th>
            <th className="bordersH">risk tier</th>
            <th className="bordersH">status</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colSpan={5} className="h-5"></td>
          </tr>
          <tr>
            <td className="borders">app_456</td>
            <td className="borders">280000</td>
            <td className="borders">82</td>
            <td className="borders">medium</td>
            <td className="borders">AI_Deliberated</td>
          </tr>
          <tr>
            <td className="borders">app_456</td>
            <td className="borders">280000</td>
            <td className="borders">82</td>
            <td className="borders">medium</td>
            <td className="borders">AI_Deliberated</td>
          </tr>
          <tr>
            <td className="borders">app_456</td>
            <td className="borders">280000</td>
            <td className="borders">82</td>
            <td className="borders">medium</td>
            <td className="borders">AI_Deliberated</td>
          </tr>
          <tr>
            <td className="borders">app_456</td>
            <td className="borders">280000</td>
            <td className="borders">82</td>
            <td className="borders">medium</td>
            <td className="borders">AI_Deliberated</td>
          </tr>
          <tr>
            <td className="borders">app_456</td>
            <td className="borders">280000</td>
            <td className="borders">82</td>
            <td className="borders">medium</td>
            <td className="borders">AI_Deliberated</td>
          </tr>
        </tbody>
    
      </table>
    </div>
  );
}