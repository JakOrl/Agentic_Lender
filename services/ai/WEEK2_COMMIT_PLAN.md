# Week 2 commit and review plan

Base: `55efaa3` on `AL_AI`. Adam authorised direct editing, no new code comments, AI disclosure, and about 700 changed lines for this package. No push or PR is authorised by this document.

| Order | Local change | Independent validation |
|---|---|---|
| 1 — AI-05 | `service_model.py`, its tests, aggregate metrics and disclosure | 28 tests pass; fixture service still works |
| 2 — AI-04/AI-07/AI-08/GRN-01 | committee components, tests, BER proposal and disclosure | 32 tests pass; no API switch yet |
| 3 — AI-05/AI-08 | Flask modes/integration, API tests, contract, README and handoff | 38 tests pass; local HTTP smoke; whitespace and artifact checks |

Commits 1 and 2 are `148d8c2` (208 additions) and `742a404` (210 additions). Final commit sizes and the entire diff are checked before committing; count additions plus deletions, including tests/docs/reports. Raw CSVs, joblib models, caches, environments and `WEEK1_COMMIT_PLAN.md` are excluded.

For one PR, the size is the cumulative branch diff, not the size of its largest commit. Alternatively review these three stages incrementally, merging one before publishing the next; keep the branch `AL_AI` and do not create story branches automatically. Runtime failure handling and model tests must remain with their implementation.

Before publishing: review every block with Adam, disclose OpenAI Codex and `gpt-6.1-sol` plus affected files in the PR description, and get Jakub's contract review. No new comments were authored in code. Team confirmation, actual PR review and merge remain separate steps.

Handoff draft: `/valuate` now returns `model_demo` with the existing 1.0.0 shape and four sections. It adds availability/assumption flags and optional net-income/cost inputs; the old fixture requires explicit selection. Please review sentinel semantics before merging and test Core persistence/status handling separately. The BER rule is proposed, not agreed or applied.

Final audit: 694 changed lines across 14 files; the three stages contain 208, 210 and 276 changed lines. All checks are local; nothing has been pushed.
