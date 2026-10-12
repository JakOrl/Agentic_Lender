//=============================================================================
// Firestore admin setup
// Connects firestore to the core w/ auth
// When FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST are set
// in .env (not in git), the Admin SDK uses the local emulators automatically.
//=============================================================================

const admin = require('firebase-admin')

//=====================
// ID pulled from .env
//=====================
admin.initializeApp({ projectId: proccess.env.GCLOUD_PROJECT});

const auth = admin.auth()
const db = admin.firestore();   

module.exports = {auth, db};
