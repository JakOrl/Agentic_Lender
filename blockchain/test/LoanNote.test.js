// ==================================================================
// COR-06 contract tests, run with: npx hardhat test
// ==================================================================

const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const APPLICATION_KEY = ethers.id("app_seed_3");
const OTHER_KEY = ethers.id("app_seed_1");
const AUDIT_HASH = "0x" + "ab".repeat(32);

// ==================================================================
// Deploys a fresh contract for each test. The first signer is the owner.
// ==================================================================
async function deployFixture() {
  const [owner, stranger] = await ethers.getSigners();
  const loanNote = await ethers.deployContract("LoanNote");
  await loanNote.waitForDeployment();
  return { loanNote, owner, stranger };
}

function mint(loanNote, key = APPLICATION_KEY, overrides = {}) {
  const note = { principalCents: 40000000n, aprBasisPoints: 375n, termYears: 35n, auditHash: AUDIT_HASH, ...overrides };
  return loanNote.mintNote(key, note.principalCents, note.aprBasisPoints, note.termYears, note.auditHash);
}

describe("LoanNote", function () {
  it("sets the deployer as the owner", async function () {
    const { loanNote, owner } = await loadFixture(deployFixture);
    expect(await loanNote.owner()).to.equal(owner.address);
  });

  it("lets the owner mint a note and emits NoteMinted", async function () {
    const { loanNote } = await loadFixture(deployFixture);
    await expect(mint(loanNote))
      .to.emit(loanNote, "NoteMinted")
      .withArgs(1n, APPLICATION_KEY, 40000000n, 375n, 35n, AUDIT_HASH);
  });

  it("stores the note details", async function () {
    const { loanNote } = await loadFixture(deployFixture);
    await mint(loanNote);
    const note = await loanNote.notes(1n);
    expect(note.applicationKey).to.equal(APPLICATION_KEY);
    expect(note.principalCents).to.equal(40000000n);
    expect(note.aprBasisPoints).to.equal(375n);
    expect(note.termYears).to.equal(35n);
    expect(note.auditHash).to.equal(AUDIT_HASH);
    expect(await loanNote.isMinted(APPLICATION_KEY)).to.equal(true);
    expect(await loanNote.auditHashOf(APPLICATION_KEY)).to.equal(AUDIT_HASH);
  });

  it("numbers notes from 1 upwards", async function () {
    const { loanNote } = await loadFixture(deployFixture);
    await mint(loanNote, APPLICATION_KEY);
    await mint(loanNote, OTHER_KEY);
    expect(await loanNote.noteIdByApplication(APPLICATION_KEY)).to.equal(1n);
    expect(await loanNote.noteIdByApplication(OTHER_KEY)).to.equal(2n);
  });

  it("rejects a mint from anyone but the owner", async function () {
    const { loanNote, stranger } = await loadFixture(deployFixture);
    await expect(mint(loanNote.connect(stranger))).to.be.revertedWithCustomError(loanNote, "NotOwner");
  });

  it("rejects a second note for the same application", async function () {
    const { loanNote } = await loadFixture(deployFixture);
    await mint(loanNote);
    await expect(mint(loanNote))
      .to.be.revertedWithCustomError(loanNote, "AlreadyMinted")
      .withArgs(APPLICATION_KEY);
  });

  it("rejects zero values", async function () {
    const { loanNote } = await loadFixture(deployFixture);
    await expect(mint(loanNote, APPLICATION_KEY, { principalCents: 0n })).to.be.revertedWithCustomError(loanNote, "InvalidNote");
    await expect(mint(loanNote, APPLICATION_KEY, { aprBasisPoints: 0n })).to.be.revertedWithCustomError(loanNote, "InvalidNote");
    await expect(mint(loanNote, APPLICATION_KEY, { termYears: 0n })).to.be.revertedWithCustomError(loanNote, "InvalidNote");
    await expect(mint(loanNote, APPLICATION_KEY, { auditHash: ethers.ZeroHash })).to.be.revertedWithCustomError(loanNote, "InvalidNote");
    await expect(mint(loanNote, ethers.ZeroHash)).to.be.revertedWithCustomError(loanNote, "InvalidNote");
  });

  it("reports an application with no note", async function () {
    const { loanNote } = await loadFixture(deployFixture);
    expect(await loanNote.isMinted(APPLICATION_KEY)).to.equal(false);
    await expect(loanNote.auditHashOf(APPLICATION_KEY)).to.be.revertedWithCustomError(loanNote, "NoteNotFound");
  });
});
