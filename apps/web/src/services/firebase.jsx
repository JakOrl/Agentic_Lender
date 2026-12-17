//==================================================================
// Firebase setup
// Creates the single Firebase app for the front end and exports its Auth
// handle. The front end reads and writes data only through Core's REST API
// (see api.jsx), so Firestore is not used here. The config is a demo one
// because the project runs against the local Firebase emulators; in dev mode
// Auth is pointed at the Auth emulator.
//==================================================================

import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";

const app = initializeApp({
  apiKey: "demo-key",
  projectId: "al-agentic-lender",
});

export const auth = getAuth(app);

if (import.meta.env.DEV) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
}