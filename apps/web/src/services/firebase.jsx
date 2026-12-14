//==================================================================
// Firebase setup (SRV-02)
// Creates the single Firebase app for the front end and exports its Auth and
// Firestore handles. The config is a demo one because the project runs
// against the local Firebase emulators; in dev mode both services are
// pointed at them.
//==================================================================

import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";

const app = initializeApp({
  apiKey: "demo-key",
  projectId: "al-agentic-lender",
});

export const auth = getAuth(app);
export const db = getFirestore(app);

if (import.meta.env.DEV) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}