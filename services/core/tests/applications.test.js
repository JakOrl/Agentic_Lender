//=======================================
// Test file for checking if properties registers and applications work
//=======================================

require('dotenv').config();
require('./emulatorGuard');
const {test, before, after} = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../src/app');
const {db} = require('../src/firebase');

const AUTH_URL = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`;

const goodProperty = { county: 'Cork', sizeSqm: 95, bedrooms: 3, propertyType: 'house', berRating: 'B2', askingPrice: 300000 };
const goodApplication = { requestedAmount: 280000, termYears: 30, grossAnnualIncome: 65000, existingDebt: 400, deposit: 35000 };

let borrowerA, borrowerB, brokerA, brokerB, underwriter;
let brokerOrder;
let propertyA, propertyB, app1, app2;

async function createUser(role){
    const email = `${role}${Date.now()}${Math.floor(Math.random() * 10000)}@test.com`;
    // making sample profile
    const res = await fetch(AUTH_URL, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email, password: 'password123', returnSecureToken : true}),
    });

    const data = await res.json();
    if (role !== 'borrower'){
        await db.collection('users').doc(data.localId).set({
            userId: data.localId,
            role,
            email,
            createdAt: new Date().toISOString(),
        });
    }
    return {uid: data.localId, token: data.idToken, email}
}

function auth(user){
    return {Authorization: `Bearer ${user.token}`};
}

before(async () =>{
    const staff = await db.collection('users').where('role', 'in', ['broker', 'underwriter']).get();
    const batch = db.batch();
    staff.docs.forEach((doc) => batch.delete(doc.ref));
    batch.delete(db.collection('meta').doc('brokerAssignment'));
    await batch.commit();

    borrowerA = await createUser('borrower');
    borrowerB = await createUser('borrower');
    brokerA = await createUser('broker');
    brokerB = await createUser('broker');
    underwriter = await createUser('underwriter');

    brokerOrder = [brokerA, brokerB].sort((x, y) => (x.uid < y.uid ? -1 : 1));
});

after(async ()=>{
    await db.terminate();
});

//================================
// Test cases: No comments, self explanatory
//================================
test('borrower creates a property and gets 201', async () => {
    const res = await request(app).post('/properties').set(auth(borrowerA)).send(goodProperty);
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.borrowerId, borrowerA.uid);
    assert.ok(res.body.propertyId);
    propertyA = res.body.propertyId;

    const resB = await request(app).post('/properties').set(auth(borrowerB)).send(goodProperty);
    assert.strictEqual(resB.status, 201);
    propertyB = resB.body.propertyId;
});

test('property with a bad BER rating gets 400', async () => {
    const res = await request(app).post('/properties').set(auth(borrowerA)).send({ ...goodProperty, berRating: 'Z9' });
    assert.strictEqual(res.status, 400);
});

test('broker cannot create a property, gets 403', async () => {
    const res = await request(app).post('/properties').set(auth(brokerA)).send(goodProperty);
    assert.strictEqual(res.status, 403);
});

test('borrower creates an application and gets 201 Applied', async () => {
    const res = await request(app).post('/applications').set(auth(borrowerA)).send({ ...goodApplication, propertyId: propertyA });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.status, 'Applied');
    assert.ok(res.body.applicationId);
    assert.ok(res.body.createdAt.endsWith('Z'));
    assert.ok(!isNaN(Date.parse(res.body.createdAt)));
    app1 = res.body.applicationId;
});

test('application with missing fields gets 400', async () => {
    const res = await request(app).post('/applications').set(auth(borrowerA)).send({ propertyId: propertyA, requestedAmount: 280000 });
    assert.strictEqual(res.status, 400);
});

test('application for a property that does not exist gets 404', async () => {
    const res = await request(app).post('/applications').set(auth(borrowerA)).send({ ...goodApplication, propertyId: 'nope' });
    assert.strictEqual(res.status, 404);
});

test('application on another borrower\'s property gets 403', async () => {
    const res = await request(app).post('/applications').set(auth(borrowerA)).send({ ...goodApplication, propertyId: propertyB });
    assert.strictEqual(res.status, 403);
});

test('broker cannot create an application, gets 403', async () => {
    const res = await request(app).post('/applications').set(auth(brokerA)).send({ ...goodApplication, propertyId: propertyA });
    assert.strictEqual(res.status, 403);
});

test('brokers are assigned round robin', async () => {
    const res = await request(app).post('/applications').set(auth(borrowerB)).send({ ...goodApplication, propertyId: propertyB });
    assert.strictEqual(res.status, 201);
    app2 = res.body.applicationId;

    const first = (await db.collection('applications').doc(app1).get()).data();
    const second = (await db.collection('applications').doc(app2).get()).data();
    assert.strictEqual(first.brokerId, brokerOrder[0].uid);
    assert.strictEqual(second.brokerId, brokerOrder[1].uid);
});

test('owner borrower can read their application', async () => {
    const res = await request(app).get(`/applications/${app1}`).set(auth(borrowerA));
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.applicationId, app1);
    assert.strictEqual(res.body.borrowerId, borrowerA.uid);
    assert.strictEqual(res.body.propertyId, propertyA);
    assert.strictEqual(res.body.underwriterId, null);
    assert.strictEqual(res.body.status, 'Applied');
});

test('another borrower cannot read the application, gets 403', async () => {
    const res = await request(app).get(`/applications/${app1}`).set(auth(borrowerB));
    assert.strictEqual(res.status, 403);
});

test('assigned broker can read the application', async () => {
    const res = await request(app).get(`/applications/${app1}`).set(auth(brokerOrder[0]));
    assert.strictEqual(res.status, 200);
});

test('unassigned broker cannot read the application, gets 403', async () => {
    const res = await request(app).get(`/applications/${app1}`).set(auth(brokerOrder[1]));
    assert.strictEqual(res.status, 403);
});

test('underwriter can read any application', async () => {
    const res1 = await request(app).get(`/applications/${app1}`).set(auth(underwriter));
    const res2 = await request(app).get(`/applications/${app2}`).set(auth(underwriter));
    assert.strictEqual(res1.status, 200);
    assert.strictEqual(res2.status, 200);
});

test('application that does not exist gets 404', async () => {
    const res = await request(app).get('/applications/nope').set(auth(underwriter));
    assert.strictEqual(res.status, 404);
});

test('owner borrower can read their property', async () => {
    const res = await request(app).get(`/properties/${propertyA}`).set(auth(borrowerA));
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.county, 'Cork');
});

test('another borrower cannot read the property, gets 403', async () => {
    const res = await request(app).get(`/properties/${propertyA}`).set(auth(borrowerB));
    assert.strictEqual(res.status, 403);
});

test('assigned broker can read the property', async () => {
    const res = await request(app).get(`/properties/${propertyA}`).set(auth(brokerOrder[0]));
    assert.strictEqual(res.status, 200);
});

test('unassigned broker cannot read the property, gets 403', async () => {
    const res = await request(app).get(`/properties/${propertyA}`).set(auth(brokerOrder[1]));
    assert.strictEqual(res.status, 403);
});

test('underwriter can read any property', async () => {
    const res = await request(app).get(`/properties/${propertyB}`).set(auth(underwriter));
    assert.strictEqual(res.status, 200);
});

test('property that does not exist gets 404', async () => {
    const res = await request(app).get('/properties/nope').set(auth(underwriter));
    assert.strictEqual(res.status, 404);
});

function ids(res) {
    return res.body.applications.map((a) => a.applicationId);
}

test('list without a token gets 401', async () => {
    const res = await request(app).get('/applications');
    assert.strictEqual(res.status, 401);
});

test('borrower list only shows their own applications', async () => {
    const res = await request(app).get('/applications').set(auth(borrowerA));
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(ids(res), [app1]);
});

test('broker list only shows applications assigned to them', async () => {
    const resA = await request(app).get('/applications').set(auth(brokerOrder[0]));
    const resB = await request(app).get('/applications').set(auth(brokerOrder[1]));
    assert.strictEqual(resA.status, 200);
    assert.deepStrictEqual(ids(resA), [app1]);
    assert.deepStrictEqual(ids(resB), [app2]);
});

test('underwriter list shows all applications', async () => {
    const res = await request(app).get('/applications').set(auth(underwriter));
    assert.strictEqual(res.status, 200);
    assert.ok(ids(res).includes(app1));
    assert.ok(ids(res).includes(app2));
});

test('list items have the summary fields', async () => {
    const res = await request(app).get('/applications').set(auth(borrowerA));
    const item = res.body.applications[0];
    assert.strictEqual(item.status, 'Applied');
    assert.strictEqual(item.requestedAmount, 280000);
    assert.ok(item.createdAt.endsWith('Z'));
});

test('underwriter can filter the list by status', async () => {
    const applied = await request(app).get('/applications?status=Applied').set(auth(underwriter));
    const funded = await request(app).get('/applications?status=Funded').set(auth(underwriter));
    assert.ok(ids(applied).includes(app1));
    assert.ok(!ids(funded).includes(app1));
});

test('invalid status filter gets 400', async () => {
    const res = await request(app).get('/applications?status=Nope').set(auth(underwriter));
    assert.strictEqual(res.status, 400);
});

const RESULT_ROUTES = ['valuation', 'agent-report', 'decision'];

test('save AI results for the first application', async () => {
    await db.collection('valuations').doc().set({ valuationId: 'v_test', applicationId: app1, propertyId: propertyA, estimatedValue: 295000, confidenceRange: [280000, 310000], modelVersion: 'test' });
    await db.collection('agentReports').doc().set({ reportId: 'r_test', applicationId: app1, affordability: {}, valuation: {}, marketResearcher: {}, underwritingStrategist: {} });
    await db.collection('committeeDecisions').doc().set({ decisionId: 'd_test', applicationId: app1, decision: 'Conditionally_Approve', conditions: [], humanReviewRequired: true });
});

for (const route of RESULT_ROUTES) {
    test(`owner borrower can read the ${route}`, async () => {
        const res = await request(app).get(`/applications/${app1}/${route}`).set(auth(borrowerA));
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.body.applicationId, app1);
    });

    test(`assigned broker can read the ${route}`, async () => {
        const res = await request(app).get(`/applications/${app1}/${route}`).set(auth(brokerOrder[0]));
        assert.strictEqual(res.status, 200);
    });

    test(`underwriter can read the ${route}`, async () => {
        const res = await request(app).get(`/applications/${app1}/${route}`).set(auth(underwriter));
        assert.strictEqual(res.status, 200);
    });

    test(`another borrower cannot read the ${route}, gets 403`, async () => {
        const res = await request(app).get(`/applications/${app1}/${route}`).set(auth(borrowerB));
        assert.strictEqual(res.status, 403);
    });

    test(`unassigned broker cannot read the ${route}, gets 403`, async () => {
        const res = await request(app).get(`/applications/${app1}/${route}`).set(auth(brokerOrder[1]));
        assert.strictEqual(res.status, 403);
    });

    test(`${route} for an application not valued yet gets 404`, async () => {
        const res = await request(app).get(`/applications/${app2}/${route}`).set(auth(underwriter));
        assert.strictEqual(res.status, 404);
    });

    test(`${route} for an application that does not exist gets 404`, async () => {
        const res = await request(app).get(`/applications/nope/${route}`).set(auth(underwriter));
        assert.strictEqual(res.status, 404);
    });
}

async function deliberatedApplication() {
    const res = await request(app).post('/applications').set(auth(borrowerA)).send({ ...goodApplication, propertyId: propertyA });
    await db.collection('applications').doc(res.body.applicationId).update({ status: 'AI_Deliberated' });
    return res.body.applicationId;
}

function decide(user, applicationId, body) {
    return request(app).post(`/applications/${applicationId}/underwriter-decision`).set(auth(user)).send(body);
}

test('broker cannot make a decision, gets 403', async () => {
    const id = await deliberatedApplication();
    const res = await decide(brokerOrder[0], id, { decision: 'Underwriter_Approved' });
    assert.strictEqual(res.status, 403);
});

test('borrower cannot make a decision, gets 403', async () => {
    const id = await deliberatedApplication();
    const res = await decide(borrowerA, id, { decision: 'Underwriter_Approved' });
    assert.strictEqual(res.status, 403);
});

test('invalid decision gets 400', async () => {
    const id = await deliberatedApplication();
    const res = await decide(underwriter, id, { decision: 'Funded' });
    assert.strictEqual(res.status, 400);
});

test('declining without notes gets 400', async () => {
    const id = await deliberatedApplication();
    const res = await decide(underwriter, id, { decision: 'Declined' });
    assert.strictEqual(res.status, 400);
});

test('deciding on an application that is still Applied gets 409', async () => {
    const res = await decide(underwriter, app2, { decision: 'Underwriter_Approved' });
    assert.strictEqual(res.status, 409);
});

test('deciding on an application that does not exist gets 404', async () => {
    const res = await decide(underwriter, 'nope', { decision: 'Underwriter_Approved' });
    assert.strictEqual(res.status, 404);
});

test('underwriter approves an AI_Deliberated application', async () => {
    const id = await deliberatedApplication();
    const res = await decide(underwriter, id, { decision: 'Underwriter_Approved', notes: 'Looks good', greenProofConfirmed: true });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'Underwriter_Approved');

    const saved = (await db.collection('applications').doc(id).get()).data();
    assert.strictEqual(saved.underwriterId, underwriter.uid);
    assert.strictEqual(saved.underwriterNotes, 'Looks good');
    assert.strictEqual(saved.greenProofConfirmed, true);
});

test('deciding twice gets 409', async () => {
    const id = await deliberatedApplication();
    await decide(underwriter, id, { decision: 'Underwriter_Approved' });
    const res = await decide(underwriter, id, { decision: 'Declined', notes: 'Changed my mind' });
    assert.strictEqual(res.status, 409);
});

test('underwriter declines with notes', async () => {
    const id = await deliberatedApplication();
    const res = await decide(underwriter, id, { decision: 'Declined', notes: 'Income too low' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'Declined');
});

test('property with an infinite size gets 400', async () => {
    const raw = '{"county":"Cork","sizeSqm":1e400,"bedrooms":3,"propertyType":"house","berRating":"B2","askingPrice":300000}';
    const res = await request(app).post('/properties').set(auth(borrowerA)).set('Content-Type', 'application/json').send(raw);
    assert.strictEqual(res.status, 400);
});

test('application with an infinite amount gets 400', async () => {
    const raw = `{"propertyId":"${propertyA}","requestedAmount":1e400,"termYears":30,"grossAnnualIncome":65000,"existingDebt":400,"deposit":35000}`;
    const res = await request(app).post('/applications').set(auth(borrowerA)).set('Content-Type', 'application/json').send(raw);
    assert.strictEqual(res.status, 400);
});

//====================================================
// BER certificate reference on properties (GRN-02, Core side)
//====================================================
test('property with a BER certificate reference saves and returns it', async () => {
    const res = await request(app).post('/properties').set(auth(borrowerA)).send({ ...goodProperty, berCertificateRef: 'BER102345678' });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.berCertificateRef, 'BER102345678');
    const saved = (await db.collection('properties').doc(res.body.propertyId).get()).data();
    assert.strictEqual(saved.berCertificateRef, 'BER102345678');
});

test('property without a certificate reference stores null', async () => {
    const res = await request(app).post('/properties').set(auth(borrowerA)).send(goodProperty);
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.berCertificateRef, null);
});

test('invalid BER certificate reference gets 400', async () => {
    const res = await request(app).post('/properties').set(auth(borrowerA)).send({ ...goodProperty, berCertificateRef: 'not valid!' });
    assert.strictEqual(res.status, 400);
});

//====================================================
// GRN-04: green discount applied at approval
//====================================================
async function greenApplication({ berRating, berCertificateRef, eligible }) {
    const property = await request(app).post('/properties').set(auth(borrowerA)).send({ ...goodProperty, berRating, berCertificateRef });
    const application = await request(app).post('/applications').set(auth(borrowerA)).send({ ...goodApplication, propertyId: property.body.propertyId });
    const id = application.body.applicationId;
    await db.collection('applications').doc(id).update({ status: 'AI_Deliberated' });
    await db.collection('agentReports').doc().set({
        reportId: `r_${id}`,
        applicationId: id,
        affordability: {},
        valuation: {},
        marketResearcher: {},
        underwritingStrategist: { greenMortgageEligibleProvisional: eligible, baselineApr: 4.0, proposedGreenDiscountBasisPoints: eligible ? 25 : 0 },
    });
    return id;
}

test('approving an eligible application with a certificate and confirmed proof applies the discount', async () => {
    const id = await greenApplication({ berRating: 'A2', berCertificateRef: 'BER102345678', eligible: true });
    const res = await decide(underwriter, id, { decision: 'Underwriter_Approved', greenProofConfirmed: true });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.finalApr, 3.75);
    assert.strictEqual(res.body.discountBasisPoints, 25);
    assert.strictEqual(res.body.greenDiscountReason, 'applied');

    const saved = (await db.collection('applications').doc(id).get()).data();
    assert.strictEqual(saved.baseApr, 4.0);
    assert.strictEqual(saved.finalApr, 3.75);
});

test('approving without confirming the BER proof gives no discount', async () => {
    const id = await greenApplication({ berRating: 'A2', berCertificateRef: 'BER102345678', eligible: true });
    const res = await decide(underwriter, id, { decision: 'Underwriter_Approved', greenProofConfirmed: false });
    assert.strictEqual(res.body.finalApr, 4.0);
    assert.strictEqual(res.body.greenDiscountReason, 'not_confirmed');
});

test('approving an eligible property with no certificate gives no discount', async () => {
    const id = await greenApplication({ berRating: 'A2', berCertificateRef: null, eligible: true });
    const res = await decide(underwriter, id, { decision: 'Underwriter_Approved', greenProofConfirmed: true });
    assert.strictEqual(res.body.finalApr, 4.0);
    assert.strictEqual(res.body.greenDiscountReason, 'no_certificate');
});

test('approving a property outside the BER cut-off gives no discount', async () => {
    const id = await greenApplication({ berRating: 'C1', berCertificateRef: 'BER102345678', eligible: false });
    const res = await decide(underwriter, id, { decision: 'Underwriter_Approved', greenProofConfirmed: true });
    assert.strictEqual(res.body.finalApr, 4.0);
    assert.strictEqual(res.body.greenDiscountReason, 'ber_not_eligible');
});

test('declining stores no APR', async () => {
    const id = await greenApplication({ berRating: 'A2', berCertificateRef: 'BER102345678', eligible: true });
    const res = await decide(underwriter, id, { decision: 'Declined', notes: 'Income too low', greenProofConfirmed: true });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.finalApr, undefined);
    const saved = (await db.collection('applications').doc(id).get()).data();
    assert.strictEqual(saved.finalApr, undefined);
});

test('approving the same application again gets 409 and keeps the first APR', async () => {
    const id = await greenApplication({ berRating: 'A2', berCertificateRef: 'BER102345678', eligible: true });
    await decide(underwriter, id, { decision: 'Underwriter_Approved', greenProofConfirmed: true });
    const res = await decide(underwriter, id, { decision: 'Underwriter_Approved', greenProofConfirmed: false });
    assert.strictEqual(res.status, 409);
    const saved = (await db.collection('applications').doc(id).get()).data();
    assert.strictEqual(saved.finalApr, 3.75);
    assert.strictEqual(saved.discountBasisPoints, 25);
    assert.strictEqual(saved.greenDiscountReason, 'applied');
});
