//==================================================================
// Ledger (COR-06)
// The only file in Core that talks to the blockchain. Signs with Core's
// wallet and calls LoanNote.mintNote on the local Hardhat chain.
// Tests replace mintLoanNote with a fake, the same way the valuation
// tests use a fake AI.
//==================================================================

const {ethers} = require('ethers');

const LOAN_NOTE_ABI = [
    'function mintNote(bytes32 applicationKey, uint256 principalCents, uint256 aprBasisPoints, uint256 termYears, bytes32 auditHash) returns (uint256)',
    'function auditHashOf(bytes32 applicationKey) view returns (bytes32)',
    'event NoteMinted(uint256 indexed noteId, bytes32 indexed applicationKey, uint256 principalCents, uint256 aprBasisPoints, uint256 termYears, bytes32 auditHash)',
    'error NotOwner()',
    'error AlreadyMinted(bytes32 applicationKey)',
    'error InvalidNote()',
    'error NoteNotFound(bytes32 applicationKey)',
];

const LEDGER_TIMEOUT_MS = Number(process.env.LEDGER_TIMEOUT_MS || 60000);

//==================================================================
// The on-chain key for an application: keccak256 of its id, so the
// Firebase id itself is never stored on the blockchain
//==================================================================
function applicationKeyFor(applicationId){
    return ethers.id(applicationId);
}

//==================================================================
// Connects to the chain using the settings in .env. Throws if any are
// missing, so a misconfigured Core fails clearly instead of hanging.
//==================================================================
function connect(){
    const {LEDGER_RPC_URL, LEDGER_CHAIN_ID, LOAN_NOTE_ADDRESS, LEDGER_PRIVATE_KEY} = process.env;
    if (!LEDGER_RPC_URL || !LOAN_NOTE_ADDRESS || !LEDGER_PRIVATE_KEY){
        throw new Error('Ledger is not configured: set LEDGER_RPC_URL, LOAN_NOTE_ADDRESS and LEDGER_PRIVATE_KEY in .env');
    }
    const network = ethers.Network.from(Number(LEDGER_CHAIN_ID || 31337));
    const provider = new ethers.JsonRpcProvider(LEDGER_RPC_URL, network, {staticNetwork: network});
    provider.pollingInterval = 500;
    const wallet = new ethers.Wallet(LEDGER_PRIVATE_KEY, provider);
    const contract = new ethers.Contract(LOAN_NOTE_ADDRESS, LOAN_NOTE_ABI, wallet);
    return {provider, contract};
}

//==================================================================
// Stops a call that takes too long, e.g. if Hardhat is not running
//==================================================================
function withTimeout(promise, ms){
    let timer;
    const timeout = new Promise((_, reject) =>{
        timer = setTimeout(() => reject(new Error(`Ledger did not respond within ${ms} ms`)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

//==================================================================
// Works out which contract error caused a failed call. ethers only names
// custom errors for some calls, so the raw revert data is decoded here.
//==================================================================
function revertName(contract, err){
    if (err.revert && err.revert.name){
        return err.revert.name;
    }
    const data = err.data || (err.info && err.info.error && err.info.error.data);
    if (typeof data !== 'string'){
        return null;
    }
    try{
        const parsed = contract.interface.parseError(data);
        return parsed ? parsed.name : null;
    } catch (parseErr){
        return null;
    }
}

//==================================================================
// Mints a loan note and returns its token id and transaction hash.
// A duplicate mint comes back from the contract as AlreadyMinted and is
// thrown with status 409. Any other failure is thrown as it is.
//==================================================================
async function mintLoanNote({applicationId, principalCents, aprBasisPoints, termYears, auditHash}){
    const {provider, contract} = connect();
    const applicationKey = applicationKeyFor(applicationId);
    try{
        const receipt = await withTimeout((async () =>{
            const tx = await contract.mintNote(applicationKey, principalCents, aprBasisPoints, termYears, auditHash);
            return tx.wait();
        })(), LEDGER_TIMEOUT_MS);

        const minted = receipt.logs
            .map((log) =>{
                try{
                    return contract.interface.parseLog(log);
                } catch (err){
                    return null;
                }
            })
            .find((event) => event && event.name === 'NoteMinted');
        if (!minted){
            throw new Error('NoteMinted event not found in the transaction');
        }

        return {
            tokenId: minted.args.noteId.toString(),
            blockchainTxId: receipt.hash,
            applicationKey,
            contractAddress: await contract.getAddress(),
        };
    } catch (err){
        if (revertName(contract, err) === 'AlreadyMinted'){
            const duplicate = new Error('A loan note already exists on the ledger for this application');
            duplicate.status = 409;
            throw duplicate;
        }
        throw err;
    } finally{
        provider.destroy();
    }
}

//==================================================================
// COR-07: reads the audit hash stored on-chain for an application.
// Returns it as 64 hex characters without 0x, the same format Core
// saves in Firestore. Returns null if the application has no note.
//==================================================================
async function readAuditHash(applicationId){
    const {provider, contract} = connect();
    try{
        const hash = await withTimeout(contract.auditHashOf(applicationKeyFor(applicationId)), LEDGER_TIMEOUT_MS);
        return hash.slice(2);
    } catch (err){
        if (revertName(contract, err) === 'NoteNotFound'){
            return null;
        }
        throw err;
    } finally{
        provider.destroy();
    }
}

module.exports = {mintLoanNote, readAuditHash, applicationKeyFor};
