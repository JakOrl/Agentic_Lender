//==================================================================
// RequireBroker (route guard)
// Wraps a page that only a broker may see. It asks Core who the current user
// is and only then shows the page. Signed-out users go to the login page and
// signed-in users with a different role go to the pipeline.
//==================================================================

import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { apiGet } from "../services/api";

//==================================================================
// Checks the user's role through GET /me while showing a loading message.
// Renders its children only if the role is 'broker'; otherwise redirects.
// Takes the protected page as children.
//==================================================================

export default function RequireBroker({ children }) {
    const [state, setState] = useState("loading");

    useEffect(() => {
        async function check() {
            try {
                const me = await apiGet("/me");
                setState(me.role === "broker" ? "allowed" : "forbidden");
            } catch (err) {
                if (err.status === 401 || err.message === "Not signed in") {
                    setState("signed-out");
                } else {
                    setState("forbidden");
                }
            }
        }
        check();
    }, []);

    if (state === "loading") return <p>Loading...</p>;
    if (state === "signed-out") return <Navigate to="/login" replace />;
    if (state === "forbidden") return <Navigate to="/pipeline" replace />;
    return children;
}