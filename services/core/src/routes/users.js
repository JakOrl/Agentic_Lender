//===================================
// Staff account routes
// Underwriters create broker and underwriter accounts
//===================================

const express = require('express');
const { auth, db } = require('../firebase');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

const STAFF_ROLES = ['broker', 'underwriter'];

//======================================================
// Validates input, and ensures the data is clean when the creation is made
//======================================================

function validateStaff(body) {
    const errors = [];
    if (typeof body.email !== 'string' || !body.email.includes('@')) {
        errors.push('email must be a valid email address');
    }
    if (typeof body.password !== 'string' || body.password.length < 6) {
        errors.push('password must be at least 6 characters');
    }
    if (typeof body.name !== 'string' || body.name.trim() === '') {
        errors.push('name is required');
    }
    if (!STAFF_ROLES.includes(body.role)) {
        errors.push('role must be broker or underwriter');
    }
    return errors;
}


//=================================================================
// Creates the account, must be called by a trusted underwriter
//=================================================================
router.post('/', authenticate, requireRole('underwriter'), async (req, res, next) => {
    try {
        const body = req.body || {};
        const errors = validateStaff(body);
        if (errors.length > 0) {
            return res.status(400).json({ error: errors.join(', ') });
        }

        let user;
        try {
            user = await auth.createUser({
                email: body.email.trim(),
                password: body.password,
                displayName: body.name.trim(),
            });
        } catch (err) {
            if (err.code === 'auth/email-already-exists') {
                return res.status(409).json({ error: 'An account with this email already exists' });
            }
            if (err.code === 'auth/invalid-email' || err.code === 'auth/invalid-password') {
                return res.status(400).json({ error: err.message });
            }
            throw err;
        }

        try {
            await db.collection('users').doc(user.uid).set({
                userId: user.uid,
                role: body.role,
                name: body.name.trim(),
                email: user.email,
                createdAt: new Date().toISOString(),
                createdBy: req.user.uid,
            });
        } catch (err) {
            await auth.deleteUser(user.uid);
            throw err;
        }

        return res.status(201).json({ userId: user.uid, email: user.email, role: body.role });
    } catch (err) {
        return next(err);
    }
});

module.exports = router;