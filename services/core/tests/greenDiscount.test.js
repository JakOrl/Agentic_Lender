//====================================================
// GRN-04 unit tests: Green Mortgage discount rules
// No Firebase needed, these run without the emulators
//====================================================

const {test} = require('node:test');
const assert = require('node:assert');
const {calculateGreenDiscount} = require('../src/greenDiscount');

const eligibleStrategist = {greenMortgageEligibleProvisional: true, baselineApr: 4.0, proposedGreenDiscountBasisPoints: 25};
const ineligibleStrategist = {greenMortgageEligibleProvisional: false, baselineApr: 4.0, proposedGreenDiscountBasisPoints: 0};
const greenProperty = {berRating: 'A2', berCertificateRef: 'BER102345678'};

test('eligible, certificate and confirmed gets the 0.25 point discount', () => {
    const result = calculateGreenDiscount({strategist: eligibleStrategist, property: greenProperty, greenProofConfirmed: true});
    assert.deepStrictEqual(result, {baseApr: 4.0, discountBasisPoints: 25, finalApr: 3.75, greenDiscountReason: 'applied'});
});

test('AI says not eligible gets no discount', () => {
    const result = calculateGreenDiscount({strategist: ineligibleStrategist, property: greenProperty, greenProofConfirmed: true});
    assert.strictEqual(result.finalApr, 4.0);
    assert.strictEqual(result.greenDiscountReason, 'ber_not_eligible');
});

test('grade outside the cut-off gets no discount even if the AI says eligible', () => {
    const result = calculateGreenDiscount({strategist: eligibleStrategist, property: {berRating: 'C1', berCertificateRef: 'BER1'}, greenProofConfirmed: true});
    assert.strictEqual(result.discountBasisPoints, 0);
    assert.strictEqual(result.greenDiscountReason, 'ber_not_eligible');
});

test('missing certificate gets no discount', () => {
    const result = calculateGreenDiscount({strategist: eligibleStrategist, property: {berRating: 'A2', berCertificateRef: null}, greenProofConfirmed: true});
    assert.strictEqual(result.finalApr, 4.0);
    assert.strictEqual(result.greenDiscountReason, 'no_certificate');
});

test('underwriter not confirming the proof gets no discount', () => {
    const result = calculateGreenDiscount({strategist: eligibleStrategist, property: greenProperty, greenProofConfirmed: false});
    assert.strictEqual(result.finalApr, 4.0);
    assert.strictEqual(result.greenDiscountReason, 'not_confirmed');
});

test('no AI report falls back to the 4.00 base and no discount', () => {
    const result = calculateGreenDiscount({strategist: null, property: greenProperty, greenProofConfirmed: true});
    assert.deepStrictEqual(result, {baseApr: 4.0, discountBasisPoints: 0, finalApr: 4.0, greenDiscountReason: 'ber_not_eligible'});
});

test('the base APR from the AI is used when it is valid', () => {
    const result = calculateGreenDiscount({strategist: {...eligibleStrategist, baselineApr: 4.5}, property: greenProperty, greenProofConfirmed: true});
    assert.strictEqual(result.baseApr, 4.5);
    assert.strictEqual(result.finalApr, 4.25);
});

test('an invalid base APR from the AI falls back to 4.00', () => {
    const result = calculateGreenDiscount({strategist: {...eligibleStrategist, baselineApr: -1}, property: greenProperty, greenProofConfirmed: true});
    assert.strictEqual(result.baseApr, 4.0);
    assert.strictEqual(result.finalApr, 3.75);
});

test('the discount is always 25 basis points, whatever the AI proposes', () => {
    const result = calculateGreenDiscount({strategist: {...eligibleStrategist, proposedGreenDiscountBasisPoints: 300}, property: greenProperty, greenProofConfirmed: true});
    assert.strictEqual(result.discountBasisPoints, 25);
});
