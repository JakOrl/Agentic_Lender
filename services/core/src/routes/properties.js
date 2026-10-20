//=================================
// Property validation routes
//=================================

const express = require('express');
const {db} = require('../firebase');
const {authenticate, requireRole} = require('../middleware/auth');

const router = express.Router();

const PROPERTY_TYPES = ['house', 'apartment'];
const BER_RATINGS = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3', 'D1', 'D2', 'E1', 'E2', 'F', 'G'];

function validateProperty(body){
    const errors = [];
    if (typeof body.county !== 'string' || body.county.trim() === '') {
        errors.push('county is required');
    }
    if (typeof body.sizeSqm !== 'number' || body.sizeSqm <= 0) {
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
    if (typeof body.askingPrice !== 'number' || body.askingPrice <= 0) {
        errors.push('askingPrice must be a number greater than 0');
    }
    return errors;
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

module.exports = router;
