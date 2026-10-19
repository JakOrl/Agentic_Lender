//=============================================================================
// Firestore admin setup
// Connects firestore to the core w/ auth
// When FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST are set
// in .env (not in git), the Admin SDK uses the local emulators automatically.
//=============================================================================

const {initializeApp} = require('firebase-admin/app')
const {getAuth} = require('firebase-admin/auth')
const {getFirestore} = require('firebase-admin/firestore')


//=====================
// ID pulled from .env
//=====================
initializeApp({ projectId: process.env.GCLOUD_PROJECT});

const auth = getAuth()
const db = getFirestore();   

module.exports = {auth, db};
