import { useEffect, useState } from "react";
import { NavLink, useLocation, Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { signOut, onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase";

function NavItem({ to, children }) {
    return to ? (
        <NavLink
            to={to}
            className={({ isActive }) =>
                `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
            }
        >
            {children}
        </NavLink>
    ) : (
        <span
            aria-disabled="true"
            className="sidebar-link sidebar-link-disabled"
        >
            {children}
        </span>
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
        <button type="button" onClick={handleLogout} className="sidebar-link">
            <img src="/icons/turn-on.png" alt="disco ball" className="sidebar-link-icon"/>
            Log Out
        </button>
    );
}


export default function Sidebar() {
    const { pathname } = useLocation();
    const [lastId, setLastId] = useState(null);
    const [accountName, setAccountName] = useState("");

    useEffect(() => {
        const stopListening = onAuthStateChanged(auth, (user) => {
            setAccountName(user ? user.displayName || user.email : "");
        });
        return stopListening;
    }, []);

    useEffect(() => {
        const m = pathname.match(/^\/(?:loan-dossier|audit-console|decision-action)\/([^/]+)/);
        if (m) setLastId(m[1]);
    }, [pathname]);

    if (pathname === "/login" || pathname === "/signup" || pathname === "/landing-page") return null;

    return (
        <nav className="sidebar-background">

        <Link to="/landing-page" className="sidebar-logo-title-div">
            <img src="/icons/house-logo.png" alt="envelope" className="sidebar-logo"/>
            <p className="sidebar-title">Agentic Lender</p>
        </Link>

        <hr className="sidebar-diving-line"/>

        <div className="sidebar-image-div">
            <img src="/icons/default-avatar-profile-icon.png" alt="default avatar" className="sidebar-image" />
        </div>

        <p className="description text-center mt-2">{accountName}</p>

        <hr className="sidebar-diving-line"/>
            
        <NavItem to="/pipeline">
            <img src="/icons/valve.png" alt="valve" className="sidebar-link-icon"/>
            Pipeline
        </NavItem>

        <NavItem to={lastId && `/loan-dossier/${lastId}`}>
            <img src="/icons/cheque.png" alt="cheque" className="sidebar-link-icon"/>
            Loan Dossier
        </NavItem>

        <NavItem to={lastId && `/audit-console/${lastId}`}>
            <img src="/icons/terminal.png" alt="terminal" className="sidebar-link-icon"/>
            Audit Console
        </NavItem>  

        <hr className="subtle-diving-line"/>

        <NavItem to={lastId && `/decision-action/${lastId}`}>
            <img src="/icons/gavel.png" alt="gavel" className="sidebar-link-icon"/>
            Decision Action
        </NavItem>

        <NavItem to="/signup">
            <img src="/icons/disco-ball.png" alt="disco ball" className="sidebar-link-icon"/>
            Add Staff Member
        </NavItem>

        <hr className="sidebar-diving-line"/>

        <LogoutButton />
    </nav>
    );
}
