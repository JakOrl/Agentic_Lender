import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, NavLink, Navigate, useLocation, Link } from "react-router-dom";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Pipeline from "./pages/Pipeline";
import LoanDossier from "./pages/LoanDossier";
import AuditConsole from "./pages/AuditConsole";
import DecisionAction from "./pages/DecisionAction";
import LandingPage from "./pages/LandingPage";
import { useNavigate } from "react-router-dom";
import { signOut, onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";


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
    <span aria-disabled="true" className="navbarLinkDisabled">
      {children}
    </span>
  );
}


function Arrow() {
  return (
    <div className="navbarArrowContainer">
      <img src="/link-arrow.png" alt="grey arrow" className="navbarArrow" />
    </div>
  );
}


function LogoutButton() {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("Sign out failed", err);
      return;
    }
    navigate("/login", { replace: true });
  };

  return (
    <button type="button" onClick={handleLogout} className="navbarLink">
      log out
    </button>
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
    <nav className="navbarBackground">
      <ul>

        <li>
          <Link to="/landing-page" className="sidebar-label">
            <img src="/house-logo.png" alt="envelope" className="sidebar-logo"/>
            <p className="sidebar-title">Agentic Lender</p>
          </Link>
        </li>
          
        <hr className="navbarDivingLine"/>

        <li className="navbarImageContainer">
          <img src="/default-avatar-profile-icon.png" alt="default avatar" className="navbarImage" />
        </li>

        <hr className="navbarDivingLine"/>

        <li><NavItem to="/pipeline">Pipeline</NavItem></li>
        <li><Arrow /></li>

        <li><NavItem to={lastId && `/loan-dossier/${lastId}`}>Loan Dossier</NavItem></li>
        <li><Arrow /></li>

        <li><NavItem to={lastId && `/audit-console/${lastId}`}>Audit Console</NavItem></li>
        <li><Arrow /></li>

        <li><NavItem to={lastId && `/decision-action/${lastId}`}>Decision Action</NavItem></li>
      </ul>

      <hr className="navbarDivingLine"/>

      <LogoutButton />
    </nav>
  );
}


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
      <main className="mr-auto ml-auto pb-10">
        <Routes>
          <Route path="/landing-page" element={<LandingPage />}></Route>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/pipeline" element={<RequireAuth><Pipeline /></RequireAuth>} />
          <Route path="/loan-dossier/:applicationId" element={<RequireAuth><LoanDossier /></RequireAuth>} />
          <Route path="/audit-console/:applicationId" element={<RequireAuth><AuditConsole /></RequireAuth>} />
          <Route path="/decision-action/:applicationId" element={<RequireAuth><DecisionAction /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/landing-page" replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;