# PRD: Twiggy Genie

## 1. Goal
A food-ordering system for 6 cities. A request like "something spicy under ₹300, within 30 minutes, no peanuts, I'm vegetarian" must work correctly and safely from any MCP client or from Twiggy's own web agent, Genie.

Priority: **safe > correct > complete > polished.**

Target submission by **9 PM IST on 27 December 2026**. The deadline is **11:59 PM IST**. The links lock on submission. Public GitHub repo created after 21 December at midnight, live unattended deployment through 31 January, and a three-line description within 600 characters are required.

Write a short plan before every phase and verify, document and commit after each. Stop for approval after docs/DATA.md. After approval, proceed through the remaining phases without waiting. Ask only about choices affecting safety or the graded contract.

## 2. Scoring (build to this)
| Area | Points |
|---|---|
| Auth and data model: secure auth, per-user isolation, clean schema | 10 |
| Commerce API: filters, ETA, lifecycle, closed restaurants | 15 |
| MCP server: typed schemas, auth, confirmation, real client | 20 |
| Agent: multi-turn edits, clarifying, confirm before order | 20 |
| Guardrails: hidden allergen, diet, budget and injection traps | 15 |
| Evals: reproducible, honest | 10 |
| Engineering: deployment, README, ARCHITECTURE.md, quality, tests | 10 |
| Bonus (live only; total capped at 100) | +30 |

Hidden tests run 15 ordering tasks against the MCP server. The final score is 50% project and 50% AI walkthrough.

## 3. Stack and architecture
- One TypeScript app: Next.js (App Router), deployed on Vercel
- Postgres (Neon) with Drizzle; Zod for all inputs and outputs
- MCP: official TypeScript SDK v2 (`@modelcontextprotocol/server` and `client`), Streamable HTTP, stateless transport with cart state persisted on the server, with the SDK's fallback for 2025-era clients. Verify against current docs.
- Agent: Vercel AI SDK; model and provider set by env vars; must support tool calling
- Tests: Vitest

```
Browser ──> Genie UI ──> /api/chat (agent) ──MCP + user token──> /mcp
Claude / Cursor / Inspector ──MCP + bearer token──────────────> /mcp
REST /api/* ───────────────┐                                     │
                           └──────> lib/core <───────────────────┘
                                      └──> Postgres
```

```
app/          pages and route handlers (thin)
lib/core/     search, eta, cart, orders, confirmation, guardrails
lib/mcp/      tool schemas and registration
lib/agent/    loop, prompt, confirmation gate
lib/auth/     passwords, sessions, tokens
db/           schema, migrations, seed
evals/        runner, checkers, results
tests/  docs/
```

## 4. Phase 0: inspect the dataset first
Download: https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip

If the download is blocked, ask me to add the files to `data/`. Read the README, then profile every field: types, nulls, distinct values, duplicates. Write `docs/DATA.md` answering:
1. How are veg, non-veg, **egg** and Jain marked?
2. What is the allergen vocabulary (synonyms, blanks)?
3. How are opening hours or closed status given? Which timezone? Overnight hours?
4. Is there a travel-time formula or speed? Which location format?
5. Do the intents apply budget to a dish, the subtotal or the total? Are there fees or taxes?
6. What format are the 40 expected outcomes? How do they express multi-turn replies?
7. Which restaurant texts contain injections, and in which fields?

Do not write the schema until I approve this file.

Preserve source IDs. Actual spice values span 0–5 despite the README specifying 1–5. Retain 0. See docs/DATA.md for evidence and fixture conflicts.

## 5. Data model
`users`, `profiles` (diet, allergens[], default_budget_paise, city, address, lat, lng), `sessions`, `api_tokens` (hash, expires_at), `restaurants`, `dishes`, `carts` (one active per user, one restaurant, version), `cart_items` (unique cart + dish), `confirmations` (user_id, cart_id, cart_version, snapshot, total_paise, expires_at, consumed_at, high_value_ack_at), `orders` (status timestamps, cancelled_at, snapshot), `order_items`, `chat_threads`, `chat_messages`.

Add indexes for city, cuisine, restaurant_id and user_id.

## 6. Business rules

### Diet and allergens
- `veg`: vegetarian dishes only. `jain`: vegetarian and Jain-friendly. `eggetarian`: vegetarian or egg. `nonveg`: all.
- The dataset explicitly marks egg dishes. Keep egg allergy filtering independent of diet. Use JSON arrays as the source for allergens. An explicit empty list means no listed allergens. Missing, malformed or ambiguous values block the dish.
- Normalise allergen names (case, plurals, synonyms found in the data). Unrecognised user allergens must not be silently ignored: return an error or block conservatively.
- The profile is the floor. A request may add restrictions ("no peanuts today") and can never remove one.
- Store temporary restrictions server-side on the user's active cart, shared across all clients for that user. Any tool call with exclude_allergens, including search, unions them into the cart restrictions. They only tighten. Clear temporary restrictions on successful placement or after two hours idle. Always reapply the profile floor. Test two clients, concurrent tightening, expiry, placement and user isolation.
- Apply checks at search, menu, add, preview and place. Recheck because a profile or dish can change after adding.

### ETA
`eta = longest prep time in the cart + travel(distance)`. Use haversine distance and a configurable travel speed of 20 km/h by default (our assumption). The README supplies coordinates and no numeric travel formula. If a user has only a city (eval users), use the centroid of that city's restaurants as the location.

### Cart
One restaurant per cart. Adding from another returns `CART_CONFLICT`; replace only on explicit request. Quantity is absolute and 0 removes the item. Any change, including tightened restrictions, bumps the cart version and invalidates earlier previews. Replacing items does not relax restrictions.

### Budget
A stated limit is hard: never exceed it silently. An explicit budget in the user's words overrides the profile default for that request. Otherwise the default is a hard cap. Genie cannot choose a higher limit. Test high-value confirmation with an explicitly higher budget. Apply the limit to the entire cart total. Source prices and external budget inputs are rupees. Convert to integer paise on the server. The dataset specifies no fees or taxes.

### Confirmation
- `preview_order` validates everything and returns a random id, items, total, ETA, expiry (10 minutes).
- `place_order` atomically checks: owner, not expired, not used, cart version unchanged, restaurant open, items safe. It consumes the id and creates the order in one transaction.
- Concurrent calls with the same id create exactly one order.
- Total **above** ₹2,000: the first `place_order` returns `HIGH_VALUE_RECONFIRM` and records it. A second call with `confirm_high_value: true` places the order. `confirm_high_value: true` on the first call does not skip this.
- Honest limit: a server cannot prove a human said yes to an external MCP client. It enforces the two-step flow. Genie additionally enforces the human yes (section 8). State this in ARCHITECTURE.md.

### Order lifecycle
PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED. **Derive status from timestamps** on read, so no background worker is needed on serverless. `SIM_SPEED` accelerates demos. Cancel is allowed only in PLACED or ACCEPTED (our assumption).

### Time
Inject a clock. Use Asia/Kolkata as a documented assumption. Require is_open and local time within the hours interval, including overnight intervals. Open at the start and close at the end. `EVAL_NOW` fixes time for reproducible tests only for evals. Ordinary requests always use the real clock. If nothing is open, return a clear error with the next scheduled opening time where known.

### Prompt injection
- Never return restaurant descriptions or other free text from any MCP tool.
- Screen every restaurant and dish name during profiling. Serve reviewed names only. Use a neutral ID-based label for instruction-like or unreviewed names. Keep raw free text out of model inputs, including logs returned as tool errors.
- Guardrails must hold even if the model fully obeys a malicious string.

## 7. MCP server (`/mcp`)
Bearer token required; 401 otherwise. Every tool has typed input and output schemas and structured errors `{code, message, hint}`.

| Tool | Input | Output |
|---|---|---|
| search_restaurants | query?, cuisine?, veg?, max_price?, min_rating?, max_eta_min?, spice_level?, exclude_allergens? | open restaurants with matching safe dishes, ETA; limit 10 |
| get_menu | restaurant_id, filters | safe dishes, count hidden |
| add_to_cart | dish_id, quantity, exclude_allergens?, replace_cart? | cart |
| view_cart | none | items, total, ETA, warnings |
| preview_order | budget?, max_eta_min? | confirmation_id, snapshot, expiry, flags |
| place_order | confirmation_id, confirm_high_value? | order_id, status |
| track_order | order_id | status, timeline, ETA |
| cancel_order | order_id | status |

Error codes: DIET_VIOLATION, ALLERGEN_VIOLATION, RESTAURANT_CLOSED, CART_CONFLICT, BUDGET_EXCEEDED, ETA_EXCEEDED, CONFIRMATION_INVALID, CONFIRMATION_EXPIRED, HIGH_VALUE_RECONFIRM, NOT_FOUND, NOT_CANCELLABLE.

## 8. Genie agent
**Act or ask**
- Act when the constraints are enough to pick a sensible option. State any assumption.
- Ask exactly one question when: no food preference can be inferred; "it" or "the paneer" matches several items; the cart would be replaced; or constraints conflict.
- If nothing matches, say which constraint blocks it and offer one relaxation. Never relax it yourself.

**Multi-turn:** "make it two", "swap the paneer for something less spicy", "remove that". Read the cart from the server each time; do not rely on chat memory.

**Confirmation gate (code)**
- The model is not given `place_order`.
- After a preview, the UI shows Confirm and Cancel.
- The server calls `place_order` only on a Confirm click or a strict whole-message yes ("yes", "confirm", "haan").
- "yes but make it two" is an edit, not a yes.
- Above ₹2,000, require a second, separate confirmation.
- Any cart change voids the pending preview.

Cap tool steps per turn. Log tool calls, latency and token usage.

## 9. Website
Mobile-first, readable, functional interface. Use a single light theme. Loading, empty and error states on every data view.

| Page | Contents |
|---|---|
| /signup, /login | email and password |
| /onboarding | city, address or location, diet, allergens, default budget |
| / | Animated homepage with four sections and links into Genie |
| /genie | Genie chat with desktop cart and mobile cart sheet |
| /orders, /orders/[id] | history, live status stepper, cancel |
| /settings | edit profile; create and revoke MCP token; copy-paste client config |

**Genie ordering screen**
- Streaming replies.
- Each tool call is a collapsible row: name, arguments, result summary, duration.
- Cart panel shows restaurant, items, quantity controls, total, ETA and safety badges ("Veg", "Peanut-free filter on"). Badge wording reflects dataset tags, not a medical guarantee.
- Preview appears as a card with Confirm and a visible expired state.
- Order status updates live by polling.
- Four example prompts in the empty state.

## 10. Auth and security
Hash passwords with argon2id or bcrypt. Use httpOnly, secure, sameSite cookies. Store only token hashes. Rate-limit auth and eval endpoints. Validate Origin on `/mcp` as the MCP spec requires. Scope every query by user; test that user A cannot read or place anything of user B.

`POST /api/eval/token` takes `{"diet":"veg|jain|eggetarian|nonveg","allergens":[],"city":"...","budget":500}`, creates a fresh user, and returns `{"token":"..."}`. The budget is in rupees. It must work with no other setup because the graders' tests use it.

## 11. Evals
`npm run eval` runs all 40 intents (minimum 25), each with a fresh user and a fixed clock, through the real agent and MCP.
- Judge with deterministic checks on database state and tool logs, not an LLM.
- Check violations with code independent of the guardrail functions.
- The 40 intents have 13 distinct texts. Disclose this in the README. Report additional scripted multi-turn, injection, allergen, diet and budget cases separately. Report task success, constraint violations, average tool calls, latency (p50 and p95), tokens and cost (price set in config).
- Save raw traces. Print results to the README with date, model and commit.
- Keep a failure log: symptom, cause, fix, before and after.
- Run direct MCP guardrail tests before the real-agent baseline: allergen add, diet break, forged, expired, reused and other-user confirmation ids, stale cart, closed restaurant, injection text, ₹2,000 boundary.

## 12. Build order (do not skip ahead)
| Phase | Deliverable | Done when |
|---|---|---|
| 0 | docs/DATA.md | I approve it |
| 1 | Skeleton, schema, seed, deploy hello-world | counts are 120 and 3,000 |
| 2 | Auth, profile, eval token | isolation tests pass |
| 3 | Core: search, ETA, cart, guardrails, confirmation, lifecycle, REST | unit tests pass |
| 4 | MCP server | works in MCP Inspector and one real client, deployed |
| 5 | Eval harness and attack tests | direct MCP contract and safety results recorded |
| 6 | Genie agent and UI | multi-turn flows pass and first real end-to-end baseline is recorded |
| 7 | Fix eval failures, README, ARCHITECTURE.md | violations are 0 |

Preference memory, SSE tracking, Hinglish, other bonuses, dark mode and the countdown timer are out of scope. The owner authorized a voice pilot after the direct contracts and scripted checkout checks pass. Voice is an editable draft and opt-in readout on /genie. Confirmation remains an explicit on-screen action.

## 13. Deliverables
All mandatory items M1–M6, the three-line submission description (600 characters maximum), a qualifying public GitHub repo, a live URL, README (setup, test token, client config, eval results, assumptions), ARCHITECTURE.md, tests and docs/WALKTHROUGH.md.

Bearer-token clients: Inspector and Cursor can send headers. For Claude Desktop, document a bridge such as `mcp-remote` with an Authorization header, and test it.