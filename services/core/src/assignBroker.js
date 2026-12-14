//===============================================
// Assigns the brokers to the borrowers automatically
//===============================================

const {db} = require('./firebase');

async function assignBroker(){
    const brokersSnap = await db.collection('users').where('role', '==', 'broker').get();
    if (brokersSnap.empty){
        return null;
    }

    const brokerIds = brokersSnap.docs.map((doc) => doc.id).sort();
    const counterRef = db.collection('meta').doc('brokerAssignment');

    return db.runTransaction(async (tx) =>{
        const counter = await tx.get(counterRef);
        const nextIndex = counter.exists ? counter.data().nextIndex : 0;
        const brokerId = brokerIds[nextIndex % brokerIds.length];

        tx.set(counterRef, {nextIndex: nextIndex + 1});
        return brokerId;
    });
}
module.exports = {assignBroker};