import { auth } from "./firebase";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export async function apiGet(path) {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) throw new Error ("Not signed in");

    const token = await user.getIdToken();
    const res = await fetch(`${API_URL}${path}`, {
        headers: { Authorization: `Bearer ${token}`},
    });

    const data = await res.join().catch(() => ({}));
    if (!res.ok){
        const err = new Error(data.error || `Request failed (${res.status})`);
        err.status = res.status;
        throw err;
    }
    return data;
}