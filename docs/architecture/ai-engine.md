# AL-AI Engine Architecture

## Responsibility boundary

The AI Engine supplies advisory property valuation and committee output to
AL-Core. It does not authenticate users, persist the authoritative application,
change lifecycle state, approve lending or mint a loan note.

## Foundation phase - implemented

```mermaid
flowchart LR
    Core[AL-Core on port 5000] -->|POST /valuate| API[Flask AL-AI on port 5001]
    API --> Fixture[Reviewed synthetic fixture]
    Fixture --> API
    API -->|valuation + grouped report + decision| Core
    Core --> Mobile[AL-Mobile summary]
    Core --> Web[AL-Web audit console]
```

The endpoint is deterministic and makes no provider calls. Every response marks
itself as `synthetic_fixture`, retains limitations and requires human review.

## Target later-sprint architecture

```mermaid
flowchart TB
    Core[AL-Core] --> API[Validated AI API]
    API --> AVM[Supervised property AVM]
    API --> Graph[LangGraph committee workflow]

    Graph --> Affordability[Affordability Agent]
    AVM --> Valuation[Valuation Agent]
    Graph --> Macro[Market and Macro Researcher]
    Affordability --> Strategist[Underwriting Strategist]
    Valuation --> Strategist
    Macro --> Strategist

    Data[(Versioned cleaned dataset)] --> AVM
    Macro --> Primary[Primary-source macro evidence]
    Strategist --> Providers[Validated provider adapters]
    Providers --> Cloud1[Cloud LLM 1]
    Providers --> Cloud2[Cloud LLM 2]
    Providers --> Ollama[Local Ollama model]
    Strategist --> Decision[Advisory decision]
    Decision --> API
```

## Planned request flow

1. Core authenticates the caller and sends only required pseudonymous facts.
2. AI validates the versioned request.
3. The AVM returns an estimate, interval, model version and limitations.
4. Affordability calculations use verified numeric facts and versioned policy.
5. Macro evidence is time-stamped and checked for freshness.
6. The strategist receives structured evidence, not uncontrolled documents.
7. Provider responses are schema-validated and failures remain visible.
8. AI returns advisory valuation/report/decision sections to Core.
9. Core persists them and requires an authorised human underwriter action.

## Safety decisions

- AI recommendations never authorise lending.
- Applicant names and uploaded documents are unnecessary for the AVM contract.
- Missing, stale or failed evidence must fail visibly and conservatively.
- Raw datasets, credentials, model artefacts and personal data stay out of Git.
- Real outputs must record data/model/workflow versions and dated evidence.

