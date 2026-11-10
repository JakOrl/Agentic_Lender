# AI committee approach

**Current implementation, 23 October 2026:** plain Python components for
affordability, valuation, an explicit market placeholder and underwriting.
`committee.build_report` combines them into the existing three response objects.
The numerical calculations remain independently testable and the recommendation
always requires human review. There are no LLM calls or live agent framework.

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
APIs and local Ollama inference. LangGraph is the proposed wrapper for the
existing numerical functions, not an implemented framework or recorded team decision.

Proposed later flow: validated input -> valuation and affordability nodes ->
dated market evidence -> underwriting strategist -> schema-checked advisory
response. Keep persistence and lifecycle changes in Core. Preserve existing
field names and review response additions with Jakub before merge. Provider
selection must stay within the agreed budget; credentials do not belong in Git.
