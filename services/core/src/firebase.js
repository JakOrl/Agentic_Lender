//=============================================================================
// Firestore admin setup
// Connects firestore to the core w/ auth
// When FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST are set
// in .env (not in git), the Admin SDK uses the local emulators automatically.
//=============================================================================

const {initializeApp, cert} = require('firebase-admin/app')
const {getAuth} = require('firebase-admin/auth')
const {getFirestore} = require('firebase-admin/firestore')


//=====================
// ID pulled from .env
// When deployed there are no emulator settings, so Core signs in with
// the service account JSON in FIREBASE_SERVICE_ACCOUNT (set on Render,
// never in git)
//=====================
const options = {projectId: process.env.GCLOUD_PROJECT};
if (!process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_SERVICE_ACCOUNT){
    options.credential = cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT));
}
initializeApp(options);

const auth = getAuth()
const db = getFirestore();   

module.exports = {auth, db};
