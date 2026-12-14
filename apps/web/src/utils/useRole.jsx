//==================================================================
// useRole (hook)
// A React hook that tells a component which role the signed-in user has
// (broker or underwriter) and whether that is still being looked up. It
// follows Firebase's login state and fetches the role from Core's /me
// endpoint. Used where the interface differs by role, such as the sidebar.
//==================================================================

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../services/firebase";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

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
                const idToken = await user.getIdToken();
                const res = await fetch(`${API_URL}/me`, {
                    headers: { Authorization: `Bearer ${idToken}` },
                });
                if (!res.ok) throw new Error(`GET /me failed with ${res.status}`);
                const data = await res.json();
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