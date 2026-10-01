import { BrowserRouter, Routes, Route, NavLink } from "react-router-dom";
import Login from "./pages/Login";
import Pipeline from "./pages/Pipeline";
import LoanDossier from "./pages/LoanDossier";
import AuditConsole from "./pages/AuditConsole";
import DecisionAction from "./pages/DecisionAction";

function App() {
  return (
    <BrowserRouter>
      <nav style={{ display: "flex", gap: "1rem", padding: "1rem"}}>
        <NavLink to="/login">Login</NavLink>
        <NavLink to="/pipeline">Pipeline</NavLink>
        <NavLink to="/loan-dossier">Loan Dossier</NavLink>
        <NavLink to="/audit-console">Audit Console</NavLink>
        <NavLink to="/decision-action">Decision Action</NavLink>
      </nav>

      <main>
        <Routes style={{ padding: "1rem" }}>
          <Route path="/" element={<Pipeline />} />
          <Route path="/login" element={<Login />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="/loan-dossier" element={<LoanDossier />} />
          <Route path="/audit-console" element={<AuditConsole />} />
          <Route path="/decision-action" element={<DecisionAction />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;