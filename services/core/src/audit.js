//==================================================================
// Audit hash (COR-06, checked later by COR-07)
// Builds the record of what was approved and its SHA-256 hash.
// The same hash is stored in Firestore and on the blockchain, so any
// later change to the saved decision can be detected.
//==================================================================

const crypto = require('crypto');

//==================================================================
// JSON with object keys sorted at every level, so the same data always
// gives the same text, and so the same hash, whatever order it was built in
//==================================================================
function canonicalJson(value){
    if (Array.isArray(value)){
        return `[${value.map(canonicalJson).join(',')}]`;
    }
    if (value !== null && typeof value === 'object'){
        const keys = Object.keys(value).filter((key) => value[key] !== undefined).sort();
        return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
    }
    return JSON.stringify(value);
}

//==================================================================
// The approved decision that gets hashed: the loan, the underwriter's
// decision and APR, and the AI valuation and recommendation it was based on
//==================================================================
function buildAuditPayload({applicationId, application, valuation, decision}){
    return {
        applicationId,
        borrowerId: application.borrowerId,
        propertyId: application.propertyId,
        requestedAmount: application.requestedAmount,
        termYears: application.termYears,
        deposit: application.deposit,
        underwriterId: application.underwriterId ?? null,
        underwriterNotes: application.underwriterNotes ?? null,
        decidedAt: application.decidedAt ?? null,
        baseApr: application.baseApr,
        discountBasisPoints: application.discountBasisPoints,
        finalApr: application.finalApr,
        greenDiscountReason: application.greenDiscountReason ?? null,
        valuation: valuation ? {
            valuationId: valuation.valuationId ?? null,
            estimatedValue: valuation.estimatedValue ?? null,
            confidenceRange: valuation.confidenceRange ?? null,
            modelVersion: valuation.modelVersion ?? null,
        } : null,
        committeeDecision: decision ? {
            decisionId: decision.decisionId ?? null,
            decision: decision.decision ?? null,
            reasoningSummary: decision.reasoningSummary ?? null,
            conditions: decision.conditions ?? [],
        } : null,
    };
}

//==================================================================
// SHA-256 of the canonical JSON, as 64 hex characters
//==================================================================
function sha256Hex(payload){
    return crypto.createHash('sha256').update(canonicalJson(payload)).digest('hex');
}

module.exports = {canonicalJson, buildAuditPayload, sha256Hex};
