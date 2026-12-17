//==================================================================
// useRole (hook)
// A React hook that tells a component which role the signed-in user has
// (broker or underwriter) and whether that is still being looked up. It
// follows Firebase's login state and fetches the role from Core's /me
// endpoint through the shared API client. Used where the interface differs
// by role, such as the sidebar.
//==================================================================

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../services/firebase";
import { apiGet } from "../services/api";

export default function useRole() {
    const [state, setState] = useState({ role: "", loading: true});

    useEffect(() => {
        let cancelled = false;

        const stopListening = onAuthStateChanged(auth, async (user) => {
            if (!user) {
                if (!cancelled) setState({ role: "", loading: false });
                return;
            }

            if (!cancelled) setState((s) => ({ ...s, loading: true }));

            try {
                const data = await apiGet("/me");
                if (!cancelled) setState({ role: data.role || "", loading: false });
            } catch (err) {
                console.error("Failed to load role", err);
                if (!cancelled) setState({ role: "", loading: false });
            }
        });

        return () => {
            cancelled = true;
            stopListening();
        };
    }, []);

    return state;
}