# AI committee approach

**Initial implementation, 23 October 2026:** plain Python components for
affordability, valuation, an explicit market placeholder and underwriting.
`committee.build_report` combines them into the existing three response objects.
The numerical calculations remain independently testable and the recommendation
always requires human review. This initial implementation uses plain Python.

**AI-06 follow-up, 9 November 2026:** `market_evidence.py` now refreshes an
official ECB rate into a dated local snapshot. The market component reads it
without outbound valuation calls and reports fresh/stale/missing/invalid states.
This adds sourced context while the pricing assumptions and human decision
boundary stay unchanged. See [the AI-06 guide](README.md#sprint-2-market-evidence-ai-06).

The original Sprint 1 AI guide permits plain Python first and framework adoption
in Sprint 2. Its AI-06 market-evidence work and later provider integration remain
separate from this Sprint 1 report shape. Generic `house`/`apartment` inputs are
now handled by `service_model.py`; the original subtype baseline remains available.

The final project brief (GroupProject-Year3-2026.pdf, pages 2-3) requires CrewAI,
AutoGen or LangGraph, four agent roles, external market research, two cloud LLM
APIs and local Ollama inference. The implementation below uses LangGraph around
the existing numerical functions.

**Local-model follow-up, 11 November 2026:** `AI_LLM_PROVIDER=ollama` now calls
local `qwen3:1.7b` once after `committee.build_report`. Qwen receives qualitative
case facts and produces explanations for the four sections and committee
reasoning. The service validates the model identity, completion, schema,
length, text and echoed recommendation before merging narrative fields.
Python retains numerical calculations, recommendation labels, conditions and
risk flags. Model and prompt provenance is stored inside `agentReport.generation`
so Core retains it. Provider failures return 503 and Core leaves the application
`Applied`. The default provider `none` uses the existing Python report.

This single-call local mode is available alongside the graph workflow below.
See the [local Qwen guide](README.md#local-qwen-explanations).

**Cloud/framework follow-up, 11 November 2026:** `agent_workflow.py` runs a
LangGraph with affordability, valuation, market and underwriting roles. Groq
analyses affordability; local Qwen analyses valuation; Gemini analyses evidence
retrieved by the ECB/CBI tool. These nodes run concurrently. The Groq strategist
receives all three actual analyses and the calculated policy result, then
produces the credit-memo synthesis.

Models select supplied concern, condition and source identifiers. The service
validates these and resolves them into the report's actual warnings, checks and
evidence. Python supplies numerical results and uses the most cautious policy
and agent recommendation. A calculated decline cannot be upgraded. Disagreement
and incomplete market research add human-review conditions. The report records
role/model/prompt provenance, timings, attempts, source dates and the memo.

The default cloud models are Groq `openai/gpt-oss-20b` and Gemini
`gemini-3.5-flash-lite`. Flash-Lite was selected after live Gemini Flash requests
exceeded the service deadline. The overall graph deadline is twenty-five seconds,
with at most one correction/transient retry per role inside that budget.
Authentication, missing keys, quota, malformed output and timeout failures
return 503. Core retains responsibility for persistence and status transitions.

Model clients support the same schemas and outward AL response shape. The
comparison command runs identical fictional cases through each provider. The
standalone Python report, existing Ollama explanation mode and Python stress
test remain available. Regulatory eligibility is still unassessed and the
property model remains a listing-price proxy. Human underwriting review is
mandatory. See the [committee guide](README.md#cloud-models-and-langgraph-committee-ai-09).
