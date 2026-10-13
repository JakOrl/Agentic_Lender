import { BrowserRouter, Routes, Route, NavLink } from "react-router-dom";
import Login from "./pages/Login";
import Pipeline from "./pages/Pipeline";
import LoanDossier from "./pages/LoanDossier";
import AuditConsole from "./pages/AuditConsole";
import DecisionAction from "./pages/DecisionAction";

function App() {
  return (
    <BrowserRouter>
      <nav className="h-full w-1/6 fixed left-0 bg-[#657E8D]">
        <ul>
          <li className="flex justify-center py-7"><img src="/default-avatar-profile-icon.png" 
                                                        alt="default avatar" 
                                                        className="size-25 rounded-full object-cover"/></li>
          <li><NavLink to="/pipeline" className="navbarLink" >Pipeline</NavLink></li>
          <li className="flex justify-center py-1"><img src="/link-arrow.png" 
                                                        alt="grey arrow"
                                                        className="rotate-90 w-5"/></li>
          <li><NavLink to="/loan-dossier" className="navbarLink">Loan Dossier</NavLink></li>
          <li className="flex justify-center py-1"><img src="/link-arrow.png" 
                                                        alt="grey arrow"
                                                        className="rotate-90 w-5"/></li>
          <li><NavLink to="/audit-console" className="navbarLink">Audit Console</NavLink></li>
          <li className="flex justify-center py-1"><img src="/link-arrow.png" 
                                                        alt="grey arrow"
                                                        className="rotate-90 w-5"/></li>
          <li><NavLink to="/decision-action" className="navbarLink">Decision Action</NavLink></li>
        </ul>
      </nav>

      <main className="mr-auto ml-auto">
        <Routes style={{ padding: "1rem" }}>
          <Route path="/" element={<Pipeline />} />
          <Route path="/login" element={<Login />} />
          <Route path="/pipeline" element={<Pipeline />} />

          <Route path="/loan-dossier" element={<LoanDossier />} />
          <Route path="/loan-dossier/:applicationId" element={<LoanDossier />} />

          <Route path="/audit-console" element={<AuditConsole />} />
          <Route path="/audit-console/:applicationId" element={<AuditConsole />} />

          <Route path="/decision-action" element={<DecisionAction />} />
          <Route path="/decision-action/:applicationId" element={<DecisionAction />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;