# AL Known-Fault Register

Faults and gaps we know about at submission. Every entry has an owner and a status. Add yours in the same format.

| ID | Area | Fault | How to reproduce | Impact | Workaround | Owner | Status |
|---|---|---|---|---|---|---|---|
| KF-01 | Core | If the chain mint succeeds but the Firestore write straight after fails, the note is on-chain but the application stays `Underwriter_Approved`. A retry gets 409 `AlreadyMinted` | Stop the Firestore emulator between the chain call and the transaction in `POST /applications/:id/mint` | The application can't be minted or marked `Funded` | Restart the Hardhat node, deploy again and mint again. Fix planned: read the existing note back from the chain and finish the Firestore write | Jakub | Open, planned for final code |
| KF-02 | Ledger | Restarting the Hardhat node wipes the chain. Loans minted before the restart verify as `match: false` with `chainHash: null` | Mint, restart `npm run node`, call `GET /applications/:id/audit/verify` | Old loans can't be verified on a fresh chain | Deploy again and mint new applications before a demo | Jakub | Accepted. A local chain is a project constraint |
| KF-03 | Core | No route moves a loan from `Funded` to `Closed` | n/a | The last lifecycle status can't be reached | None | Jakub | Open, planned for final code |
| KF-04 | Web | Wireframes were created before development began and the project scope was fully realised. | Check `docs\wireframes\web` | User flows for use cases that have wireframes are inaccurate. Features like the Macro Stress Test and the Messaging System do not have wireframes at all. | Run the web application and experience the interactive user flow. | Victor | Accepted for Sprint 3 |