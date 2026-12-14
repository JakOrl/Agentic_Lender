//====================================================
// COR-06 tests: minting a loan note
// Uses a fake ledger, so Hardhat doesn't need to be running.
// The real contract is tested in blockchain/test with npx hardhat test.
//====================================================

require('dotenv').config();
require('./emulatorGuard');
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../src/app');
const { db } = require('../src/firebase');
const ledger = require('../src/ledger');

const AUTH_URL = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`;

const goodProperty = { county: 'Dublin', sizeSqm: 120, bedrooms: 4, propertyType: 'house', berRating: 'A2', askingPrice: 480000, berCertificateRef: 'BER102345678' };
const goodApplication = { requestedAmount: 400000, termYears: 35, grossAnnualIncome: 110000, existingDebt: 0, deposit: 80000 };

const realMint = ledger.mintLoanNote;
const realReadAuditHash = ledger.readAuditHash;
const chainOverrides = new Map();
let ledgerMode, ledgerCalls;
let borrower, otherBorrower, underwriter, broker;
let propertyId;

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

function mint(user, applicationId) {
    return request(app).post(`/applications/${applicationId}/mint`).set(auth(user)).send({});
}

//====================================================
// An application ready to mint: approved with a 3.75% final APR,
// with the AI results it was based on
//====================================================
async function approvedApplication(extra = {}) {
    const res = await request(app).post('/applications').set(auth(borrower)).send({ ...goodApplication, propertyId });
    const id = res.body.applicationId;
    await db.collection('applications').doc(id).update({
        status: 'Underwriter_Approved',
        underwriterId: underwriter.uid,
        underwriterNotes: 'Approved',
        decidedAt: new Date().toISOString(),
        baseApr: 4,
        discountBasisPoints: 25,
        finalApr: 3.75,
        greenDiscountReason: 'applied',
        ...extra,
    });
    await db.collection('valuations').doc().set({ valuationId: `v_${id}`, applicationId: id, estimatedValue: 470000, confidenceRange: [190000, 750000], modelVersion: 'test' });
    await db.collection('committeeDecisions').doc().set({ decisionId: `d_${id}`, applicationId: id, decision: 'Conditionally_Approve', reasoningSummary: 'test', conditions: [] });
    return id;
}

async function statusOf(applicationId) {
    return (await db.collection('applications').doc(applicationId).get()).data().status;
}

before(async () => {
    ledgerMode = 'ok';
    ledgerCalls = [];
    ledger.mintLoanNote = async (args) => {
        ledgerCalls.push(args);
        if (ledgerMode === 'down') {
            throw new Error('connect ECONNREFUSED 127.0.0.1:8545');
        }
        if (ledgerMode === 'duplicate') {
            const err = new Error('A loan note already exists on the ledger for this application');
            err.status = 409;
            throw err;
        }
        return {
            tokenId: String(ledgerCalls.length),
            blockchainTxId: `0xtx${ledgerCalls.length}`,
            applicationKey: '0xkey',
            contractAddress: '0xcontract',
        };
    };
    ledger.readAuditHash = async (applicationId) => {
        if (ledgerMode === 'down') {
            throw new Error('connect ECONNREFUSED 127.0.0.1:8545');
        }
        if (chainOverrides.has(applicationId)) {
            return chainOverrides.get(applicationId);
        }
        const call = [...ledgerCalls].reverse().find((c) => c.applicationId === applicationId);
        return call ? call.auditHash.slice(2) : null;
    };

    borrower = await createUser('borrower');
    otherBorrower = await createUser('borrower');
    underwriter = await createUser('underwriter');
    broker = await createUser('broker');
    propertyId = (await request(app).post('/properties').set(auth(borrower)).send(goodProperty)).body.propertyId;
});

after(async () => {
    ledger.mintLoanNote = realMint;
    ledger.readAuditHash = realReadAuditHash;
    await db.terminate();
});

test('broker cannot mint, gets 403', async () => {
    const id = await approvedApplication();
    const res = await mint(broker, id);
    assert.strictEqual(res.status, 403);
});

test('borrower cannot mint, gets 403', async () => {
    const id = await approvedApplication();
    const res = await mint(borrower, id);
    assert.strictEqual(res.status, 403);
});

test('minting an application that does not exist gets 404', async () => {
    const res = await mint(underwriter, 'nope');
    assert.strictEqual(res.status, 404);
});

test('minting an application that is not approved gets 409', async () => {
    const res = await request(app).post('/applications').set(auth(borrower)).send({ ...goodApplication, propertyId });
    const mintRes = await mint(underwriter, res.body.applicationId);
    assert.strictEqual(mintRes.status, 409);
});

test('minting an approved application with no final APR gets 409', async () => {
    const id = await approvedApplication({ finalApr: null });
    const res = await mint(underwriter, id);
    assert.strictEqual(res.status, 409);
});

test('ledger down gets 502, nothing saved, status stays Underwriter_Approved', async () => {
    const id = await approvedApplication();
    ledgerMode = 'down';
    const res = await mint(underwriter, id);
    ledgerMode = 'ok';
    assert.strictEqual(res.status, 502);
    assert.strictEqual(await statusOf(id), 'Underwriter_Approved');
    assert.strictEqual((await db.collection('loanNotes').doc(id).get()).exists, false);
});

test('ledger reporting the note already exists gets 409', async () => {
    const id = await approvedApplication();
    ledgerMode = 'duplicate';
    const res = await mint(underwriter, id);
    ledgerMode = 'ok';
    assert.strictEqual(res.status, 409);
    assert.strictEqual(await statusOf(id), 'Underwriter_Approved');
});

test('ledger not configured gets 502', async () => {
    const id = await approvedApplication();
    const saved = { url: process.env.LEDGER_RPC_URL, address: process.env.LOAN_NOTE_ADDRESS, key: process.env.LEDGER_PRIVATE_KEY };
    delete process.env.LOAN_NOTE_ADDRESS;
    ledger.mintLoanNote = realMint;
    try {
        const res = await mint(underwriter, id);
        assert.strictEqual(res.status, 502);
        assert.strictEqual(await statusOf(id), 'Underwriter_Approved');
    } finally {
        if (saved.address !== undefined) {
            process.env.LOAN_NOTE_ADDRESS = saved.address;
        }
        ledger.mintLoanNote = async (args) => {
            ledgerCalls.push(args);
            return { tokenId: String(ledgerCalls.length), blockchainTxId: `0xtx${ledgerCalls.length}`, applicationKey: '0xkey', contractAddress: '0xcontract' };
        };
    }
});

let mintedId;

test('underwriter mints an approved application', async () => {
    mintedId = await approvedApplication();
    const callsBefore = ledgerCalls.length;
    const res = await mint(underwriter, mintedId);
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.status, 'Funded');
    assert.strictEqual(res.body.loanNoteId, mintedId);
    assert.strictEqual(res.body.apr, 3.75);
    assert.match(res.body.sha256Hash, /^[0-9a-f]{64}$/);

    const call = ledgerCalls[callsBefore];
    assert.strictEqual(call.applicationId, mintedId);
    assert.strictEqual(call.principalCents, 40000000);
    assert.strictEqual(call.aprBasisPoints, 375);
    assert.strictEqual(call.termYears, 35);
    assert.strictEqual(call.auditHash, `0x${res.body.sha256Hash}`);
});

test('minting saves the LoanNote and AuditRecord and moves to Funded', async () => {
    assert.strictEqual(await statusOf(mintedId), 'Funded');

    const note = (await db.collection('loanNotes').doc(mintedId).get()).data();
    assert.strictEqual(note.apr, 3.75);
    assert.strictEqual(note.aprBasisPoints, 375);
    assert.strictEqual(note.principalCents, 40000000);
    assert.strictEqual(note.greenDiscountReason, 'applied');
    assert.ok(note.tokenId);

    const audit = (await db.collection('auditRecords').doc(mintedId).get()).data();
    assert.strictEqual(audit.sha256Hash, note.sha256Hash);
    assert.strictEqual(audit.blockchainTxId, note.blockchainTxId);
    assert.strictEqual(audit.hashedPayload.finalApr, 3.75);
});

test('minting the same application again gets 409 and does not call the ledger', async () => {
    const callsBefore = ledgerCalls.length;
    const res = await mint(underwriter, mintedId);
    assert.strictEqual(res.status, 409);
    assert.strictEqual(ledgerCalls.length, callsBefore);
});

test('owner borrower can read the loan note', async () => {
    const res = await request(app).get(`/applications/${mintedId}/loan-note`).set(auth(borrower));
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.apr, 3.75);
});

test('underwriter can read the loan note', async () => {
    const res = await request(app).get(`/applications/${mintedId}/loan-note`).set(auth(underwriter));
    assert.strictEqual(res.status, 200);
});

test('another borrower cannot read the loan note, gets 403', async () => {
    const res = await request(app).get(`/applications/${mintedId}/loan-note`).set(auth(otherBorrower));
    assert.strictEqual(res.status, 403);
});

test('loan note for an application not minted yet gets 404', async () => {
    const id = await approvedApplication();
    const res = await request(app).get(`/applications/${id}/loan-note`).set(auth(underwriter));
    assert.strictEqual(res.status, 404);
});

//====================================================
// GRN-06: an approval with no discount mints at the base APR
//====================================================
test('an application with no green discount mints at the base APR', async () => {
    const id = await approvedApplication({ discountBasisPoints: 0, finalApr: 4, greenDiscountReason: 'not_confirmed' });
    const callsBefore = ledgerCalls.length;
    const res = await mint(underwriter, id);
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.apr, 4);
    assert.strictEqual(ledgerCalls[callsBefore].aprBasisPoints, 400);

    const note = (await db.collection('loanNotes').doc(id).get()).data();
    assert.strictEqual(note.discountBasisPoints, 0);
    assert.strictEqual(note.greenDiscountReason, 'not_confirmed');
});

//====================================================
// COR-07 tests: checking a minted loan against its blockchain hash
//====================================================
async function mintedApplication() {
    const id = await approvedApplication();
    ledgerMode = 'ok';
    await mint(underwriter, id);
    return id;
}

function verify(user, applicationId) {
    return request(app).get(`/applications/${applicationId}/audit/verify`).set(auth(user));
}

test('an untouched minted application matches', async () => {
    const id = await mintedApplication();
    const res = await verify(underwriter, id);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.match, true);
    assert.strictEqual(res.body.recordMatch, true);
    assert.strictEqual(res.body.chainMatch, true);
    assert.strictEqual(res.body.recomputedHash, res.body.chainHash);
    assert.deepStrictEqual(res.body.changedFields, []);
});

test('owner borrower can check their own loan', async () => {
    const id = await mintedApplication();
    const res = await verify(borrower, id);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.match, true);
});

test('changing the APR in Firestore after minting is reported as a mismatch', async () => {
    const id = await mintedApplication();
    await db.collection('applications').doc(id).update({ finalApr: 3.5 });
    const res = await verify(underwriter, id);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.match, false);
    assert.strictEqual(res.body.recordMatch, false);
    assert.strictEqual(res.body.chainMatch, true);
    assert.deepStrictEqual(res.body.changedFields, ['finalApr']);
});

test('changing the saved audit hash is caught by the blockchain', async () => {
    const id = await mintedApplication();
    await db.collection('auditRecords').doc(id).update({ sha256Hash: 'f'.repeat(64) });
    const res = await verify(underwriter, id);
    assert.strictEqual(res.body.match, false);
    assert.strictEqual(res.body.recordMatch, false);
    assert.strictEqual(res.body.chainMatch, false);
});

test('a note missing from the blockchain is reported as a mismatch', async () => {
    const id = await mintedApplication();
    chainOverrides.set(id, null);
    const res = await verify(underwriter, id);
    chainOverrides.delete(id);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.match, false);
    assert.strictEqual(res.body.chainMatch, false);
    assert.strictEqual(res.body.chainHash, null);
});

test('ledger down while checking gets 502', async () => {
    const id = await mintedApplication();
    ledgerMode = 'down';
    const res = await verify(underwriter, id);
    ledgerMode = 'ok';
    assert.strictEqual(res.status, 502);
});

test('checking an application not minted yet gets 404', async () => {
    const id = await approvedApplication();
    const res = await verify(underwriter, id);
    assert.strictEqual(res.status, 404);
});

test('another borrower cannot check the loan, gets 403', async () => {
    const id = await mintedApplication();
    const res = await verify(otherBorrower, id);
    assert.strictEqual(res.status, 403);
});

//====================================================
// KF-03 tests: closing a funded loan
//====================================================
function closeLoan(user, applicationId, body) {
    return request(app).post(`/applications/${applicationId}/close`).set(auth(user)).send(body);
}

test('underwriter closes a funded loan as repaid', async () => {
    const id = await mintedApplication();
    const res = await closeLoan(underwriter, id, { reason: 'repaid' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'Closed');
    assert.strictEqual(await statusOf(id), 'Closed');

    const saved = (await db.collection('applications').doc(id).get()).data();
    assert.strictEqual(saved.closeReason, 'repaid');
    assert.strictEqual(saved.closedBy, underwriter.uid);
    assert.strictEqual(saved.closeNotes, null);
    assert.ok(saved.closedAt);

    const note = (await db.collection('loanNotes').doc(id).get()).data();
    assert.strictEqual(note.status, 'Closed');
});

test('a closed loan still matches the blockchain', async () => {
    const id = await mintedApplication();
    await closeLoan(underwriter, id, { reason: 'repaid' });
    const res = await verify(underwriter, id);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.match, true);
});

test('closing with reason other saves the trimmed notes', async () => {
    const id = await mintedApplication();
    const res = await closeLoan(underwriter, id, { reason: 'other', notes: '  Sold the property  ' });
    assert.strictEqual(res.status, 200);
    const saved = (await db.collection('applications').doc(id).get()).data();
    assert.strictEqual(saved.closeNotes, 'Sold the property');
});

test('closing a loan twice gets 409', async () => {
    const id = await mintedApplication();
    await closeLoan(underwriter, id, { reason: 'repaid' });
    const res = await closeLoan(underwriter, id, { reason: 'repaid' });
    assert.strictEqual(res.status, 409);
});

test('closing a loan that is not funded gets 409', async () => {
    const id = await approvedApplication();
    const res = await closeLoan(underwriter, id, { reason: 'repaid' });
    assert.strictEqual(res.status, 409);
    assert.strictEqual(await statusOf(id), 'Underwriter_Approved');
});

test('reason other without notes gets 400', async () => {
    const id = await mintedApplication();
    const res = await closeLoan(underwriter, id, { reason: 'other' });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(await statusOf(id), 'Funded');
});

test('an unknown reason gets 400', async () => {
    const id = await mintedApplication();
    const res = await closeLoan(underwriter, id, { reason: 'bored' });
    assert.strictEqual(res.status, 400);
});

test('a broker cannot close a loan, gets 403', async () => {
    const id = await mintedApplication();
    const res = await closeLoan(broker, id, { reason: 'repaid' });
    assert.strictEqual(res.status, 403);
});

test('a borrower cannot close their own loan, gets 403', async () => {
    const id = await mintedApplication();
    const res = await closeLoan(borrower, id, { reason: 'repaid' });
    assert.strictEqual(res.status, 403);
});

test('closing an application that does not exist gets 404', async () => {
    const res = await closeLoan(underwriter, 'no_such_application', { reason: 'repaid' });
    assert.strictEqual(res.status, 404);
});