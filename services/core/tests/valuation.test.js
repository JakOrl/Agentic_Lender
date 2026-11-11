
//=======================================================
// Test cases for AI Valuation, COR 05
//=======================================================


require('dotenv').config();
require('./emulatorGuard');
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');
const request = require('supertest');
const app = require('../src/app');
const { db } = require('../src/firebase');

const AUTH_URL = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`;

const goodProperty = { county: 'Cork', sizeSqm: 95, bedrooms: 3, propertyType: 'house', berRating: 'B2', askingPrice: 300000 };
const goodApplication = { requestedAmount: 280000, termYears: 30, grossAnnualIncome: 65000, existingDebt: 400, deposit: 35000 };

let fakeAi, fakeAiUrl, aiMode, lastAiRequest, stressMode, lastStressRequest;
let borrowerA, borrowerB, broker, underwriter;
let propertyA, propertyA2, applicationA;

function fakeAiResponse(body) {
    const now = new Date().toISOString();
    return {
        schemaVersion: '1.0.0',
        responseId: 'resp_fake',
        generatedAt: now,
        mode: 'synthetic_fixture',
        valuation: {
            valuationId: 'val_fake',
            propertyId: body.property.propertyId,
            estimatedValue: 295000,
            confidenceRange: [280000, 310000],
            modelVersion: 'test-fake',
            limitations: ['test only'],
            createdAt: now,
        },
        agentReport: {
            reportId: 'rep_fake',
            applicationId: body.applicationId,
            affordability: { netDisposableSurplus: 1200 },
            valuation: { modelValue: 295000 },
            marketResearcher: { evidenceStatus: 'placeholder_not_sourced' },
            underwritingStrategist: { recommendation: 'Conditionally_Approve' },
            createdAt: now,
        },
        committeeDecision: {
            decisionId: 'dec_fake',
            applicationId: body.applicationId,
            decision: 'Conditionally_Approve',
            reasoningSummary: 'Test decision',
            conditions: [],
            humanReviewRequired: true,
            createdAt: now,
        },
        disclaimer: 'Test only',
    };
}

async function createUser(role) {
    const email = `${role}${Date.now()}${Math.floor(Math.random() * 10000)}@test.com`;
    const res = await fetch(AUTH_URL, {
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

function valuate(user, propertyId, body) {
    return request(app).post(`/properties/${propertyId}/valuation`).set(auth(user)).send(body);
}

async function statusOf(applicationId) {
    return (await db.collection('applications').doc(applicationId).get()).data().status;
}

function fakeStressResponse(body) {
    return {
        schemaVersion: '1.0.0',
        requestId: body.requestId,
        applicationId: body.applicationId,
        mode: 'synthetic_fixture',
        simulationOnly: true,
        humanReviewRequired: true,
        baseline: { apr: 4, monthlyRepayment: 1336.8 },
        scenario: { apr: body.scenarioApr, monthlyRepayment: 1600 },
        comparison: { monthlyRepaymentDelta: 263.2, recommendationChanged: false },
        assumptions: ['Test only'],
        disclaimer: 'Test only',
    };
}

const BAD_RESPONSES = {
    negativeValue: (r) => { r.valuation.estimatedValue = -1; },
    emptyRange: (r) => { r.valuation.confidenceRange = []; },
    reversedRange: (r) => { r.valuation.confidenceRange = [310000, 280000]; },
    agentArrays: (r) => { r.agentReport.affordability = []; },
    wrongSchema: (r) => { r.schemaVersion = '2.0.0'; },
    badConditions: (r) => { r.committeeDecision.conditions = 'none'; },
};

before(async () => {
    const ai = express();
    ai.use(express.json());
    ai.post('/valuate', (req, res) => {
        lastAiRequest = req.body;
        if (aiMode === 'fail') {
            return res.status(503).json({ error: 'model_unavailable' });
        }
        if (aiMode === 'broken') {
            return res.json({ nothing: 'useful' });
        }
        const response = fakeAiResponse(req.body);
        if (BAD_RESPONSES[aiMode]) {
            BAD_RESPONSES[aiMode](response);
        }
        return res.json(response);
    });
    ai.post('/stress-test', (req, res) => {
        lastStressRequest = req.body;
        if (stressMode === 'fail') {
            return res.status(503).json({ error: 'calculation_unavailable' });
        }
        if (stressMode === 'broken') {
            return res.json({ simulationOnly: false });
        }
        return res.json(fakeStressResponse(req.body));
    });
    fakeAi = ai.listen(0);
    fakeAiUrl = `http://127.0.0.1:${fakeAi.address().port}`;
    process.env.AI_URL = fakeAiUrl;
    aiMode = 'ok';
    stressMode = 'ok';

    borrowerA = await createUser('borrower');
    borrowerB = await createUser('borrower');
    broker = await createUser('broker');
    underwriter = await createUser('underwriter');

    propertyA = (await request(app).post('/properties').set(auth(borrowerA)).send(goodProperty)).body.propertyId;
    propertyA2 = (await request(app).post('/properties').set(auth(borrowerA)).send(goodProperty)).body.propertyId;
    applicationA = (await request(app).post('/applications').set(auth(borrowerA)).send({ ...goodApplication, propertyId: propertyA })).body.applicationId;
});

after(async () => {
    fakeAi.close();
    await db.terminate();
});

test('valuation without applicationId gets 400', async () => {
    const res = await valuate(borrowerA, propertyA, {});
    assert.strictEqual(res.status, 400);
});

test('broker cannot request a valuation, gets 403', async () => {
    const res = await valuate(broker, propertyA, { applicationId: applicationA });
    assert.strictEqual(res.status, 403);
});

test('another borrower cannot value the property, gets 403', async () => {
    const res = await valuate(borrowerB, propertyA, { applicationId: applicationA });
    assert.strictEqual(res.status, 403);
});

test('property that does not exist gets 404', async () => {
    const res = await valuate(borrowerA, 'nope', { applicationId: applicationA });
    assert.strictEqual(res.status, 404);
});

test('application that does not exist gets 404', async () => {
    const res = await valuate(borrowerA, propertyA, { applicationId: 'nope' });
    assert.strictEqual(res.status, 404);
});

test('application on a different property gets 409', async () => {
    const res = await valuate(borrowerA, propertyA2, { applicationId: applicationA });
    assert.strictEqual(res.status, 409);
});

test('AI error gets 502 and status stays Applied', async () => {
    aiMode = 'fail';
    const res = await valuate(borrowerA, propertyA, { applicationId: applicationA });
    aiMode = 'ok';
    assert.strictEqual(res.status, 502);
    assert.strictEqual(await statusOf(applicationA), 'Applied');
});

test('broken AI response gets 502 and status stays Applied', async () => {
    aiMode = 'broken';
    const res = await valuate(borrowerA, propertyA, { applicationId: applicationA });
    aiMode = 'ok';
    assert.strictEqual(res.status, 502);
    assert.strictEqual(await statusOf(applicationA), 'Applied');
});

test('AI not running gets 502 and status stays Applied', async () => {
    process.env.AI_URL = 'http://127.0.0.1:1';
    const res = await valuate(borrowerA, propertyA, { applicationId: applicationA });
    process.env.AI_URL = fakeAiUrl;
    assert.strictEqual(res.status, 502);
    assert.strictEqual(await statusOf(applicationA), 'Applied');
});

const BAD_RESPONSE_TESTS = [
    ['negativeValue', 'a negative valuation'],
    ['emptyRange', 'an empty price range'],
    ['reversedRange', 'a price range in the wrong order'],
    ['agentArrays', 'an agent section that is a list'],
    ['wrongSchema', 'the wrong schema version'],
    ['badConditions', 'conditions that are not a list'],
];

for (const [mode, description] of BAD_RESPONSE_TESTS) {
    test(`AI response with ${description} gets 502 and status stays Applied`, async () => {
        aiMode = mode;
        const res = await valuate(borrowerA, propertyA, { applicationId: applicationA });
        aiMode = 'ok';
        assert.strictEqual(res.status, 502);
        assert.strictEqual(await statusOf(applicationA), 'Applied');
    });
}

test('successful valuation saves all three results and moves to AI_Deliberated', async () => {
    const res = await valuate(borrowerA, propertyA, { applicationId: applicationA });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'AI_Deliberated');
    assert.strictEqual(res.body.valuation.estimatedValue, 295000);
    assert.strictEqual(res.body.valuation.propertyId, propertyA);
    assert.notStrictEqual(res.body.valuation.valuationId, 'val_fake');
    assert.strictEqual(res.body.valuation.aiRun.mode, 'synthetic_fixture');
    assert.strictEqual(res.body.valuation.aiRun.responseId, 'resp_fake');
    assert.ok(res.body.valuation.aiRun.requestId.startsWith(applicationA));
    assert.strictEqual(await statusOf(applicationA), 'AI_Deliberated');

    for (const name of ['valuations', 'agentReports', 'committeeDecisions']) {
        const snap = await db.collection(name).where('applicationId', '==', applicationA).get();
        assert.strictEqual(snap.size, 1, `${name} should have one record`);
    }
});

test('Core sends no identity data to the AI', async () => {
    assert.strictEqual(lastAiRequest.schemaVersion, '1.0.0');
    assert.strictEqual(lastAiRequest.applicationId, applicationA);
    const sent = JSON.stringify(lastAiRequest);
    assert.ok(!sent.includes(borrowerA.uid));
    assert.ok(!sent.includes('borrowerId'));
    assert.ok(!sent.includes('@test.com'));
});

test('valuing the same application again gets 409', async () => {
    const res = await valuate(borrowerA, propertyA, { applicationId: applicationA });
    assert.strictEqual(res.status, 409);
});

//====================================================
// Stress test route (WEB-06, Core side)
//====================================================
function stress(user, applicationId, body) {
    return request(app).post(`/applications/${applicationId}/stress-test`).set(auth(user)).send(body);
}

async function countValuations(applicationId) {
    return (await db.collection('valuations').where('applicationId', '==', applicationId).get()).size;
}

test('borrower cannot run a stress test, gets 403', async () => {
    const res = await stress(borrowerA, applicationA, { scenarioApr: 6 });
    assert.strictEqual(res.status, 403);
});

test('broker not assigned to the application cannot run a stress test, gets 403', async () => {
    const otherBroker = await createUser('broker');
    const res = await stress(otherBroker, applicationA, { scenarioApr: 6 });
    assert.strictEqual(res.status, 403);
});

test('stress test without scenarioApr gets 400', async () => {
    const res = await stress(underwriter, applicationA, {});
    assert.strictEqual(res.status, 400);
});

test('stress test with a negative or huge scenarioApr gets 400', async () => {
    const negative = await stress(underwriter, applicationA, { scenarioApr: -1 });
    const huge = await stress(underwriter, applicationA, { scenarioApr: 99 });
    assert.strictEqual(negative.status, 400);
    assert.strictEqual(huge.status, 400);
});

test('stress test on an application that does not exist gets 404', async () => {
    const res = await stress(underwriter, 'nope', { scenarioApr: 6 });
    assert.strictEqual(res.status, 404);
});

test('underwriter runs a stress test and nothing is saved', async () => {
    const statusBefore = await statusOf(applicationA);
    const valuationsBefore = await countValuations(applicationA);

    const res = await stress(underwriter, applicationA, { scenarioApr: 6 });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.simulationOnly, true);
    assert.strictEqual(res.body.scenario.apr, 6);
    assert.strictEqual(res.body.applicationId, applicationA);

    assert.strictEqual(await statusOf(applicationA), statusBefore);
    assert.strictEqual(await countValuations(applicationA), valuationsBefore);
});

test('stress test sends the scenario rate and no identity data to the AI', async () => {
    assert.strictEqual(lastStressRequest.scenarioApr, 6);
    assert.strictEqual(lastStressRequest.schemaVersion, '1.0.0');
    const sent = JSON.stringify(lastStressRequest);
    assert.ok(!sent.includes(borrowerA.uid));
    assert.ok(!sent.includes('borrowerId'));
});

test('assigned broker can run a stress test', async () => {
    await db.collection('applications').doc(applicationA).update({ brokerId: broker.uid });
    const res = await stress(broker, applicationA, { scenarioApr: 5.5 });
    assert.strictEqual(res.status, 200);
});

test('stress test AI error gets 502', async () => {
    stressMode = 'fail';
    const res = await stress(underwriter, applicationA, { scenarioApr: 6 });
    stressMode = 'ok';
    assert.strictEqual(res.status, 502);
});

test('broken stress test response gets 502', async () => {
    stressMode = 'broken';
    const res = await stress(underwriter, applicationA, { scenarioApr: 6 });
    stressMode = 'ok';
    assert.strictEqual(res.status, 502);
});

test('stress test with the AI not running gets 502', async () => {
    process.env.AI_URL = 'http://127.0.0.1:1';
    const res = await stress(underwriter, applicationA, { scenarioApr: 6 });
    process.env.AI_URL = fakeAiUrl;
    assert.strictEqual(res.status, 502);
});