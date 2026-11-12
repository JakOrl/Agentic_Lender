//==============================================================
// Authentication middleware
// Checks the firebase id token on every request
// finds or creates the callers user record and attached
// {uid, role, email} to req.user
//==============================================================

const {auth, db} = require('../firebase');

const ROLES = ['borrower', 'broker', 'underwriter'];

//==============
// Auth Function
//==============
async function authenticate(req, res, next){
    // Reading the header for auth token -> 'bearer <token>'
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')){
        return res.status(401).json({ error: 'Missing or malformed authentication header'})
    }
    const token = header.slice(7);

    // Verify the token
    let decoded;
    try{
        decoded = await auth.verifyIdToken(token);
    } catch (err){
        return res.status(401).json({ error: 'Invalid or expired Token'});
    }

    // Find user record, or turn it into a borrower straight away if not found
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

        // If the data has a missing role or doesnt match the 3, throw error message
        const user = snap.data();
        if (!ROLES.includes(user.role)){
            return res.status(403).json({ error: 'Unknown Role'});
        }

        // Attach the caller to the request and move on
        req.user = { uid: decoded.uid, role: user.role, email: user.email};
        return next();
    } catch (err){
        return next(err);
    }
}

//===================================================================
// Role check
// User after authentication: requireRole('undewriter') or 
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