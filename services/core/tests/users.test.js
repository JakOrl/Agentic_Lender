require('dotenv').config();
require('./emulatorGuard');
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../src/app');
const { db } = require('../src/firebase');

const EMULATOR = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1`;

let underwriter, broker, borrower;

function newEmail(prefix) {
    return `${prefix}${Date.now()}${Math.floor(Math.random() * 10000)}@test.com`;
}

async function createUser(role) {
    const email = newEmail(role);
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

async function signIn(email, password) {
    const res = await fetch(`${EMULATOR}/accounts:signInWithPassword?key=fake-api-key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    return (await res.json()).idToken;
}

function auth(user) {
    return { Authorization: `Bearer ${user.token}` };
}

function addStaff(user, body) {
    return request(app).post('/users').set(auth(user)).send(body);
}

function staffBody(role) {
    return { email: newEmail(role), password: 'password123', name: 'New Staff', role };
}

before(async () => {
    underwriter = await createUser('underwriter');
    broker = await createUser('broker');
    borrower = await createUser('borrower');
});

after(async () => {
    await db.terminate();
});

test('adding staff without a token gets 401', async () => {
    const res = await request(app).post('/users').send(staffBody('broker'));
    assert.strictEqual(res.status, 401);
});

test('underwriter creates a broker', async () => {
    const body = staffBody('broker');
    const res = await addStaff(underwriter, body);
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.email, body.email);
    assert.strictEqual(res.body.role, 'broker');
    assert.strictEqual(res.body.password, undefined);

    const saved = (await db.collection('users').doc(res.body.userId).get()).data();
    assert.strictEqual(saved.role, 'broker');
    assert.strictEqual(saved.createdBy, underwriter.uid);
});

test('new broker can log in and Core sees them as a broker', async () => {
    const body = staffBody('broker');
    await addStaff(underwriter, body);
    const token = await signIn(body.email, body.password);
    const res = await request(app).get('/me').set({ Authorization: `Bearer ${token}` });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.role, 'broker');
});

test('underwriter creates another underwriter', async () => {
    const res = await addStaff(underwriter, staffBody('underwriter'));
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.role, 'underwriter');
});

test('broker cannot add staff, gets 403', async () => {
    const res = await addStaff(broker, staffBody('broker'));
    assert.strictEqual(res.status, 403);
});

test('borrower cannot add staff, gets 403', async () => {
    const res = await addStaff(borrower, staffBody('underwriter'));
    assert.strictEqual(res.status, 403);
});

test('creating a borrower through this route gets 400', async () => {
    const res = await addStaff(underwriter, staffBody('borrower'));
    assert.strictEqual(res.status, 400);
});

test('invalid email gets 400', async () => {
    const res = await addStaff(underwriter, { ...staffBody('broker'), email: 'not-an-email' });
    assert.strictEqual(res.status, 400);
});

test('short password gets 400', async () => {
    const res = await addStaff(underwriter, { ...staffBody('broker'), password: '123' });
    assert.strictEqual(res.status, 400);
});

test('missing name gets 400', async () => {
    const res = await addStaff(underwriter, { ...staffBody('broker'), name: '' });
    assert.strictEqual(res.status, 400);
});

test('email already in use gets 409', async () => {
    const body = staffBody('broker');
    await addStaff(underwriter, body);
    const res = await addStaff(underwriter, { ...body, name: 'Someone Else' });
    assert.strictEqual(res.status, 409);
});