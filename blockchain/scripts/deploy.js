// ==================================================================
// Deploys LoanNote to the chain Hardhat is pointed at.
// Local use: run `npx hardhat node` in one window, then
// `npm run deploy:local` in another, and copy the printed address
// into services/core/.env as LOAN_NOTE_ADDRESS
// ==================================================================

const hre = require("hardhat");

async function main() {
  const [owner] = await hre.ethers.getSigners();
  const loanNote = await hre.ethers.deployContract("LoanNote");
  await loanNote.waitForDeployment();
  const address = await loanNote.getAddress();

  console.log("LoanNote deployed to:", address);
  console.log("Owner (Core's minting wallet):", owner.address);
  console.log("");
  console.log("Add this to services/core/.env:");
  console.log(`LOAN_NOTE_ADDRESS=${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});