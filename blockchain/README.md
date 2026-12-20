# AL Ledger

The blockchain part of Agentic Lender. When an underwriter approves a loan, Core mints it here as a loan note, with a SHA-256 hash of the approved decision, so the record can't be quietly changed afterwards.

The live deployment uses the LoanNote contract on Sepolia, a free Ethereum test network. For development it runs on a local Hardhat chain, either with Docker Compose or with `npm run node`. No real money either way.

Owner: Jakub

## Files and folders

| Path | What it does |
|---|---|
| `contracts/LoanNote.sol` | The loan note contract. Only the owner (Core's wallet) can mint, each application can only be minted once, and zero values are rejected. Stores the principal in cents, the APR in basis points, the term and the audit hash |
| `test/LoanNote.test.js` | Contract tests: owner, minting, stored details, numbering, non-owner rejected, duplicate rejected, zero values rejected, unminted application |
| `scripts/deploy.js` | Deploys `LoanNote` and prints the address to put in Core's `.env` |
| `hardhat.config.js` | Hardhat settings. Solidity 0.8.28, and the `sepolia` network, which reads `SEPOLIA_RPC_URL` and `LEDGER_PRIVATE_KEY` from the environment |
| `package.json` | Hardhat dependencies and scripts |
| `Dockerfile` | The ledger image for Docker Compose: Node 20, the packages installed and the contract compiled at build time |
| `.dockerignore` | Keeps `node_modules`, build output and `.env` out of the image |
| `scripts/start-ledger.sh` | What the container runs: starts the node, waits for it, deploys `LoanNote`, then keeps the node running |

## Setup

1. `npm install`
2. `npm test` compiles the contract and runs the tests

## Running it with Core

### With Docker Compose

From the repository root, with Docker Desktop running:
```
docker compose up --build
```
The `ledger` service starts the node on port 8545 and deploys `LoanNote`. It's ready when the log shows `LoanNote deployed to: 0x5FbDB2315678afecb367f032d93F642f64180aa3`, and it shows as healthy in `docker compose ps`. Then set `services/core/.env` as in step 3 below, with the Account #0 key from `docker compose logs ledger`. Stop it with `docker compose down`.

Every start is a fresh chain with the contract deployed again at the same address, so `.env` doesn't change.

### Without Docker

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

The local chain forgets everything when it stops, so after restarting `npm run node`, deploy again. The first deploy on a fresh chain always gets the same address.

### On Sepolia (live)

The live contract is at `0x2fAA18e81Ad6194f921cf5142D6489753f9AE026` (https://sepolia.etherscan.io/address/0x2fAA18e81Ad6194f921cf5142D6489753f9AE026). Unlike the local chain, it keeps its loan notes for good, so it only needs deploying once.

To deploy it again, for example after changing the contract:

1. Make a wallet for Core. Its address is public, its private key is not:
   ```
   node -e "const w=require('ethers').Wallet.createRandom(); console.log(w.address); console.log(w.privateKey)"
   ```
2. Send it free test ETH from a Sepolia faucet, such as the Google Cloud Web3 faucet.
3. In this folder, in PowerShell:
   ```powershell
   $env:SEPOLIA_RPC_URL = "https://ethereum-sepolia-rpc.publicnode.com"
   $env:LEDGER_PRIVATE_KEY = "<the wallet's private key>"
   npx hardhat run scripts/deploy.js --network sepolia
   ```
4. On Render, set Core's `LEDGER_RPC_URL` to the same RPC URL, `LEDGER_CHAIN_ID` to `11155111`, `LOAN_NOTE_ADDRESS` to the printed address and `LEDGER_PRIVATE_KEY` to the same key. Only the wallet that deployed the contract can mint, so Core must use that key.

A mint on Sepolia takes about 15 to 30 seconds while the transaction is confirmed. Core waits up to 60 seconds (`LEDGER_TIMEOUT_MS`).

## Contract

| Function | Who | What |
|---|---|---|
| `mintNote(applicationKey, principalCents, aprBasisPoints, termYears, auditHash)` | Owner only | Mints a note and emits `NoteMinted`. Reverts with `NotOwner`, `AlreadyMinted` or `InvalidNote` |
| `isMinted(applicationKey)` | Anyone | True if the application has a note |
| `auditHashOf(applicationKey)` | Anyone | The stored audit hash. Reverts with `NoteNotFound` if not minted. Used by COR-07 |
| `notes(noteId)`, `noteIdByApplication(applicationKey)` | Anyone | Read a note |

`applicationKey` is `keccak256` of the application id, so the Firebase id itself is never stored on-chain.