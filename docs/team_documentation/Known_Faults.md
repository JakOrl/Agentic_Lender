# AL Known-Fault Register

Faults and gaps we know about at submission. Every entry has an owner and a status. Add yours in the same format.

| ID | Area | Fault | How to reproduce | Impact | Workaround | Owner | Status |
|---|---|---|---|---|---|---|---|
| KF-01 | Core | If the chain mint succeeds but the Firestore write straight after fails, the note is on-chain but the application stays `Underwriter_Approved`. A retry gets 409 `AlreadyMinted` | Stop the Firestore emulator between the chain call and the transaction in `POST /applications/:id/mint` | The application can't be minted or marked `Funded` | Restart the Hardhat node, deploy again and mint again | Jakub | Not fixed. Future work: on `AlreadyMinted`, read the note back from the chain and finish the Firestore write |
| KF-02 | Ledger | Restarting the Hardhat node wipes the chain. Loans minted before the restart verify as `match: false` with `chainHash: null` | Mint, restart `npm run node`, call `GET /applications/:id/audit/verify` | Old loans can't be verified on a fresh chain | Deploy again and mint new applications before a demo | Jakub | Accepted. A local chain is a project constraint |
| KF-03 | Core | No route moved a loan from `Funded` to `Closed` | n/a | The last lifecycle status couldn't be reached | n/a | Jakub | FIXED 14 Dec 2026: `POST /applications/:id/close` |
| KF-04 | Core | Messages don't update instantly. Web and Mobile check for new messages every 10 seconds, so a reply can take up to 10 seconds to show | Send a message on Mobile with the Web thread open and watch how long it takes to appear | A new message appears after up to 10 seconds, not straight away | Tap Refresh on Mobile, or reload the thread on Web | Jakub, Victor, Luka | Accepted for Sprint 3 |