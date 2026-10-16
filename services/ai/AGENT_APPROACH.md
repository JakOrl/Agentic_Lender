# Agent approach decision — 5 October 2026

Proposed approach for later development: use LangGraph for the four-component committee. Week 1 implements the independently testable supervised model and keeps the existing Flask fixture stable. This proposal is not a team-approved decision.

The supplied GroupProject-Year3-2026.pdf, pages 2–3, explicitly requires CrewAI, AutoGen or LangGraph, four named agent roles, external market research, two cloud APIs and Ollama. Plain Python alone is not the final compliant architecture. Sprint1_Adam_AI.md asks for the approach decision this week and permits framework adoption in Sprint 2; it places real market evidence in AI-06 and provider diversity in AI-09.

LangGraph supports structured state and mixing deterministic calculations with model-driven steps: https://docs.langchain.com/oss/python/langgraph/overview (checked 5 October 2026). No framework, provider calls or live market research are claimed as implemented in this Week 1 delivery.

Planned flow: validated Core input → valuation node + affordability node + market researcher node → underwriting strategist → schema validation → response. Deterministic numerical functions remain plain Python beneath the graph. Market evidence records source/date; placeholders remain explicit. The strategist may recommend but humanReviewRequired remains true. Core owns persistence and all status changes.

No additional subscriptions or paid services are needed for Week 1. Keep schemaVersion 1.0.0 and the existing three output sections. Coordinate any optional fields with Jakub. Cloud adapters and Ollama remain later sprint work; no credentials belong in Git.

Integration limitation: the fixture request uses generic propertyType="house", whereas training has Detached, Semi-D, Terrace and other subtypes. Do not silently invent a subtype. An input-compatibility strategy must be agreed before replacing the fixture. Current CLI predictions accept inspected dataset categories.

Team notification: this decision is documented but has not been sent to the group chat. Adam must share it or explicitly authorise a send.
