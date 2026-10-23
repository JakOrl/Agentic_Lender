import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, NavLink, Navigate, useLocation } from "react-router-dom";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Pipeline from "./pages/Pipeline";
import LoanDossier from "./pages/LoanDossier";
import AuditConsole from "./pages/AuditConsole";
import DecisionAction from "./pages/DecisionAction";
import LandingPage from "./pages/LandingPage";

function NavItem({ to, children }) {
  return to ? (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `navbarLink ${isActive ? "text-white text-lg underline" : ""}`
      }
    >
      {children}
    </NavLink>
  ) : (
    <span aria-disabled="true" className="navbarLink opacity-40 cursor-not-allowed">
      {children}
    </span>
  );
}

function Arrow() {
  return (
    <div className="flex justify-center py-1">
      <img src="/link-arrow.png" alt="grey arrow" className="rotate-90 w-5" />
    </div>
  );
}

function Sidebar() {
  const { pathname } = useLocation();
  const [lastId, setLastId] = useState(null);

  useEffect(() => {
    const m = pathname.match(/^\/(?:loan-dossier|audit-console|decision-action)\/([^/]+)/);
    if (m) setLastId(m[1]);
  }, [pathname]);

  if (pathname === "/login" || pathname === "/signup" || pathname === "/landing-page") return null;

  return (
    <nav className="h-full w-1/6 fixed left-0 bg-[#657E8D]">
      <ul>
        <li className="flex justify-center py-7">
          <img src="/default-avatar-profile-icon.png" alt="default avatar" className="size-24 rounded-full object-cover mb-0" />
        </li>

        <hr className="text-[#111111] mt-0 mb-8 border-2"/>

        <li><NavItem to="/pipeline">Pipeline</NavItem></li>
        <li><Arrow /></li>

        <li><NavItem to={lastId && `/loan-dossier/${lastId}`}>Loan Dossier</NavItem></li>
        <li><Arrow /></li>

        <li><NavItem to={lastId && `/audit-console/${lastId}`}>Audit Console</NavItem></li>
        <li><Arrow /></li>

        <li><NavItem to={lastId && `/decision-action/${lastId}`}>Decision Action</NavItem></li>
      </ul>

      <hr className="text-[#111111] mt-10 mb-5 border-2"/>

      <NavItem to={`/login`}>log out</NavItem>
    </nav>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Sidebar />
      <main className="mr-auto ml-auto p-4">
        <Routes>
          <Route path="/landing-page" element={<LandingPage />}></Route>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="/loan-dossier/:applicationId" element={<LoanDossier />} />
          <Route path="/audit-console/:applicationId" element={<AuditConsole />} />
          <Route path="/decision-action/:applicationId" element={<DecisionAction />} />
          <Route path="*" element={<Navigate to="/landing-page" replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;