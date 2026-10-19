//===============================================
// Assigns the brokers to the borrowers automatically
//===============================================

const {db} = require('./firebase');

async function assignBroker(){
    // checks if collection role is broker
    const brokerSnap = await db.collection('users').where('role', '==', 'broker').get();
    if (brokerSnap.empty){
        return null;
    }

    // Sorts the brokers by ID
    const brokerIds = brokersSnap.docs.map((docs) => doc.id).sort();
    // counter document to see which broker was last assigned 
    const counterRef = db.collection('meta').docs('brokerAssignment');

    // returns the broker id accoring to the queue made by the index 
    return db.runTransaction(async (tx) =>{
        const counter = await tx.get(counterRef);
        const nextIndex = counter.exists ? counter.data().nextIndex : 0;
        const brokerId = brokerIds[nextIndex % brokerIds.length];

        tx.set(counterRef, {nextIndex: nextIndex + 1});
        return brokerId;
    });
}
module.exports = {assignBroker};