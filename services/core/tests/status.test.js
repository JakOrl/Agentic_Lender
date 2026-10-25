
//===============================================
// Test cases for the transition permissions
//===============================================


const { test } = require('node:test');
const assert = require('node:assert');
const { STATUSES, canTransition, assertTransition } = require('../src/status');

const ALLOWED = [
    ['Applied', 'AI_Deliberated'],
    ['AI_Deliberated', 'Underwriter_Approved'],
    ['AI_Deliberated', 'Declined'],
    ['Underwriter_Approved', 'Funded'],
    ['Funded', 'Closed'],
];

const FORBIDDEN = [
    ['Applied', 'Funded'],
    ['Applied', 'Underwriter_Approved'],
    ['Applied', 'Declined'],
    ['AI_Deliberated', 'Applied'],
    ['AI_Deliberated', 'Funded'],
    ['Underwriter_Approved', 'Declined'],
    ['Funded', 'Applied'],
    ['Applied', 'Applied'],
];

test('there are exactly six statuses', () => {
    assert.deepStrictEqual(STATUSES, ['Applied', 'AI_Deliberated', 'Underwriter_Approved', 'Funded', 'Closed', 'Declined']);
});

for (const [from, to] of ALLOWED) {
    test(`allows ${from} to ${to}`, () => {
        assert.strictEqual(canTransition(from, to), true);
        assert.doesNotThrow(() => assertTransition(from, to));
    });
}

for (const [from, to] of FORBIDDEN) {
    test(`blocks ${from} to ${to}`, () => {
        assert.strictEqual(canTransition(from, to), false);
    });
}

test('Closed and Declined are terminal', () => {
    for (const terminal of ['Closed', 'Declined']) {
        for (const to of STATUSES) {
            assert.strictEqual(canTransition(terminal, to), false);
        }
    }
});

test('unknown statuses are blocked', () => {
    assert.strictEqual(canTransition('Nope', 'Applied'), false);
    assert.strictEqual(canTransition('Applied', 'Nope'), false);
});

test('assertTransition throws a 409 for a forbidden change', () => {
    assert.throws(() => assertTransition('Applied', 'Funded'), (err) => err.status === 409);
});