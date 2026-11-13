// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// ==================================================================
// LoanNote (COR-06)
// Records each approved loan on-chain as a numbered note.
// Only the owner (the wallet that deployed it, which is Core) can mint,
// each application can only be minted once, and every note stores the
// SHA-256 hash of the approved decision so it can be checked later (COR-07).
// ==================================================================
contract LoanNote {

    // ==================================================================
    // One minted loan. Money is in cents and the APR in basis points,
    // because Solidity has no decimals (375 basis points = 3.75%).
    // applicationKey is keccak256 of the application id, so the
    // Firebase id itself never goes on-chain.
    // ==================================================================
    struct Note {
        bytes32 applicationKey;
        uint256 principalCents;
        uint256 aprBasisPoints;
        uint256 termYears;
        bytes32 auditHash;
        uint256 mintedAt;
    }

    address public immutable owner;
    uint256 public nextNoteId;

    mapping(uint256 => Note) public notes;
    mapping(bytes32 => uint256) public noteIdByApplication;

    event NoteMinted(
        uint256 indexed noteId,
        bytes32 indexed applicationKey,
        uint256 principalCents,
        uint256 aprBasisPoints,
        uint256 termYears,
        bytes32 auditHash
    );

    error NotOwner();
    error AlreadyMinted(bytes32 applicationKey);
    error InvalidNote();
    error NoteNotFound(bytes32 applicationKey);

    // ==================================================================
    // Note ids start at 1, so 0 in noteIdByApplication means "not minted"
    // ==================================================================
    constructor() {
        owner = msg.sender;
        nextNoteId = 1;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    // ==================================================================
    // Mints a note for an approved application. Rejects anyone but the
    // owner, any zero value, and a second note for the same application.
    // ==================================================================
    function mintNote(
        bytes32 applicationKey,
        uint256 principalCents,
        uint256 aprBasisPoints,
        uint256 termYears,
        bytes32 auditHash
    ) external onlyOwner returns (uint256 noteId) {
        if (
            applicationKey == bytes32(0) ||
            auditHash == bytes32(0) ||
            principalCents == 0 ||
            aprBasisPoints == 0 ||
            termYears == 0
        ) revert InvalidNote();
        if (noteIdByApplication[applicationKey] != 0) revert AlreadyMinted(applicationKey);

        noteId = nextNoteId++;
        noteIdByApplication[applicationKey] = noteId;
        notes[noteId] = Note(applicationKey, principalCents, aprBasisPoints, termYears, auditHash, block.timestamp);

        emit NoteMinted(noteId, applicationKey, principalCents, aprBasisPoints, termYears, auditHash);
    }

    // ==================================================================
    // True if this application already has a note
    // ==================================================================
    function isMinted(bytes32 applicationKey) external view returns (bool) {
        return noteIdByApplication[applicationKey] != 0;
    }

    // ==================================================================
    // The audit hash stored for an application, used by COR-07 to check
    // the saved decision has not been changed since it was minted
    // ==================================================================
    function auditHashOf(bytes32 applicationKey) external view returns (bytes32) {
        uint256 noteId = noteIdByApplication[applicationKey];
        if (noteId == 0) revert NoteNotFound(applicationKey);
        return notes[noteId].auditHash;
    }
}