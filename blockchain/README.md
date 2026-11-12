# AL Ledger

The blockchain part of Agentic Lender. When an underwriter approves a loan, Core mints it here as a loan note, with a SHA-256 hash of the approved decision, so the record can't be quietly changed afterwards.

It runs on a local Hardhat chain only. No real network and no real money.

Owner: Jakub

## Files and folders

| Path | What it does |
|---|---|
| `contracts/LoanNote.sol` | The loan note contract. Only the owner (Core's wallet) can mint, each application can only be minted once, and zero values are rejected. Stores the principal in cents, the APR in basis points, the term and the audit hash |
| `test/LoanNote.test.js` | Contract tests: owner, minting, stored details, numbering, non-owner rejected, duplicate rejected, zero values rejected, unminted application |
| `scripts/deploy.js` | Deploys `LoanNote` and prints the address to put in Core's `.env` |
| `hardhat.config.js` | Hardhat settings. Solidity 0.8.28 |
| `ignition/` | Hardhat's template example module. Not used |
| `package.json` | Hardhat dependencies and scripts |

## Setup

1. `npm install`
2. `npm test` compiles the contract and runs the tests

## Running it with Core

1. In this folder, start a local chain and leave it running:
   ```
   npm run node
   ```
   It prints 20 test accounts. Account #0 is the deployer and owner.
2. In a second window, in this folder:
   ```
   npm run deploy:local
   ```
3. In `services/core/.env`, set:
   ```
   LEDGER_RPC_URL=http://127.0.0.1:8545
   LEDGER_CHAIN_ID=31337
   LOAN_NOTE_ADDRESS=<the address printed by the deploy>
   LEDGER_PRIVATE_KEY=<Account #0's private key printed by npm run node>
   ```
   These are Hardhat's public test keys. Never put a real key in `.env`, and never commit `.env`.
4. Restart Core.

The local chain forgets everything when it stops, so after restarting `npm run node`, deploy again and update `LOAN_NOTE_ADDRESS`.

## Contract

| Function | Who | What |
|---|---|---|
| `mintNote(applicationKey, principalCents, aprBasisPoints, termYears, auditHash)` | Owner only | Mints a note and emits `NoteMinted`. Reverts with `NotOwner`, `AlreadyMinted` or `InvalidNote` |
| `isMinted(applicationKey)` | Anyone | True if the application has a note |
| `auditHashOf(applicationKey)` | Anyone | The stored audit hash. Reverts with `NoteNotFound` if not minted. Used by COR-07 |
| `notes(noteId)`, `noteIdByApplication(applicationKey)` | Anyone | Read a note |

`applicationKey` is `keccak256` of the application id, so the Firebase id itself is never stored on-chain.