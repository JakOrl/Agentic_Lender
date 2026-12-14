//==================================================================
// API client (SRV-01)
// The front end's only door to Core's REST API. Every request waits for
// Firebase to finish restoring the signed-in user, attaches their ID token
// as a Bearer header, and turns failed responses into Errors that carry the
// HTTP status. Pages use these helpers instead of calling fetch themselves.
//==================================================================

import { auth } from "./firebase";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export async function getOrNull(path) {
    try {
        return await apiGet(path);
    } catch (err) {
        if (err.status === 404) return null;
        throw err;
    }
}

export async function apiGet(path) {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) throw new Error ("Not signed in");

    const token = await user.getIdToken();
    const res = await fetch(`${API_URL}${path}`, {
        headers: { Authorization: `Bearer ${token}`},
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok){
        const err = new Error(data.error || `Request failed (${res.status})`);
        err.status = res.status;
        throw err;
    }
    return data;
}

export async function apiPost(path, body) {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) throw new Error ("Not signed in");

    const token = await user.getIdToken();
    const res = await fetch(`${API_URL}${path}`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body ?? {}),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const err = new Error(data.error || `Request failed (${res.status})`);
        err.status = res.status;
        throw err;
    }
    return data;
}