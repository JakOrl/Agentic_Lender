require('dotenv').config();
require('./emulatorGuard');
const { test, before } = require('node:test');
const assert = require('node:assert');

const PROJECT = process.env.GCLOUD_PROJECT || 'al-agentic-lender';
const FIRESTORE = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;
const AUTH = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1`;

let user;

//=================================
// Signs up a normal user, the same way the apps do
//=================================
before(async () => {
    const email = `rules${Date.now()}@test.com`;
    const res = await fetch(`${AUTH}/accounts:signUp?key=fake-api-key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: 'password123', returnSecureToken: true }),
    });
    const data = await res.json();
    user = { uid: data.localId, token: data.idToken };
});

function asUser() {
    return { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' };
}

//=================================
// Firestore rules: apps can't read or write directly, everything goes through Core
//=================================
test('no login cannot read Firestore directly', async () => {
    const res = await fetch(`${FIRESTORE}/applications`);
    assert.strictEqual(res.status, 403);
});

test('a logged in user cannot list applications directly', async () => {
    const res = await fetch(`${FIRESTORE}/applications`, { headers: asUser() });
    assert.strictEqual(res.status, 403);
});

test('a logged in user cannot read their own user record directly', async () => {
    const res = await fetch(`${FIRESTORE}/users/${user.uid}`, { headers: asUser() });
    assert.strictEqual(res.status, 403);
});

test('a logged in user cannot write directly', async () => {
    const res = await fetch(`${FIRESTORE}/applications`, {
        method: 'POST',
        headers: asUser(),
        body: JSON.stringify({ fields: { status: { stringValue: 'Funded' } } }),
    });
    assert.strictEqual(res.status, 403);
});