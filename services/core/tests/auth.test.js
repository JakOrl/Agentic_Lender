//====================================================
// COR-01 tests: auth and roles
// run wit firebase emulators running : npm test
//====================================================

require('dotenv').config()
require('./emulatorGuard');

const {test, after} = require('node:test');
const assert = require('node:assert');
const request = require('supertest');

const app = require('../src/app');
const {requireRole} = require('../src/middleware/auth');
const {db} = require('../src/firebase');

//================================================
// Helper func: create a new user in the auth emulator, return its token
//================================================

async function getTestToken(){
    const email = `test-${Date.now()}@test.com`;
    const res = await fetch(
        `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`,
        {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({email, password:'password123', returnSecureToken: true}),
        }
    );
    const data = await res.json();
    return {token: data.idToken, email};
}
//=========================
// Fail cases
//=========================

test('no token is rejected with 401', async () => {
    const res = await request(app).get('/me');
    assert.strictEqual(res.status, 401);
});

test('an invalid token is rejected with 401', async () => {
    const res = await request(app).get('/me').set('Authorization', 'Bearer nonsense');
    assert.strictEqual(res.status, 401);
});

test('a database failure during login returns 500, not an empty 200', async () => {
    const { token } = await getTestToken();
    const original = db.collection;
    db.collection = () => { throw new Error('Simulated Firestore outage'); };
    try {
        const res = await request(app).get('/me').set('Authorization', `Bearer ${token}`);
        assert.strictEqual(res.status, 500);
        assert.strictEqual(res.body.error, 'Internal server error');
    } finally {
        db.collection = original;
    }
});

test('malformed JSON gets 400, not 500', async () => {
    const res = await request(app)
        .post('/applications')
        .set('Content-Type', 'application/json')
        .send('{"propertyId": ');
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error, 'Request body is not valid JSON');
});

test('requireRole blocks a role that is not allowed with 403', () => {
    const middleware = requireRole('underwriter');
    const req = { user: { role: 'borrower' } };
    let statusCode;
    const res = {
        status(code) { statusCode = code; return this; },
        json() { return this; },
    };
    let nextCalled = false;

    middleware(req, res, () => { nextCalled = true; });

    assert.strictEqual(statusCode, 403);
    assert.strictEqual(nextCalled, false);
});

// ==============================
// Success cases
// ==============================
test('a valid token returns the user, auto-created as borrower', async () => {
    const { token, email } = await getTestToken();
    const res = await request(app).get('/me').set('Authorization', `Bearer ${token}`);

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.role, 'borrower');
    assert.strictEqual(res.body.email, email);
});

test('requireRole lets an allowed role through', () => {
    const middleware = requireRole('borrower', 'underwriter');
    const req = { user: { role: 'borrower' } };
    let nextCalled = false;

    middleware(req, {}, () => { nextCalled = true; });

    assert.strictEqual(nextCalled, true);
});

// ==============================
// Clean up the Firestore connection when all tests finish
// ==============================
after(async () => {
    await db.terminate();
});