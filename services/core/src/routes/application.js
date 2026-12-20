//===================================
// Loan application validation routes
//===================================

const express = require('express');
const {db} = require('../firebase');
const {authenticate, requireRole} = require('../middleware/auth');
const {assignBroker} = require('../assignBroker');

const router = express.Router();
const {STATUSES, assertTransition}= require('../status');
const {calculateGreenDiscount} = require('../greenDiscount');
const {AI_SCHEMA_VERSION, isPlainObject, buildAiPayload, aiRequestHeaders} = require('../aiEngine');
const ledger = require('../ledger');
const {buildAuditPayload, sha256Hex, canonicalJson} = require('../audit');
const DECISIONS = ['Underwriter_Approved', 'Declined']
const MAX_SCENARIO_APR = 25;

//========================================
// Function with the validation logic
//========================================
function validateApplication(body){
    const errors = [];

    if (typeof body.propertyId !== 'string' || body.propertyId.trim() === '') {
        errors.push('propertyId is required');
    }
    if (!Number.isFinite(body.requestedAmount) || body.requestedAmount <= 0) {
        errors.push('requestedAmount must be a number greater than 0');
    }
    if (!Number.isInteger(body.termYears) || body.termYears <= 0) {
        errors.push('termYears must be a whole number greater than 0');
    }
    if (!Number.isFinite(body.grossAnnualIncome) || body.grossAnnualIncome <= 0) {
        errors.push('grossAnnualIncome must be a number greater than 0');
    }
    if (!Number.isFinite(body.existingDebt) || body.existingDebt < 0) {
        errors.push('existingDebt must be a number, 0 or more');
    }
    if (!Number.isFinite(body.deposit) || body.deposit < 0) {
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

//==================================================
// Application reference
// Counts up in meta/applicationCounter and builds a readable
// reference like APP-0001-borrower1 from the borrower's email
//==================================================
async function nextApplicationRef(user){
    const counterRef = db.collection('meta').doc('applicationCounter');
    const number = await db.runTransaction(async (tx) =>{
        const counter = await tx.get(counterRef);
        const next = counter.exists ? counter.data().next : 1;
        tx.set(counterRef, {next: next + 1});
        return next;
    });
    const name = user.email ? user.email.split('@')[0] : user.uid.slice(0, 6);
    return `APP-${String(number).padStart(4, '0')}-${name}`;
}

//===============================================
// Checks and routes depending on user status and what they want to view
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
        const body = req.body || {};
        const errors = validateApplication(body);
        if (errors.length > 0){
            return res.status(400).json({error: errors.join(', ')});
        }
        const propertySnap = await db.collection('properties').doc(body.propertyId).get();
        if (!propertySnap.exists){
            return res.status(404).json({error: 'property not found'});
        }
        if (propertySnap.data().borrowerId != req.user.uid){
            return res.status(403).json({error: 'You can only apply to your own properties'});
        }

        const brokerId = await assignBroker();
        const applicationRef = await nextApplicationRef(req.user);
        let brokerEmail = null;
        if (brokerId){
            const brokerSnap = await db.collection('users').doc(brokerId).get();
            brokerEmail = brokerSnap.exists ? brokerSnap.data().email ?? null : null;
        }

        const now = new Date().toISOString();
        const ref = db.collection('applications').doc();

        const application = {
            applicationId: ref.id,
            applicationRef: applicationRef,
            borrowerEmail: req.user.email ?? null,
            brokerEmail: brokerEmail,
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
            applicationRef: application.applicationRef,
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
                lastMessageAt: a.lastMessageAt ?? null,
                lastMessageRole: a.lastMessageRole ?? null,
                applicationRef: a.applicationRef ?? null,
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
        const snap = await db.collection('applications').doc(req.params.id).get();
        if (!snap.exists){
            return res.status(404).json({error: 'application not found'});
        }

        const application = snap.data();
        if (!canView(application, req.user)) {
            return res.status(403).json({error: 'Not allowed to view this application'});
        }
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

        const appRef = db.collection('applications').doc(req.params.id);
        const now = new Date().toISOString();

        const update = await db.runTransaction(async (tx) =>{
            const snap = await tx.get(appRef);
            if (!snap.exists){
                const err = new Error('application not found');
                err.status = 404;
                throw err;
            }
            const application = snap.data();
            assertTransition(application.status, decision);
            const changes = {
                status: decision,
                underwriterId: req.user.uid,
                underwriterEmail: req.user.email ?? null,
                underwriterNotes: notes ? notes.trim() : null,
                greenProofConfirmed: greenProofConfirmed === true,
                decidedAt: now,
                updatedAt: now,
            };

            //==================================================
            // GRN-04: on approval, work out the final APR from the
            // AI's green proposal, the property's BER certificate
            // and the underwriter's confirmation. Declines get no APR.
            //==================================================
            if (decision === 'Underwriter_Approved'){
                const propertySnap = await tx.get(db.collection('properties').doc(application.propertyId));
                const reportSnap = await tx.get(db.collection('agentReports').where('applicationId', '==', req.params.id).limit(1));
                const report = reportSnap.empty ? null : reportSnap.docs[0].data();
                Object.assign(changes, calculateGreenDiscount({
                    strategist: report ? report.underwritingStrategist : null,
                    property: propertySnap.exists ? propertySnap.data() : null,
                    greenProofConfirmed: greenProofConfirmed === true,
                }));
            }

            tx.update(appRef, changes);
            return changes;
        });

        const response = {applicationId: req.params.id, status: update.status, updatedAt: update.updatedAt};
        if (update.status === 'Underwriter_Approved'){
            response.baseApr = update.baseApr;
            response.discountBasisPoints = update.discountBasisPoints;
            response.finalApr = update.finalApr;
            response.greenDiscountReason = update.greenDiscountReason;
        }
        return res.json(response);
    } catch (err){
        if (err.status === 404 || err.status === 409){
            return res.status(err.status).json({error: err.message});
        }
        return next(err);
    }
})

//====================================================
// Checks the AI's stress test answer has the parts the screens need
//====================================================
function isValidStressResponse(ai){
    return isPlainObject(ai)
        && ai.schemaVersion === AI_SCHEMA_VERSION
        && ai.simulationOnly === true
        && isPlainObject(ai.baseline)
        && isPlainObject(ai.scenario)
        && isPlainObject(ai.comparison)
        && Number.isFinite(ai.baseline.monthlyRepayment)
        && Number.isFinite(ai.scenario.monthlyRepayment);
}

//====================================================
// Stress test (WEB-06): recalculates the application at a different APR.
// Underwriters and the assigned broker only. Sends the stored figures to
// the AI Engine and returns its comparison. Nothing is saved and the
// application's status and saved AI results never change.
//====================================================
router.post('/:id/stress-test', authenticate, requireRole('broker', 'underwriter'), async (req, res, next) =>{
    try{
        const {scenarioApr} = req.body || {};
        if (!Number.isFinite(scenarioApr) || scenarioApr < 0 || scenarioApr > MAX_SCENARIO_APR){
            return res.status(400).json({error: `scenarioApr must be a number from 0 to ${MAX_SCENARIO_APR}`});
        }

        const appSnap = await db.collection('applications').doc(req.params.id).get();
        if (!appSnap.exists){
            return res.status(404).json({error: 'application not found'});
        }
        const application = appSnap.data();
        if (!canView(application, req.user)){
            return res.status(403).json({error: 'Not allowed to view this application'});
        }

        const propertySnap = await db.collection('properties').doc(application.propertyId).get();
        if (!propertySnap.exists){
            return res.status(404).json({error: 'property not found'});
        }

        const payload = {...buildAiPayload(req.params.id, propertySnap.data(), application), scenarioApr};

        let ai;
        try{
            const aiRes = await fetch(`${process.env.AI_URL}/stress-test`, {
                method: 'POST',
                headers: aiRequestHeaders(),
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(30000),
            });
            if (!aiRes.ok){
                return res.status(502).json({error: `AI Engine returned ${aiRes.status}`});
            }
            ai = await aiRes.json();
        } catch (err){
            return res.status(502).json({error: 'AI Engine could not be reached'});
        }

        if (!isValidStressResponse(ai)){
            return res.status(502).json({error: 'AI Engine returned an invalid stress test response'});
        }

        return res.json({...ai, applicationId: req.params.id, scenarioApr});
    } catch (err){
        return next(err);
    }
});

//====================================================
// Uses result Route instead of making 3 separate route logic blocks
//====================================================
router.get('/:id/valuation', authenticate, resultRoute('valuations', 'valuation'));
router.get('/:id/agent-report', authenticate, resultRoute('agentReports', 'agent report'));
router.get('/:id/decision', authenticate, resultRoute('committeeDecisions', 'decision'));

//====================================================
// Loads the saved AI result for an application from one collection,
// or null if there isn't one. Used to build the audit hash.
//====================================================
async function findResult(collection, applicationId){
    const snap = await db.collection(collection).where('applicationId', '==', applicationId).limit(1).get();
    return snap.empty ? null : snap.docs[0].data();
}

//====================================================
// COR-06: mint an approved application as a loan note.
// Underwriters only. The application must be Underwriter_Approved with a
// final APR from GRN-04, and not minted before. Core hashes the approved
// decision, mints the note on the blockchain, then in one transaction
// saves the LoanNote and AuditRecord and moves the status to Funded.
// If the blockchain call fails, nothing is saved and the status stays.
//====================================================
router.post('/:id/mint', authenticate, requireRole('underwriter'), async (req, res, next) =>{
    try{
        const applicationId = req.params.id;
        const appRef = db.collection('applications').doc(applicationId);
        const noteRef = db.collection('loanNotes').doc(applicationId);
        const auditRef = db.collection('auditRecords').doc(applicationId);

        const appSnap = await appRef.get();
        if (!appSnap.exists){
            return res.status(404).json({error: 'application not found'});
        }
        const application = appSnap.data();

        if ((await noteRef.get()).exists){
            return res.status(409).json({error: 'A loan note has already been minted for this application'});
        }
        if (application.status !== 'Underwriter_Approved'){
            return res.status(409).json({error: `application is ${application.status}, it must be Underwriter_Approved`});
        }
        if (!Number.isFinite(application.finalApr) || application.finalApr <= 0){
            return res.status(409).json({error: 'application has no approved APR, approve it again with the decision route'});
        }

        //==================================================
        // Hash exactly what was approved: the loan, the decision,
        // the APR and the AI results it was based on
        //==================================================
        const auditPayload = buildAuditPayload({
            applicationId,
            application,
            valuation: await findResult('valuations', applicationId),
            decision: await findResult('committeeDecisions', applicationId),
        });
        const sha256Hash = sha256Hex(auditPayload);
        const principalCents = Math.round(application.requestedAmount * 100);
        const aprBasisPoints = Math.round(application.finalApr * 100);

        let minted;
        try{
            minted = await ledger.mintLoanNote({
                applicationId,
                principalCents,
                aprBasisPoints,
                termYears: application.termYears,
                auditHash: `0x${sha256Hash}`,
            });
        } catch (err){
            if (err.status === 409){
                return res.status(409).json({error: err.message});
            }
            console.error('Ledger mint failed:', err.message);
            return res.status(502).json({error: 'The ledger could not mint the loan note'});
        }

        const now = new Date().toISOString();
        const loanNote = {
            loanNoteId: applicationId,
            applicationId,
            borrowerId: application.borrowerId,
            principal: application.requestedAmount,
            principalCents,
            termYears: application.termYears,
            baseApr: application.baseApr,
            discountBasisPoints: application.discountBasisPoints,
            apr: application.finalApr,
            aprBasisPoints,
            greenDiscountReason: application.greenDiscountReason ?? null,
            tokenId: minted.tokenId,
            blockchainTxId: minted.blockchainTxId,
            applicationKey: minted.applicationKey,
            contractAddress: minted.contractAddress,
            sha256Hash,
            mintedBy: req.user.uid,
            mintedAt: now,
            status: 'Funded',
        };
        const auditRecord = {
            auditId: applicationId,
            applicationId,
            loanNoteId: applicationId,
            sha256Hash,
            blockchainTxId: minted.blockchainTxId,
            hashedPayload: auditPayload,
            createdAt: now,
        };

        //==================================================
        // Save everything at once. tx.create fails if a loan note
        // already exists, so a double click can never save two.
        //==================================================
        await db.runTransaction(async (tx) =>{
            const fresh = await tx.get(appRef);
            assertTransition(fresh.data().status, 'Funded');
            tx.create(noteRef, loanNote);
            tx.set(auditRef, auditRecord);
            tx.update(appRef, {status: 'Funded', loanNoteId: applicationId, updatedAt: now});
        });

        return res.status(201).json({
            loanNoteId: applicationId,
            tokenId: minted.tokenId,
            blockchainTxId: minted.blockchainTxId,
            sha256Hash,
            apr: application.finalApr,
            status: 'Funded',
        });
    } catch (err){
        if (err.status === 409){
            return res.status(409).json({error: err.message});
        }
        if (err.code === 6){
            return res.status(409).json({error: 'A loan note has already been minted for this application'});
        }
        return next(err);
    }
});

//====================================================
// The loan note for an application (GRN-05 shows its APR).
// Same access as the application: owner borrower, assigned broker,
// or any underwriter. 404 until the application is minted.
//====================================================
router.get('/:id/loan-note', authenticate, async (req, res, next) =>{
    try{
        const appSnap = await db.collection('applications').doc(req.params.id).get();
        if (!appSnap.exists){
            return res.status(404).json({error: 'application not found'});
        }
        if (!canView(appSnap.data(), req.user)){
            return res.status(403).json({error: 'Not allowed to view this application'});
        }
        const noteSnap = await db.collection('loanNotes').doc(req.params.id).get();
        if (!noteSnap.exists){
            return res.status(404).json({error: 'loan note not found, the application has not been minted yet'});
        }
        return res.json(noteSnap.data());
    } catch (err){
        return next(err);
    }
});

//====================================================
// KF-03: closes a funded loan, the last step of the lifecycle.
// Underwriters only. The reason is repaid, refinanced or other,
// and other needs notes. The loan note is marked Closed too.
// The audit hash doesn't cover status, so verify still matches
//====================================================
const CLOSE_REASONS = ['repaid', 'refinanced', 'other'];

router.post('/:id/close', authenticate, requireRole('underwriter'), async (req, res, next) =>{
    try{
        const {reason, notes} = req.body || {};

        if (!CLOSE_REASONS.includes(reason)){
            return res.status(400).json({error: 'reason must be repaid, refinanced or other'});
        }
        if (notes !== undefined && typeof notes !== 'string'){
            return res.status(400).json({error: 'notes must be text'});
        }
        if (reason === 'other' && (!notes || notes.trim() === '')){
            return res.status(400).json({error: 'notes are required when the reason is other'});
        }

        const appRef = db.collection('applications').doc(req.params.id);
        const noteRef = db.collection('loanNotes').doc(req.params.id);
        const now = new Date().toISOString();

        await db.runTransaction(async (tx) =>{
            const snap = await tx.get(appRef);
            const noteSnap = await tx.get(noteRef);
            if (!snap.exists){
                const err = new Error('application not found');
                err.status = 404;
                throw err;
            }
            assertTransition(snap.data().status, 'Closed');
            tx.update(appRef, {
                status: 'Closed',
                closedAt: now,
                closedBy: req.user.uid,
                closeReason: reason,
                closeNotes: notes ? notes.trim() : null,
                updatedAt: now,
            });
            if (noteSnap.exists){
                tx.update(noteRef, {status: 'Closed', closedAt: now});
            }
        });

        return res.json({applicationId: req.params.id, status: 'Closed', closeReason: reason, closedAt: now});
    } catch (err){
        if (err.status === 404 || err.status === 409){
            return res.status(err.status).json({error: err.message});
        }
        return next(err);
    }
});

//====================================================
// COR-07: checks a minted loan against its blockchain hash.
// Rebuilds the audit payload from what Firestore holds now, hashes it,
// and compares it with the AuditRecord saved at mint and the hash on the
// loan note on-chain. match is only true when all three agree.
// changedFields lists the parts of the payload that differ from what was minted
//====================================================
router.get('/:id/audit/verify', authenticate, async (req, res, next) =>{
    try{
        const applicationId = req.params.id;
        const appSnap = await db.collection('applications').doc(applicationId).get();
        if (!appSnap.exists){
            return res.status(404).json({error: 'application not found'});
        }
        const application = appSnap.data();
        if (!canView(application, req.user)){
            return res.status(403).json({error: 'Not allowed to view this application'});
        }

        const auditSnap = await db.collection('auditRecords').doc(applicationId).get();
        if (!auditSnap.exists){
            return res.status(404).json({error: 'application has not been minted yet'});
        }
        const auditRecord = auditSnap.data();

        const payload = buildAuditPayload({
            applicationId,
            application,
            valuation: await findResult('valuations', applicationId),
            decision: await findResult('committeeDecisions', applicationId),
        });
        const recomputedHash = sha256Hex(payload);

        let chainHash;
        try{
            chainHash = await ledger.readAuditHash(applicationId);
        } catch (err){
            console.error('Ledger read failed:', err.message);
            return res.status(502).json({error: 'The ledger could not be reached to check the audit hash'});
        }

        const minted = auditRecord.hashedPayload || {};
        const changedFields = Object.keys({...minted, ...payload})
            .filter((key) => canonicalJson(minted[key] ?? null) !== canonicalJson(payload[key] ?? null))
            .sort();
        const recordMatch = recomputedHash === auditRecord.sha256Hash;
        const chainMatch = chainHash !== null && chainHash === auditRecord.sha256Hash;

        return res.json({
            applicationId,
            match: recordMatch && chainMatch,
            recordMatch,
            chainMatch,
            recomputedHash,
            recordHash: auditRecord.sha256Hash,
            chainHash,
            changedFields,
            blockchainTxId: auditRecord.blockchainTxId,
            checkedAt: new Date().toISOString(),
        });
    } catch (err){
        return next(err);
    }
});


//====================================================
// Messages between the borrower and their assigned broker (MOB-06, WEB-09).
// The owner borrower and the assigned broker can read and send,
// underwriters can only read, everyone else gets 403
//====================================================
const MAX_MESSAGE_LENGTH = 1000;

function canSendMessage(application, user){
    if (user.role === 'borrower'){
        return application.borrowerId === user.uid;
    }
    if (user.role === 'broker'){
        return application.brokerId === user.uid;
    }
    return false;
}

//====================================================
// Returns the thread for an application, oldest first
//====================================================
router.get('/:id/messages', authenticate, async (req, res, next) =>{
    try{
        const appSnap = await db.collection('applications').doc(req.params.id).get();
        if (!appSnap.exists){
            return res.status(404).json({error: 'application not found'});
        }
        if (!canView(appSnap.data(), req.user)){
            return res.status(403).json({error: 'Not allowed to view this application'});
        }

        const snap = await db.collection('messages').where('applicationId', '==', req.params.id).get();
        const messages = snap.docs
            .map((doc) => doc.data())
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

        return res.json({messages});
    } catch (err){
        return next(err);
    }
});

//====================================================
// Sends a message on an application. Saves the message and marks
// the application with who sent the last one, so the web pipeline
// can show which borrowers are waiting on a reply
//====================================================
router.post('/:id/messages', authenticate, async (req, res, next) =>{
    try{
        const body = req.body || {};
        const appRef = db.collection('applications').doc(req.params.id);
        const appSnap = await appRef.get();
        if (!appSnap.exists){
            return res.status(404).json({error: 'application not found'});
        }
        const application = appSnap.data();
        if (!canView(application, req.user)){
            return res.status(403).json({error: 'Not allowed to view this application'});
        }
        if (!canSendMessage(application, req.user)){
            return res.status(403).json({error: 'Only the borrower and the assigned broker can send messages'});
        }
        if (typeof body.text !== 'string' || body.text.trim() === ''){
            return res.status(400).json({error: 'text is required'});
        }
        if (body.text.trim().length > MAX_MESSAGE_LENGTH){
            return res.status(400).json({error: `text must be ${MAX_MESSAGE_LENGTH} characters or fewer`});
        }

        const ref = db.collection('messages').doc();
        const message = {
            messageId: ref.id,
            applicationId: req.params.id,
            senderId: req.user.uid,
            senderRole: req.user.role,
            text: body.text.trim(),
            createdAt: new Date().toISOString(),
        };

        const batch = db.batch();
        batch.set(ref, message);
        batch.update(appRef, {
            lastMessageAt: message.createdAt,
            lastMessageRole: message.senderRole,
        });
        await batch.commit();

        return res.status(201).json(message);
    } catch (err){
        return next(err);
    }
});

module.exports = router;
