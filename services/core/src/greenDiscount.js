//==================================================================
// Green Mortgage discount (GRN-04)
// Works out the final APR when an underwriter approves an application.
// The discount is only applied when the AI marked the property eligible,
// the BER grade is inside the agreed cut-off, a certificate reference
// exists and the underwriter confirmed the BER proof.
//==================================================================

const DEFAULT_BASE_APR = 4.0;
const GREEN_DISCOUNT_BASIS_POINTS = 25;
const GREEN_BER_RATINGS = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'];

//==================================================================
// Rounds to 2 decimal places, so 4.00 - 0.25 is stored as 3.75
//==================================================================
function roundApr(value){
    return Math.round(value * 100) / 100;
}

//==================================================================
// Takes the AI's underwriting strategist section, the stored property
// and the underwriter's BER confirmation, and returns the APR figures.
// Always starts from the base APR, so the discount can never stack.
//==================================================================
function calculateGreenDiscount({strategist, property, greenProofConfirmed}){
    const aiBase = strategist ? strategist.baselineApr : undefined;
    const baseApr = Number.isFinite(aiBase) && aiBase > 0 ? aiBase : DEFAULT_BASE_APR;

    const aiEligible = Boolean(strategist && strategist.greenMortgageEligibleProvisional === true);
    const gradeEligible = Boolean(property && GREEN_BER_RATINGS.includes(property.berRating));
    const hasCertificate = Boolean(property && typeof property.berCertificateRef === 'string' && property.berCertificateRef !== '');

    let greenDiscountReason = 'applied';
    if (!aiEligible || !gradeEligible){
        greenDiscountReason = 'ber_not_eligible';
    } else if (!hasCertificate){
        greenDiscountReason = 'no_certificate';
    } else if (greenProofConfirmed !== true){
        greenDiscountReason = 'not_confirmed';
    }

    const discountBasisPoints = greenDiscountReason === 'applied' ? GREEN_DISCOUNT_BASIS_POINTS : 0;
    return {
        baseApr,
        discountBasisPoints,
        finalApr: roundApr(baseApr - discountBasisPoints / 100),
        greenDiscountReason,
    };
}

module.exports = {calculateGreenDiscount, GREEN_BER_RATINGS, GREEN_DISCOUNT_BASIS_POINTS, DEFAULT_BASE_APR};
