//====================================================
// The purpose of this file is to seed dummy accounts
// It geneerates users for the purpose of testing
// It also generates applications and properties
//====================================================



//================
// HOW TO RUN 
// ----------
// 2 TERMINALS
//
// TERMINAL 1 -> cd ./firebase/ -> firebase emulators:start
// TERMINAL 2 -> copy .env.example .env  -> npm run seed

require('dotenv').config();
const { auth, db } = require('../src/firebase');

const PASSWORD = 'password123';

const USERS = [
    { uid: 'seed-borrower-1', email: 'borrower1@al.test', role: 'borrower', name: 'Borrower One' },
    { uid: 'seed-borrower-2', email: 'borrower2@al.test', role: 'borrower', name: 'Borrower Two' },
    { uid: 'seed-broker-1', email: 'broker1@al.test', role: 'broker', name: 'Broker One' },
    { uid: 'seed-broker-2', email: 'broker2@al.test', role: 'broker', name: 'Broker Two' },
    { uid: 'seed-underwriter-1', email: 'underwriter1@al.test', role: 'underwriter', name: 'Underwriter One' },
];

const PROPERTIES = [
    { propertyId: 'prop_seed_1', borrowerId: 'seed-borrower-1', county: 'Cork', sizeSqm: 95, bedrooms: 3, propertyType: 'house', berRating: 'B2', askingPrice: 300000 },
    { propertyId: 'prop_seed_2', borrowerId: 'seed-borrower-1', county: 'Kerry', sizeSqm: 70, bedrooms: 2, propertyType: 'apartment', berRating: 'C1', askingPrice: 220000 },
    { propertyId: 'prop_seed_3', borrowerId: 'seed-borrower-2', county: 'Dublin', sizeSqm: 120, bedrooms: 4, propertyType: 'house', berRating: 'A2', askingPrice: 480000, berCertificateRef: 'BER102345678' },
];

const APPLICATIONS = [
    { applicationId: 'app_seed_1', borrowerId: 'seed-borrower-1', propertyId: 'prop_seed_1', brokerId: 'seed-broker-1', requestedAmount: 260000, termYears: 30, grossAnnualIncome: 65000, existingDebt: 400, deposit: 40000 },
    { applicationId: 'app_seed_2', borrowerId: 'seed-borrower-1', propertyId: 'prop_seed_2', brokerId: 'seed-broker-2', requestedAmount: 190000, termYears: 25, grossAnnualIncome: 65000, existingDebt: 400, deposit: 30000 },
    { applicationId: 'app_seed_3', borrowerId: 'seed-borrower-2', propertyId: 'prop_seed_3', brokerId: 'seed-broker-1', requestedAmount: 400000, termYears: 35, grossAnnualIncome: 110000, existingDebt: 0, deposit: 80000 },
];

async function upsertAuthUser(user) {
    try {
        await auth.getUser(user.uid);
        await auth.updateUser(user.uid, { email: user.email, password: PASSWORD, displayName: user.name });
    } catch (err) {
        if (err.code !== 'auth/user-not-found') {
            throw err;
        }
        await auth.createUser({ uid: user.uid, email: user.email, password: PASSWORD, displayName: user.name });
    }
}

async function seed() {
    if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
        console.error('Refusing to seed: emulator settings are missing from .env');
        process.exit(1);
    }

    const now = new Date().toISOString();

    for (const user of USERS) {
        await upsertAuthUser(user);
        await db.collection('users').doc(user.uid).set({
            userId: user.uid,
            role: user.role,
            name: user.name,
            email: user.email,
            createdAt: now,
        });
    }

    for (const property of PROPERTIES) {
        await db.collection('properties').doc(property.propertyId).set({ berCertificateRef: null, ...property });
    }

    const seededIds = APPLICATIONS.map((a) => a.applicationId);
    for (const name of ['valuations', 'agentReports', 'committeeDecisions']) {
        const old = await db.collection(name).where('applicationId', 'in', seededIds).get();
        const batch = db.batch();
        old.docs.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
    }

    for (const application of APPLICATIONS) {
        await db.collection('applications').doc(application.applicationId).set({
            ...application,
            underwriterId: null,
            status: 'Applied',
            createdAt: now,
            updatedAt: now,
        });
    }

    await db.collection('meta').doc('brokerAssignment').set({ nextIndex: 0 });

    console.log(`Seeded ${USERS.length} users, ${PROPERTIES.length} properties, ${APPLICATIONS.length} applications`);
    console.table(USERS.map((u) => ({ email: u.email, password: PASSWORD, role: u.role })));

    await db.terminate();
}

seed().catch((err) => {
    console.error(err);
    process.exit(1);
});