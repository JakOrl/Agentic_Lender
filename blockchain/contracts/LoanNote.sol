// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract LoanNote {
    struct Note {
        uint256 principal;
        uint256 apr;          // basis points, e.g. 450 = 4.50%
        uint256 termYears;
        string borrowerPublicId;
    }

    mapping(uint256 => Note) public notes;
    uint256 public nextNoteId;

    event NoteMinted(uint256 indexed noteId, string borrowerPublicId);

    function mintNote(
        uint256 _principal,
        uint256 _apr,
        uint256 _termYears,
        string calldata _borrowerPublicId
    ) external returns (uint256) {
        uint256 noteId = nextNoteId++;
        notes[noteId] = Note(_principal, _apr, _termYears, _borrowerPublicId);
        emit NoteMinted(noteId, _borrowerPublicId);
        return noteId;
    }
}