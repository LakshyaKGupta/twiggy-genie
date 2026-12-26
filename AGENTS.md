# Twiggy Genie

Read docs/PRD.md before project work. The owner's latest decisions below govern delivery. When the original grading brief or dataset README conflicts with the PRD, tell the owner and correct the PRD. Preserve and report discrepancies between the files and the README.

## Delivery

Target submission by 9 PM IST on 27 December 2026. The deadline is 11:59 PM IST that day. Keep mandatory items M1–M6, deployment, README, ARCHITECTURE.md, tests, docs/WALKTHROUGH.md and a three-line submission description within 600 characters. Use polling. Omit preference memory, SSE, other bonuses, dark mode and the countdown timer. The owner approved the voice pilot after the core checks passed. Voice transcripts are editable drafts and checkout requires on-screen confirmation.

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

The owner approved DATA.md. Use a configurable travel speed of 20 km/h by default. Enforce hours and report next opening when nothing is open. EVAL_NOW is eval-only. Only an explicit user budget can replace the hard profile cap. Exercise high-value confirmation with a higher budget explicitly supplied by the user. Disclose the 13 distinct texts in the 40 source intents and report extra scripted cases separately.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
