//==========================================
// This file permits transitions status from something like applied to AI deliberated etc.
//==========================================


//=============
// Statuses
//=============
const STATUSES = ['Applied', 'AI_Deliberated', 'Underwriter_Approved', 'Funded', 'Closed', 'Declined'];

//=====================
// Permitted Transitions
//=====================
const TRANSITIONS = {
    Applied: ['AI_Deliberated'],
    AI_Deliberated: ['Underwriter_Approved', 'Declined'],
    Underwriter_Approved: ['Funded'],
    Funded: ['Closed'],
    Closed: [],
    Declined: [],
};

//============================
// Check if transition is permitted
//============================
function canTransition(from, to){
    return (TRANSITIONS[from] || []).includes(to);
}

//======================================
// Error check, if its not allowed handles error
//======================================
function assertTransition(from, to){
    if (!canTransition(from, to)){
        const err = new Error(`Cannot move applications from ${from} to ${to}`);
        err.status = 409;
        throw err;
    }
}

module.exports = { STATUSES, TRANSITIONS, canTransition, assertTransition};
