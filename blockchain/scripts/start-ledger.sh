#!/bin/sh
# ==================================================================
# Ledger start-up for Docker Compose
# Starts the Hardhat node, waits until it answers, deploys LoanNote,
# then keeps the node running. The first deploy on a fresh chain is
# always at 0x5FbDB2315678afecb367f032d93F642f64180aa3, so
# LOAN_NOTE_ADDRESS in services/core/.env never needs changing
# ==================================================================

rm -f /tmp/deployed

npx hardhat node --hostname 0.0.0.0 &
NODE_PID=$!

until node -e "fetch('http://127.0.0.1:8545',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]})}).then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"; do
  sleep 1
done

if ! npx hardhat run scripts/deploy.js --network localhost; then
  kill $NODE_PID
  exit 1
fi
touch /tmp/deployed

wait $NODE_PID
