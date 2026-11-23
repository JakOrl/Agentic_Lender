//===================================
// Support and feedback routes (MOB-08)
//===================================

const express = require('express');
const {db} = require('../firebase');
const {authenticate} = require('../middleware/auth');

const router = express.Router();

const CATEGORIES = ['support', 'feedback'];
const MAX_MESSAGE_LENGTH = 1000;

//========================================
// Function with the validation logic
//========================================
function validateFeedback(body){
    const errors = [];

    if (!CATEGORIES.includes(body.category)){
        errors.push('category must be support or feedback');
    }
    if (typeof body.message !== 'string' || body.message.trim() === ''){
        errors.push('message is required');
    } else if (body.message.trim().length > MAX_MESSAGE_LENGTH){
        errors.push(`message must be ${MAX_MESSAGE_LENGTH} characters or fewer`);
    }
    return errors;
}

//====================================================
// Saves a support request or feedback from any signed in user.
// Stored only, there is no screen to read it back in this sprint
//====================================================
router.post('/', authenticate, async (req, res, next) =>{
    try{
        const body = req.body || {};
        const errors = validateFeedback(body);
        if (errors.length > 0){
            return res.status(400).json({error: errors.join(', ')});
        }

        const ref = db.collection('feedback').doc();
        const feedback = {
            feedbackId: ref.id,
            userId: req.user.uid,
            role: req.user.role,
            category: body.category,
            message: body.message.trim(),
            createdAt: new Date().toISOString(),
        };
        await ref.set(feedback);

        return res.status(201).json({feedbackId: feedback.feedbackId, createdAt: feedback.createdAt});
    } catch (err){
        return next(err);
    }
});

module.exports = router;
