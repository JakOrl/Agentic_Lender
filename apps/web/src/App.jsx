import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Pipeline from "./pages/Pipeline";
import LoanDossier from "./pages/LoanDossier";
import AuditConsole from "./pages/AuditConsole";
import DecisionAction from "./pages/DecisionAction";
import LandingPage from "./pages/LandingPage";
import MessageBorrower from "./pages/MessageBorrower";
import ExportSummary from "./pages/ExportSummary";

import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";
import ScrollToTop from "./functions/ScrollToTop";
import Sidebar from "./components/sidebar";
import RequireUnderwriter from "./functions/requireUnderwriter";
import RequireBroker from "./functions/requireBroker";
import LightDarkToggle from "./components/lightDarkToggle";


function RequireAuth({ children }) {
  const [user, setUser] = useState(undefined);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  if (user === undefined) return null;
  return user ? children : <Navigate to="/login" replace />;
}


function App() {
  return (
    <BrowserRouter>
      <Sidebar />
      <LightDarkToggle />
      <main>
        <ScrollToTop />
        <Routes>
          <Route path="/landing-page" element={<LandingPage />}></Route>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<RequireUnderwriter><Signup /></RequireUnderwriter>} />
          <Route path="/pipeline" element={<RequireAuth><Pipeline /></RequireAuth>} />
          <Route path="/loan-dossier/:applicationId" element={<RequireAuth><LoanDossier /></RequireAuth>} />
          <Route path="/audit-console/:applicationId" element={<RequireAuth><AuditConsole /></RequireAuth>} />
          <Route path="/decision-action/:applicationId" element={<RequireUnderwriter><DecisionAction /></RequireUnderwriter>} />
          <Route path="/message-borrower/:applicationId" element={<RequireBroker><MessageBorrower/></RequireBroker>} />
          <Route path="/export-summary/:applicationId" element={<RequireAuth><ExportSummary /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/landing-page" replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;