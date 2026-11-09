//===================================
// Loan application validation routes
//===================================

const express = require('express');
const {db, auth} = require('../firebase');
const {authenticate, requireRole} = require('../middleware/auth');
const {assignBroker} = require('../assignBroker');

const router = express.Router();
const {STATUSES, assertTransition}= require('../status');
const DECISIONS = ['Underwriter_Approved', 'Declined']

//========================================
// Function with the validation logic
//========================================
function validateApplication(body){
    const errors = [];

    if (typeof body.propertyId !== 'string' || body.propertyId.trim() === '') {
        errors.push('propertyId is required');
    }
    if (typeof body.requestedAmount !== 'number' || body.requestedAmount <= 0) {
        errors.push('requestedAmount must be a number greater than 0');
    }
    if (!Number.isInteger(body.termYears) || body.termYears <= 0) {
        errors.push('termYears must be a whole number greater than 0');
    }
    if (typeof body.grossAnnualIncome !== 'number' || body.grossAnnualIncome <= 0) {
        errors.push('grossAnnualIncome must be a number greater than 0');
    }
    if (typeof body.existingDebt !== 'number' || body.existingDebt < 0) {
        errors.push('existingDebt must be a number, 0 or more');
    }
    if (typeof body.deposit !== 'number' || body.deposit < 0) {
        errors.push('deposit must be a number, 0 or more');
    }
    return errors;
}

function canView(application, user){
    if (user.role === 'borrower'){
        return application.borrowerId === user.uid;
    }
    if (user.role === 'broker'){
        return application.brokerId === user.uid;
    }
    return user.role === 'underwriter';
}

//===============================================
// Checks and routes repending on user status and what they want to view
//===============================================
function resultRoute(collection, label){
    return async (req, res, next) =>{
        try{
            const appSnap = await db.collection('applications').doc(req.params.id).get();
            if (!appSnap.exists){
                return res.status(404).json({error: 'application not found'})
            }
            if (!canView(appSnap.data(), req.user)) {
                return res.status(403).json({ error: 'Not allowed to view this application' });
            }
            const snap = await db.collection(collection).where('applicationId', '==', req.params.id).limit(1).get();
            if (snap.empty) {
                return res.status(404).json({ error: `${label} not found, the application has not been valued yet` });
            }
            return res.json(snap.docs[0].data());
        } catch (err){
            return next(err);
        }
    }
}

//====================================
// Receives the application data and validates
//====================================
router.post('/', authenticate, requireRole('borrower'), async(req, res, next) => {
    try{
        // parse data
        const body = req.body || {};
        const errors = validateApplication(body);
        // error handler
        if (errors.length > 0){
            return res.status(400).json({error: errors.join(', ')});
        }
        // check for property, and if property is owned by borrower
        const propertySnap = await db.collection('properties').doc(body.propertyId).get();
        if (!propertySnap.exists){
            return res.status(404).json({error: 'property not found'});
        }
        if (propertySnap.data().borrowerId != req.user.uid){
            return res.status(403).json({error: 'You can only apply to your own properties'});
        }

        // Assign broker to application
        const brokerId = await assignBroker();
        const now = new Date().toISOString();
        const ref = db.collection('applications').doc();

        // populate application
        const application = {
            applicationId: ref.id,
            borrowerId: req.user.uid,
            propertyId: body.propertyId,
            brokerId: brokerId,
            underwriterId: null,
            requestedAmount: body.requestedAmount,
            termYears: body.termYears,
            grossAnnualIncome: body.grossAnnualIncome,
            existingDebt: body.existingDebt,
            deposit: body.deposit,
            status: 'Applied',
            createdAt: now,
            updatedAt: now,
        };
        
        await ref.set(application);
        return res.status(201).json({
            applicationId: application.applicationId,
            status: application.status,
            createdAt: application.createdAt,
        });
    } catch (err){
        return next(err);
    }
});

router.get('/', authenticate, async (req, res, next) => {
    try {
        const { uid, role } = req.user;
        const { status } = req.query;

        if (status !== undefined && !STATUSES.includes(status)) {
            return res.status(400).json({ error: 'status is not a valid application status' });
        }

        let query = db.collection('applications');
        if (role === 'borrower') {
            query = query.where('borrowerId', '==', uid);
        }
        if (role === 'broker') {
            query = query.where('brokerId', '==', uid);
        }
        if (status) {
            query = query.where('status', '==', status);
        }

        const snap = await query.get();
        const applications = snap.docs
            .map((doc) => doc.data())
            .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
            .map((a) => ({
                applicationId: a.applicationId,
                status: a.status,
                requestedAmount: a.requestedAmount,
                createdAt: a.createdAt,
            }));

        return res.json({ applications });
    } catch (err) {
        return next(err);
    }
});

//===========================================
// Gives the application data, for broker and/or underwriter
//===========================================
router.get('/:id', authenticate, async(req, res, next) =>{
    try{
        // check if application is in db
        const snap = await db.collection('applications').doc(req.params.id).get();
        if (!snap.exists){
            return res.status(404).json({error: 'application not found'});
        }

        const application = snap.data();
        const {uid, role} = req.user;
        // role checks and authorization to view
        if (!canView(application, req.user)) {
    return res.status(403).json({error: 'Not allowed to view this application'});
}
        // if not borrower or broker, must be underwriter therefore permitted to view
        return res.json(application);
    } catch (err){
        return next(err);
    }
});

//======================================================
// Underwriter-only route for creating a decision, approved or declined
//======================================================
router.post('/:id/underwriter-decision', authenticate, requireRole('underwriter'), async (req, res, next) =>{
    try{
        const {decision, notes, greenProofConfirmed} = req.body || {};

        if (!DECISIONS.includes(decision)){
            return res.status(400).json({error: 'decision must be Underwriter_Approved or Declined'});
        }
        if (notes !== undefined && typeof notes !== 'string') {
            return res.status(400).json({ error: 'notes must be text' });
        }
        if (decision === 'Declined' && (!notes || notes.trim() === '')) {
            return res.status(400).json({ error: 'notes are required when declining' });
        }
        if (greenProofConfirmed !== undefined && typeof greenProofConfirmed !== 'boolean') {
            return res.status(400).json({ error: 'greenProofConfirmed must be true or false' });
        }

        const appRed = db.collection('applications').doc(req.params.id);
        const now = new Date().toISOString();

        const update = await db.runTransaction(async (tx) =>{
            const snap = await tx.get(appRef);
            if (!snap.exists){
                const err = new Error('application not found');
                err.status = 404;
                throw err;
            }
            assertTransition(snap.data().status, decision);
            const changes = {
                status: decision,
                underwriterId: req.user.uid,
                underwriterNotes: notes ? notes.trim() : null,
                greenProofConfirmed: greenProofConfirmed === true,
                decidedAt: now,
                updatedAt: now,
            };
            tx.update(appRef, changes);
            return changes;
        });
        return res.json({applicationId: req.params.id, status: update.status, updatedAt: update.updatedAt});
    } catch (err){
        if (err.status === 404 || err.status === 409){
            return res.status(err.status).json({error: err.message});
        }
        return next(err);
    }
})

//====================================================
// Uses result Route instead of making 3 seperate route logic blocks
//====================================================
router.get('/:id/valuation', authenticate, resultRoute('valuations', 'valuation'));
router.get('/:id/agent-report', authenticate, resultRoute('agentReports', 'agent report'));
router.get('/:id/decision', authenticate, resultRoute('committeeDecisions', 'decision'));

module.exports = router;