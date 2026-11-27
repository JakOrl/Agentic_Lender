import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { apiGet } from "../services/api";

export default function RequireUnderwriter({ children }) {
    const [state, setState] = useState("loading");

    useEffect(() => {
        async function check() {
            try {
                const me = await apiGet("/me");
                setState(me.role === "underwriter" ? "allowed" : "forbidden");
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