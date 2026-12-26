# Twiggy Genie

Read docs/PRD.md before project work. The owner's latest decisions below govern delivery. When the original grading brief or dataset README conflicts with the PRD, tell the owner and correct the PRD. Preserve and report discrepancies between the files and the README.

## Delivery

Target submission by 9 PM IST on 27 December 2026. The deadline is 11:59 PM IST that day. Keep mandatory items M1–M6, deployment, README, ARCHITECTURE.md, tests, docs/WALKTHROUGH.md and a three-line submission description within 600 characters. Use polling. Omit preference memory, SSE, bonuses, dark mode, the countdown timer and visual polish.

State the problem, constraints, approach, files and verification before each phase. Stop once after docs/DATA.md for approval. Once approved, continue through the remaining in-scope phases without waiting. Ask only when a choice affects safety or the graded contract.

Use the simplest solution that preserves the architecture. Inspect real data, installed types or current official docs before relying on a field or API. Pin dependencies and commit the lockfile. Keep secrets out of git and keep .env.example current. After each phase run available typecheck, lint and tests, check edge cases, simplify, update HANDOFF.md and commit. Report failed and unavailable checks. Preserve every test and eval case. Record each decision, rejected alternative, reason and failure mode in plain English in docs/WALKTHROUGH.md.

## Invariants

1. Enforce safety in server code in lib/core.
2. REST and MCP call the same core functions.
3. Genie reaches commerce only through authenticated MCP.
4. Obtain userId only from a verified token or session.
5. Place only against a valid, unexpired, unused confirmation for the owner's exact cart.
6. Keep restaurant free text away from the model. Screen every name during profiling and replace any instruction-like name with a neutral label in served data. Server rules still apply if screening misses a name.
7. Block dishes with missing or unclear allergen or diet data.
8. Store integer paise and compute money only on the server.

Store temporary restrictions on the user's active cart. Any tool call carrying exclude_allergens, including search, adds to them. Restrictions only tighten. Clear temporary restrictions after successful placement or two idle hours. Preserve profile restrictions. Clients sharing a user share cart state and restrictions. Test across clients, concurrent calls, placement and idle expiry.

Run direct MCP safety and contract tests first. Measure end-to-end performance after Genie runs.
