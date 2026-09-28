const hre = require("hardhat");

async function main() {
  const loanNote = await hre.ethers.deployContract("LoanNote");
  await loanNote.waitForDeployment();
  console.log("LoanNote deployed to:", await loanNote.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});