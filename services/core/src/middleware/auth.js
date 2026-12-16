//==============================================================
// Authentication middleware
// Checks the firebase id token on every request
// finds or creates the callers user record and attaches
// {uid, role, email} to req.user
//==============================================================

const {auth, db} = require('../firebase');

const ROLES = ['borrower', 'broker', 'underwriter'];

//==============
// Auth Function
//==============
async function authenticate(req, res, next){
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')){
        return res.status(401).json({ error: 'Missing or malformed authentication header'})
    }
    const token = header.slice(7);

    let decoded;
    try{
        decoded = await auth.verifyIdToken(token);
    } catch (err){
        return res.status(401).json({ error: 'Invalid or expired Token'});
    }

    try{
        const userRef = db.collection('users').doc(decoded.uid);
        let snap = await userRef.get();

        if (!snap.exists){
            await userRef.set({
                userId: decoded.uid,
                role: 'borrower',
                email: decoded.email || null,
                createdAt: new Date().toISOString(),
            });
            snap = await userRef.get();
        }

        const user = snap.data();
        if (!ROLES.includes(user.role)){
            return res.status(403).json({ error: 'Unknown Role'});
        }

        req.user = { uid: decoded.uid, role: user.role, email: user.email};
        return next();
    } catch (err){
        return next(err);
    }
}

//===================================================================
// Role check
// Use after authentication: requireRole('underwriter') or 
// requireRole('broker','underwriter'). Any other role gets 403.
//===================================================================

function requireRole(...allowed){
    return (req, res, next) =>{
        if (!req.user || !allowed.includes(req.user.role)){
            return res.status(403).json({ error: 'Not allowed for this role'});
        }
        return next();
    };
}

module.exports = { authenticate, requireRole};