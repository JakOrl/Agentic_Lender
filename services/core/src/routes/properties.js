//=================================
// Property validation routes
//=================================

const express = require('express');
const {db} = require('../firebase');
const {authenticate, requireRole} = require('../middleware/auth');
const { canTransition, assertTransition} = require('../status');

const router = express.Router();

const PROPERTY_TYPES = ['house', 'apartment'];
const BER_RATINGS = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3', 'D1', 'D2', 'E1', 'E2', 'F', 'G'];

//==================================================
// Validates the property, ensuring its not broken values
//==================================================
function validateProperty(body){
    const errors = [];
    if (typeof body.county !== 'string' || body.county.trim() === '') {
        errors.push('county is required');
    }
    if (!Number.isFinite(body.sizeSqm) || body.sizeSqm <= 0) {
        errors.push('sizeSqm must be a number greater than 0');
    }
    if (!Number.isInteger(body.bedrooms) || body.bedrooms < 0) {
        errors.push('bedrooms must be a whole number, 0 or more');
    }
    if (!PROPERTY_TYPES.includes(body.propertyType)) {
        errors.push('propertyType must be house or apartment');
    }
    if (!BER_RATINGS.includes(body.berRating)) {
        errors.push('berRating is not a valid BER rating');
    }
    if (!Number.isFinite(body.askingPrice) || body.askingPrice <= 0) {
        errors.push('askingPrice must be a number greater than 0');
    }
    return errors;
}

//==================================================
// Ensures the AI response is valid and not broken
//==================================================

const AGENT_SECTIONS = ['affordability', 'valuation', 'marketResearcher', 'underwritingStrategist'];
const AI_DECISIONS = ['Approve', 'Conditionally_Approve', 'Decline'];
const AI_SCHEMA_VERSION = '1.0.0';

function isPlainObject(value){
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isValidValuation(valuation){
    const range = valuation.confidenceRange;
    return Number.isFinite(valuation.estimatedValue)
        && valuation.estimatedValue > 0
        && Array.isArray(range)
        && range.length === 2
        && range.every((n) => Number.isFinite(n) && n >= 0)
        && range[0] <= range[1]
        && typeof valuation.modelVersion === 'string'
        && valuation.modelVersion.trim() !== '';
}

function isValidDecision(decision){
    const conditions = decision.conditions;
    return AI_DECISIONS.includes(decision.decision)
        && decision.humanReviewRequired === true
        && (conditions === undefined || (Array.isArray(conditions) && conditions.every(isPlainObject)));
}

function isValidAiResponse(ai){
    return isPlainObject(ai)
        && ai.schemaVersion === AI_SCHEMA_VERSION
        && isPlainObject(ai.valuation)
        && isValidValuation(ai.valuation)
        && isPlainObject(ai.agentReport)
        && AGENT_SECTIONS.every((key) => isPlainObject(ai.agentReport[key]))
        && isPlainObject(ai.committeeDecision)
        && isValidDecision(ai.committeeDecision);
}

//==================================================
// Verification of the property creation done by borrower
//===================================================
router.post('/', authenticate, requireRole('borrower'), async(req, res, next) =>{
    try{
        const body = req.body || {};
        const errors = validateProperty(body);
        if (errors.length > 0){
            return res.status(400).json({error: errors.join(',')});

        }

        const ref = db.collection('properties').doc();
        const property = {
            propertyId: ref.id,
            borrowerId: req.user.uid,
            county: body.county.trim(),
            sizeSqm: body.sizeSqm,
            bedrooms: body.bedrooms,
            propertyType: body.propertyType,
            berRating: body.berRating,
            askingPrice: body.askingPrice,
        };

        await ref.set(property);
        return res.status(201).json(property);
    } catch (err){
        return next(err);
    }
});

//================================================
// Gives property data to user, ensuring they are permitted to see that data
// based on their user role
//================================================
router.get('/:id', authenticate, async(req, res, next) =>{
    try {

        // db check
        const snap = await db.collection('properties').doc(req.params.id).get();
        if (!snap.exists){
            return res.status(404).json({error: 'property not found'})
        }

        const property = snap.data();
        const {uid, role} = req.user;

        // checks if user is borrower or broker, if neither it defaults to underwriter with full permissions
        if (role == 'borrower' && property.borrowerId !== uid){
            return res.status(403).json({error: 'Not allowed to see this property'});
        }

        if (role == 'broker'){
            const linked = await db.collection('applications')
                .where('propertyId', '==', property.propertyId)
                .where('brokerId', '==', uid)
                .limit(1)
                .get();
            if (linked.empty){
                return res.status(403).json({error: 'Not allowed to see this property'});
            }
        }
        return res.json(property);
    } catch (err){
        return next(err);
    }
});

//=================================================================================
// Prepares, verifies and sends the application and property data to the ai engine
// Receives and checks the ai committee's reponse and returns it
// Ensures all is done as a atomic transaction in case of failure during the process
//=================================================================================
router.post('/:id/valuation', authenticate, requireRole('borrower'), async (req, res, next) => {
    try {
        //============================================================
        // Verify applications and properties, if they belong to the borrower
        //============================================================

        const { applicationId } = req.body || {};
        if (typeof applicationId !== 'string' || applicationId.trim() === '') {
            return res.status(400).json({ error: 'applicationId is required' });
        }

        const propertySnap = await db.collection('properties').doc(req.params.id).get();
        if (!propertySnap.exists) {
            return res.status(404).json({ error: 'property not found' });
        }

        const property = propertySnap.data();
        if (property.borrowerId !== req.user.uid) {
            return res.status(403).json({ error: 'Not allowed to value this property' });
        }

        const appRef = db.collection('applications').doc(applicationId);
        const appSnap = await appRef.get();

        if (!appSnap.exists) {
            return res.status(404).json({ error: 'application not found' });
        }
        const application = appSnap.data();
        if (application.borrowerId !== req.user.uid) {
            return res.status(403).json({ error: 'Not allowed to value this application' });
        }
        if (application.propertyId !== property.propertyId) {
            return res.status(409).json({ error: 'application does not use this property' });
        }
        if (!canTransition(application.status, 'AI_Deliberated')) {
            return res.status(409).json({ error: `application is ${application.status}, it must be Applied` });
        }

        //========================================
        // Prepare the data to send to ai engine
        //========================================
        const payload = {
            schemaVersion: '1.0.0',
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

        //==============================================================
        // Send data to ai, verify if it is active and if it reponds correctly
        //==============================================================
        let ai;
        try {
            const aiRes = await fetch(`${process.env.AI_URL}/valuate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(30000),
            });
            if (!aiRes.ok) {
                return res.status(502).json({ error: `AI Engine returned ${aiRes.status}` });
            }
            ai = await aiRes.json();
        } catch (err) {
            return res.status(502).json({ error: 'AI Engine could not be reached' });
        }

        if (!isValidAiResponse(ai)) {
            return res.status(502).json({ error: 'AI Engine returned an invalid response' });
        }

        //=================================
        // Time stamp the data and save
        //=================================
        const now = new Date().toISOString();
        const valuationRef = db.collection('valuations').doc();
        const reportRef = db.collection('agentReports').doc();
        const decisionRef = db.collection('committeeDecisions').doc();

        const aiRun = {
            mode: ai.mode ?? null,
            fallbackReason: ai.fallbackReason ?? null,
            workflowVersion: ai.workflowVersion ?? null,
            responseId: ai.responseId ?? null,
            requestId: payload.requestId,
            disclaimer: ai.disclaimer ?? null,
        };
        const valuation = { ...ai.valuation, valuationId: valuationRef.id, propertyId: property.propertyId, applicationId, aiRun, createdAt: now };
        const agentReport = { ...ai.agentReport, reportId: reportRef.id, applicationId, createdAt: now };
        const committeeDecision = { ...ai.committeeDecision, decisionId: decisionRef.id, applicationId, createdAt: now };

        //======================================================
        // ENSURE ALL IS DONE IN ONE ATOMIC TRANSACTION
        //======================================================
        await db.runTransaction(async (tx) => {
            const fresh = await tx.get(appRef);
            assertTransition(fresh.data().status, 'AI_Deliberated');
            tx.set(valuationRef, valuation);
            tx.set(reportRef, agentReport);
            tx.set(decisionRef, committeeDecision);
            tx.update(appRef, { status: 'AI_Deliberated', updatedAt: now });
        });


        return res.json({ applicationId, status: 'AI_Deliberated', valuation });
    } catch (err) {
        if (err.status === 409) {
            return res.status(409).json({ error: err.message });
        }
        return next(err);
    }
});

module.exports = router;
