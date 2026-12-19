//==================================================================
// Shared helpers for talking to the AI Engine
// Used by the valuation route and the stress test route, so both send
// the AI exactly the same property and loan figures, and no identity data
//==================================================================

const AI_SCHEMA_VERSION = '1.0.0';

//==================================================================
// True for a normal object, false for null, arrays and other values
//==================================================================
function isPlainObject(value){
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

//==================================================================
// Builds the request body the AI expects from a stored property and
// application. No uid, email or name is ever included.
//==================================================================
function buildAiPayload(applicationId, property, application){
    return {
        schemaVersion: AI_SCHEMA_VERSION,
        requestId: `${applicationId}-${Date.now()}`,
        applicationId,
        property: {
            propertyId: property.propertyId,
            county: property.county,
            sizeSqm: property.sizeSqm,
            bedrooms: property.bedrooms,
            propertyType: property.propertyType,
            berRating: property.berRating,
            askingPrice: property.askingPrice,
        },
        application: {
            requestedAmount: application.requestedAmount,
            termYears: application.termYears,
            grossAnnualIncome: application.grossAnnualIncome,
            existingDebt: application.existingDebt,
            deposit: application.deposit,
        },
    };
}

// The hosted AI requires the same secret on both services. Local runs can
// leave it unset; the browser and mobile app never receive this token.
function aiRequestHeaders(){
    const headers = {'Content-Type': 'application/json'};
    if (process.env.AI_SERVICE_TOKEN) {
        headers.Authorization = `Bearer ${process.env.AI_SERVICE_TOKEN}`;
    }
    return headers;
}

module.exports = {AI_SCHEMA_VERSION, isPlainObject, buildAiPayload, aiRequestHeaders};
