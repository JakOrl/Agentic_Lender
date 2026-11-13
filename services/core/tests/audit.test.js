//====================================================
// COR-06 unit tests: audit hash
// No Firebase needed, these run without the emulators
//====================================================

const {test} = require('node:test');
const assert = require('node:assert');
const {canonicalJson, buildAuditPayload, sha256Hex} = require('../src/audit');

const application = {
    borrowerId: 'b1', propertyId: 'p1', requestedAmount: 400000, termYears: 35, deposit: 80000,
    underwriterId: 'u1', underwriterNotes: 'ok', decidedAt: '2026-11-11T10:00:00.000Z',
    baseApr: 4, discountBasisPoints: 25, finalApr: 3.75, greenDiscountReason: 'applied',
};

test('canonical JSON sorts keys at every level', () => {
    assert.strictEqual(canonicalJson({b: 1, a: {d: 2, c: [3, {f: 4, e: 5}]}}), '{"a":{"c":[3,{"e":5,"f":4}],"d":2},"b":1}');
});

test('the same data in a different key order gives the same hash', () => {
    assert.strictEqual(sha256Hex({a: 1, b: 2}), sha256Hex({b: 2, a: 1}));
});

test('the hash is 64 hex characters', () => {
    assert.match(sha256Hex({a: 1}), /^[0-9a-f]{64}$/);
});

test('changing the final APR changes the hash', () => {
    const original = sha256Hex(buildAuditPayload({applicationId: 'app1', application, valuation: null, decision: null}));
    const changed = sha256Hex(buildAuditPayload({applicationId: 'app1', application: {...application, finalApr: 4}, valuation: null, decision: null}));
    assert.notStrictEqual(original, changed);
});

test('changing the AI valuation changes the hash', () => {
    const valuation = {valuationId: 'v1', estimatedValue: 295000, confidenceRange: [280000, 310000], modelVersion: 'm1'};
    const original = sha256Hex(buildAuditPayload({applicationId: 'app1', application, valuation, decision: null}));
    const changed = sha256Hex(buildAuditPayload({applicationId: 'app1', application, valuation: {...valuation, estimatedValue: 500000}, decision: null}));
    assert.notStrictEqual(original, changed);
});

test('the audit payload includes the decision, APR and AI results', () => {
    const payload = buildAuditPayload({
        applicationId: 'app1',
        application,
        valuation: {valuationId: 'v1', estimatedValue: 295000, confidenceRange: [280000, 310000], modelVersion: 'm1'},
        decision: {decisionId: 'd1', decision: 'Conditionally_Approve', reasoningSummary: 's', conditions: []},
    });
    assert.strictEqual(payload.finalApr, 3.75);
    assert.strictEqual(payload.underwriterId, 'u1');
    assert.strictEqual(payload.valuation.estimatedValue, 295000);
    assert.strictEqual(payload.committeeDecision.decision, 'Conditionally_Approve');
});
