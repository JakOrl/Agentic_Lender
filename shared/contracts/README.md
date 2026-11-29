# AL Shared Contracts

The documents every subsystem builds against. If code and these documents disagree, the code is wrong or the document must be updated in the same PR.

Owner: Jakub

| File | What it does |
|---|---|
| `api-contract.md` | Every Core route: who can call it, request and response shapes, and error codes |
| `firestore-schema.md` | Every Firestore collection and field Core stores, the application lifecycle and the roles |
| `ai-schema.md` | The request and response format between Core and the AI Engine. Owned by Adam |