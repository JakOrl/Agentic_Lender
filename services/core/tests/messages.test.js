require('dotenv').config();
require('./emulatorGuard');
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../src/app');
const { db } = require('../src/firebase');

const EMULATOR = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1`;

let borrower, otherBorrower, broker, otherBroker, underwriter;
let applicationId;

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

function auth(user) {
    return { Authorization: `Bearer ${user.token}` };
}

function send(user, id, text) {
    return request(app).post(`/applications/${id}/messages`).set(auth(user)).send({ text });
}

function thread(user, id) {
    return request(app).get(`/applications/${id}/messages`).set(auth(user));
}

before(async () => {
    borrower = await createUser('borrower');
    otherBorrower = await createUser('borrower');
    broker = await createUser('broker');
    otherBroker = await createUser('broker');
    underwriter = await createUser('underwriter');

    await request(app).get('/me').set(auth(borrower));
    await request(app).get('/me').set(auth(otherBorrower));

    const ref = db.collection('applications').doc();
    applicationId = ref.id;
    await ref.set({
        applicationId,
        borrowerId: borrower.uid,
        brokerId: broker.uid,
        underwriterId: null,
        propertyId: 'prop_messages_test',
        status: 'Applied',
        createdAt: new Date().toISOString(),
    });
});

after(async () => {
    await db.terminate();
});

//=================================
// Sending
//=================================
test('borrower sends a message on their own application', async () => {
    const res = await send(borrower, applicationId, '  Hi, any update on my valuation?  ');
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.text, 'Hi, any update on my valuation?');
    assert.strictEqual(res.body.senderId, borrower.uid);
    assert.strictEqual(res.body.senderRole, 'borrower');
    assert.strictEqual(res.body.applicationId, applicationId);

    const saved = (await db.collection('messages').doc(res.body.messageId).get()).data();
    assert.strictEqual(saved.text, 'Hi, any update on my valuation?');

    const application = (await db.collection('applications').doc(applicationId).get()).data();
    assert.strictEqual(application.lastMessageRole, 'borrower');
    assert.strictEqual(application.lastMessageAt, res.body.createdAt);
});

test('assigned broker replies and the application shows the broker sent last', async () => {
    const res = await send(broker, applicationId, 'It should be ready later today.');
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.senderRole, 'broker');

    const application = (await db.collection('applications').doc(applicationId).get()).data();
    assert.strictEqual(application.lastMessageRole, 'broker');
});

test('underwriter cannot send a message', async () => {
    const res = await send(underwriter, applicationId, 'Hello');
    assert.strictEqual(res.status, 403);
});

test('another borrower cannot send on someone else\'s application', async () => {
    const res = await send(otherBorrower, applicationId, 'Hello');
    assert.strictEqual(res.status, 403);
});

test('a broker who is not assigned cannot send', async () => {
    const res = await send(otherBroker, applicationId, 'Hello');
    assert.strictEqual(res.status, 403);
});

test('empty text gets 400', async () => {
    const res = await send(borrower, applicationId, '   ');
    assert.strictEqual(res.status, 400);
});

test('missing text gets 400', async () => {
    const res = await request(app).post(`/applications/${applicationId}/messages`).set(auth(borrower)).send({});
    assert.strictEqual(res.status, 400);
});

test('text over 1000 characters gets 400', async () => {
    const res = await send(borrower, applicationId, 'a'.repeat(1001));
    assert.strictEqual(res.status, 400);
});

test('sending on an application that does not exist gets 404', async () => {
    const res = await send(borrower, 'no_such_application', 'Hello');
    assert.strictEqual(res.status, 404);
});

test('sending without a token gets 401', async () => {
    const res = await request(app).post(`/applications/${applicationId}/messages`).send({ text: 'Hello' });
    assert.strictEqual(res.status, 401);
});

//=================================
// Reading
//=================================
test('borrower reads the thread oldest first', async () => {
    const res = await thread(borrower, applicationId);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.messages.length, 2);
    assert.strictEqual(res.body.messages[0].senderRole, 'borrower');
    assert.strictEqual(res.body.messages[1].senderRole, 'broker');
});

test('assigned broker reads the thread', async () => {
    const res = await thread(broker, applicationId);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.messages.length, 2);
});

test('underwriter reads the thread', async () => {
    const res = await thread(underwriter, applicationId);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.messages.length, 2);
});

test('another borrower cannot read the thread', async () => {
    const res = await thread(otherBorrower, applicationId);
    assert.strictEqual(res.status, 403);
});

test('a broker who is not assigned cannot read the thread', async () => {
    const res = await thread(otherBroker, applicationId);
    assert.strictEqual(res.status, 403);
});

test('reading an application that does not exist gets 404', async () => {
    const res = await thread(borrower, 'no_such_application');
    assert.strictEqual(res.status, 404);
});

test('the applications list shows the broker who sent last, for the pipeline marker', async () => {
    const res = await request(app).get('/applications').set(auth(broker));
    assert.strictEqual(res.status, 200);
    const item = res.body.applications.find((a) => a.applicationId === applicationId);
    assert.strictEqual(item.lastMessageRole, 'broker');
    assert.ok(item.lastMessageAt);
});
