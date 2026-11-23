require('dotenv').config();
require('./emulatorGuard');
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../src/app');
const { db } = require('../src/firebase');

const EMULATOR = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1`;

let borrower, broker;

//=================================
// Test helpers
//=================================
async function createUser(role) {
    const email = `${role}${Date.now()}${Math.floor(Math.random() * 10000)}@test.com`;
    const res = await fetch(`${EMULATOR}/accounts:signUp?key=fake-api-key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: 'password123', returnSecureToken: true }),
    });
    const data = await res.json();
    if (role !== 'borrower') {
        await db.collection('users').doc(data.localId).set({
            userId: data.localId,
            role,
            email,
            createdAt: new Date().toISOString(),
        });
    }
    return { uid: data.localId, token: data.idToken };
}

function sendFeedback(user, body) {
    return request(app).post('/feedback').set({ Authorization: `Bearer ${user.token}` }).send(body);
}

before(async () => {
    borrower = await createUser('borrower');
    broker = await createUser('broker');
});

after(async () => {
    await db.terminate();
});

//=================================
// Feedback route
//=================================
test('borrower sends a support request and it is saved', async () => {
    const res = await sendFeedback(borrower, { category: 'support', message: '  I cannot see my valuation.  ' });
    assert.strictEqual(res.status, 201);
    assert.ok(res.body.feedbackId);
    assert.ok(res.body.createdAt);

    const saved = (await db.collection('feedback').doc(res.body.feedbackId).get()).data();
    assert.strictEqual(saved.userId, borrower.uid);
    assert.strictEqual(saved.role, 'borrower');
    assert.strictEqual(saved.category, 'support');
    assert.strictEqual(saved.message, 'I cannot see my valuation.');
});

test('staff can send feedback too', async () => {
    const res = await sendFeedback(broker, { category: 'feedback', message: 'The pipeline is easy to use.' });
    assert.strictEqual(res.status, 201);
});

test('unknown category gets 400', async () => {
    const res = await sendFeedback(borrower, { category: 'complaint', message: 'Hello' });
    assert.strictEqual(res.status, 400);
});

test('empty message gets 400', async () => {
    const res = await sendFeedback(borrower, { category: 'support', message: '   ' });
    assert.strictEqual(res.status, 400);
});

test('message over 1000 characters gets 400', async () => {
    const res = await sendFeedback(borrower, { category: 'support', message: 'a'.repeat(1001) });
    assert.strictEqual(res.status, 400);
});

test('sending feedback without a token gets 401', async () => {
    const res = await request(app).post('/feedback').send({ category: 'support', message: 'Hello' });
    assert.strictEqual(res.status, 401);
});
