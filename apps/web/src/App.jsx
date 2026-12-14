//==================================================================
// App (COR-web root)
// The root of the React app. Sets up the router, the sidebar and the
// light/dark toggle, and declares every page route. Routes are wrapped in
// guards so that only signed-in users, underwriters or brokers can reach
// the pages meant for them. Unknown paths go to the landing page.
//==================================================================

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
import StressTest from "./pages/StressTest";

import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./services/firebase";
import ScrollToTop from "./utils/ScrollToTop";
import Sidebar from "./components/sidebar";
import RequireUnderwriter from "./utils/requireUnderwriter";
import RequireBroker from "./utils/requireBroker";
import LightDarkToggle from "./components/lightDarkToggle";


//==================================================================
// Route guard: waits for Firebase to report the sign-in state, then shows
// its children if a user is signed in, or redirects to /login if not.
//==================================================================
function RequireAuth({ children }) {
  const [user, setUser] = useState(undefined);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  if (user === undefined) return null;
  return user ? children : <Navigate to="/login" replace />;
}


//==================================================================
// The app itself: sidebar, theme toggle and the route table that maps
// each URL to its page and the guard that protects it.
//==================================================================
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
          <Route path="/stress-test" element={<StressTest />} />
          <Route path="/stress-test/:applicationId" element={<StressTest />} />
          <Route path="/message-borrower/:applicationId" element={<RequireBroker><MessageBorrower/></RequireBroker>} />
          <Route path="/export-summary/:applicationId" element={<RequireAuth><ExportSummary /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/landing-page" replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;