//==================================================================
// Sidebar (main navigation)
// The navigation panel down the left side of the app. Shows the logo, the
// signed-in person's name and links to each page. Which links appear depends
// on the person's role (broker or underwriter), fetched from the backend with
// the shared API client. It
// remembers the last application opened so the links for that application stay
// available as the user moves between pages. It is hidden on the login, signup,
// landing and export pages, and when printing.
//==================================================================

import { useEffect, useState } from "react";
import { NavLink, useLocation, Link, useNavigate } from "react-router-dom";
import { signOut, onAuthStateChanged } from "firebase/auth";
import { auth } from "../services/firebase";
import { apiGet } from "../services/api";

//==================================================================
// One link in the sidebar. Takes a destination and its content. If there
// is no destination yet (no application chosen) it shows greyed out instead.
//==================================================================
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

//==================================================================
// The Log Out button at the bottom of the sidebar. Signs the user out and
// sends them to the login page.
//==================================================================
function LogoutButton() {
    const navigate = useNavigate();

    //==================================================================
    // Signs out of Firebase and then goes to the login page. If sign out
    // fails, it logs the error and stays on the current page.
    //==================================================================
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
        <button 
            type="button" 
            onClick={handleLogout} 
            className="sidebar-link mt-auto text-left my-blue-text-shadow pb-3 pt-3.5"
        >
            <img src="/icons/turn-on.svg" alt="log out" className="sidebar-link-icon" />
            <div className="sidebar-label-icon-div">
                <p className="navitem-label mb-0.5">Log Out</p>
            </div>
        </button>
    );
}

//==================================================================
// Renders the whole sidebar. Watches the Firebase sign-in state to load the
// account name and role, tracks the last application id from the web address,
// and shows the links that suit the role. Takes no props.
//==================================================================
export default function Sidebar() {
    const { pathname } = useLocation();
    const [accountName, setAccountName] = useState("");
    const [role, setRole] = useState("");
    const [appRef, setAppRef] = useState(null);

    const lastId = (() => {
        if (pathname === "/login") return null;

        const m = pathname.match(
            /^\/(?:loan-dossier|audit-console|decision-action|message-borrower|export-summary|stress-test)\/([^/]+)/
        );

        return m ? m[1] : null;
    })();

    useEffect(() => {
        setAppRef(null);
        if (!lastId || !role) return;
    
        let cancelled = false;
    
        apiGet("/applications")
            .then((data) => {
                const match = data.applications.find((a) => a.applicationId === lastId);
                if (!cancelled) setAppRef(match?.applicationRef ?? null);
            })
            .catch((err) => {
                if (err.status === 401) return;
                console.error("Failed to load application reference", err);
            });
    
        return () => {
            cancelled = true;
        };
    }, [lastId, role]);

    const displayId = appRef ?? lastId;

    useEffect(() => {
        let cancelled = false;

        const stopListening = onAuthStateChanged(auth, async (user) => {
            if (!user) {
                setAccountName("");
                setRole("");
                return;
            }

            try {
                const data = await apiGet("/me");
                if (!cancelled) {
                    setAccountName(user.displayName || user.email);
                    setRole(data.role || "");
                }
            } catch (err) {
                if (err.status === 401) {
                    await signOut(auth);
                    return;
                }
                console.error("Failed to load role", err);
                if (!cancelled) {
                    setAccountName("");
                    setRole("");
                }
            }
        });

        return () => {
            cancelled = true;
            stopListening();
        };
    }, []);

    if (
        pathname === "/login" ||
        pathname === "/signup" ||
        pathname === "/landing-page" ||
        pathname.startsWith("/export-summary/")
    ) {
        return null;
    }

    return (
        <nav className="sidebar-background print:hidden">
            <Link to="/landing-page" className="sidebar-logo-title-div">
                <div className="logo ml-1" role="img" aria-label="house" />
                <p className="sidebar-title">Agentic Lender</p>
            </Link>

            <div className="sidebar-image-div">
                <img
                    src="/icons/profile.svg"
                    alt="default avatar"
                    className="sidebar-image"
                />
            </div>

            <p className="sidebar-account-name">{accountName}</p>

            <NavItem to="/pipeline">
                <img src="/icons/pipe.svg" alt="valve" className="sidebar-link-icon" />
                <div className="sidebar-label-icon-div">
                    <p className="navitem-label">Pipeline</p>
                    { lastId === null && (
                        <p className="application-signal">Choose application</p>
                    )}
                    { lastId !== null && (
                        <p className="application-signal">Switch application</p>
                    )}
                </div>
            </NavItem>

            <NavItem to={lastId && `/loan-dossier/${lastId}`}>
                <img src="/icons/cheque.svg" alt="cheque" className="sidebar-link-icon" />
                <div className="sidebar-label-icon-div">
                    <p className="navitem-label">Loan Dossier</p>
                    <p className="application-signal" title={displayId}>{displayId}</p>
                </div>
            </NavItem>

            <NavItem to={lastId && `/audit-console/${lastId}`}>
                <img src="/icons/terminal.svg" alt="terminal" className="sidebar-link-icon" />
                <div className="sidebar-label-icon-div">
                    <p className="navitem-label">Audit Console (AI)</p>
                    <p className="application-signal" title={displayId}>{displayId}</p>
                </div>
            </NavItem>

            {(role === "underwriter" || role === "broker") && (
                <NavItem to={lastId && `/stress-test/${lastId}`}>
                    <img src="/icons/fire.svg" alt="gavel" className="sidebar-link-icon w-8" />
                    <div className="sidebar-label-icon-div">
                        <p className="navitem-label">Macro Stress Test</p>
                        <p className="application-signal" title={displayId}>{displayId}</p>
                    </div>
                </NavItem>
            )}

            {role === "underwriter" && (
                <NavItem to={lastId && `/decision-action/${lastId}`}>
                    <img src="/icons/gavel.svg" alt="gavel" className="sidebar-link-icon" />
                    <div className="sidebar-label-icon-div">
                        <p className="navitem-label">Decision Action</p>
                        <p className="application-signal" title={displayId}>{displayId}</p>
                    </div>
                </NavItem>
            )}

            {role === "broker" && (
                <NavItem to={lastId && `/message-borrower/${lastId}`}>
                    <img src="/icons/message.svg" alt="gavel" className="sidebar-link-icon" />
                    <div className="sidebar-label-icon-div">
                        <p className="navitem-label">Message Borrower</p>
                        <p className="application-signal" title={displayId}>{displayId}</p>
                    </div>
                </NavItem>
            )}

            {(lastId || role === "underwriter") && (
                <div className="alternative-link-div">
                    <div className="alternative-paragraph-point" />

                    <div className="alternative-link-text-div">
                        {lastId && (
                            <Link
                                to={`/export-summary/${lastId}`}
                                className="hover:underline"
                            >
                                <p className="mt-2.5 mb-2 description">Export The Case Summary</p>
                            </Link>
                        )}

                        {role === "underwriter" && (
                            <Link
                                to="/signup"
                                className="hover:underline"
                            >
                                <p className="mt-2.5 mb-2.5 description">Add A Staff Member</p>
                            </Link>
                        )}

                    </div>
                </div>
            )}

            <LogoutButton />
        </nav>
    );
}
