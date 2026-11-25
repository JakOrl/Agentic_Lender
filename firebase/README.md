# AL Firebase

Local Firebase emulators for Agentic Lender. Core uses Firebase Auth for logins and Firestore for all data. Nothing here connects to a real Firebase project.

Owner: Jakub

## Files

| File | What it does |
|---|---|
| `firebase.json` | Emulator settings: Auth on 9099, Firestore on 8080, the Emulator UI on 4000 |
| `.firebaserc` | Sets the project id to `al-agentic-lender`. Core, Web and the seed script all use this id |
| `firestore.rules` | Denies every direct read and write from apps. See below |
| `firestore.indexes.json` | Firestore indexes. Empty, Core's queries don't need any |
| `.gitignore` | Keeps emulator logs and debug files out of Git |

## Running

```
firebase emulators:start
```

Needs the Firebase CLI (`npm install -g firebase-tools`) and Java 21. The Emulator UI at http://localhost:4000 shows every user and document, which is the easiest way to check what Core saved.

The emulators keep nothing when they stop. After every restart, run `npm run seed` in `services/core` to create the test logins again.

## Security rules

`firestore.rules` blocks all direct reads and writes. Mobile and Web never touch Firestore themselves. Every request goes through Core, which checks the user's login and role first. Core uses the Admin SDK, which isn't bound by the rules.

This means one place, Core, decides who can see and change what, and a user can't skip those checks by calling Firestore from their own code.

## Collections

What Core stores, and every field, is listed in `shared/contracts/firestore-schema.md`.