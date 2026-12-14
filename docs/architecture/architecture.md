# AL Architecture Overview

**Owner:** Jakub
**Status:** Final. Ports shown are local development defaults.

AL-Core is the hub. Apart from logging in with Firebase Auth, Mobile and Web
only ever talk to Core. Core talks to Firestore, the AI Engine and the
blockchain. Nothing else connects to them directly.

## 1. System view

```mermaid
flowchart LR
    Borrower([Borrower]) --> Mobile
    Staff([Broker / Underwriter]) --> Web

    subgraph Clients
        Mobile["AL-Mobile<br/>Android / Kotlin"]
        Web["AL-Web<br/>React + Vite :5173"]
    end

    Mobile -->|HTTP + Firebase ID token| Core
    Web -->|HTTP + Firebase ID token| Core

    subgraph Backend
        Core["AL-Core<br/>Node / Express :5000"]
        AI["AL-AI Engine<br/>Flask :5001"]
    end

    Core -->|POST /valuate, /stress-test| AI

    subgraph Firebase["Firebase (local emulators)"]
        Auth["Authentication :9099"]
        Firestore["Firestore :8080"]
    end

    Core --> Auth
    Core --> Firestore
    Mobile -.->|log in| Auth
    Web -.->|log in| Auth

    subgraph Ledger["Ledger (local Hardhat node :8545)"]
        Contract["LoanNote contract"]
    end

    Core -->|mint note, read audit hash| Contract
```

## 2. End-to-end journey

```mermaid
sequenceDiagram
    actor B as Borrower
    participant M as AL-Mobile
    participant C as AL-Core
    participant A as AL-AI Engine
    participant W as AL-Web
    actor U as Underwriter
    participant L as Ledger

    B->>M: Register, add a property and apply
    M->>C: POST /properties
    M->>C: POST /applications
    C->>C: Store LoanApplication (status: Applied)
    M->>C: POST /properties/:id/valuation
    C->>A: POST /valuate
    A-->>C: Valuation, agent report, committee decision
    C->>C: Store results (status: AI_Deliberated)
    U->>W: Open application in pipeline
    W->>C: GET agent-report and decision
    U->>W: Approve
    W->>C: POST /underwriter-decision
    C->>C: status: Underwriter_Approved
    W->>C: POST /mint
    C->>L: mintNote(...)
    L-->>C: Transaction hash
    C->>C: Store LoanNote and AuditRecord (status: Funded)
    M->>C: GET application
    C-->>M: Updated status
    M-->>B: Shows Funded
    W->>C: GET /audit/verify
    C->>C: Rehash the saved decision
    C->>L: auditHashOf(...)
    L-->>C: Stored hash
    C-->>W: match or changed fields
    U->>C: POST /close when the loan is repaid
    C->>C: status: Closed
```

## Local ports at a glance

| Service | Port |
|---|---|
| Firebase Emulator UI | 4000 |
| AL-Core (Express) | 5000 |
| AL-AI Engine (Flask) | 5001 |
| AL-Web (Vite dev server) | 5173 |
| Firestore emulator | 8080 |
| Hardhat node | 8545 |
| Auth emulator | 9099 |

## Rules this design enforces
- Mobile and Web never call the AI Engine or the ledger directly.
- Core is the only service that writes to Firestore and the ledger.
- The AI Engine only returns a recommendation. A human underwriter must approve
  before anything is minted.