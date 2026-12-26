# Twiggy Genie handoff

The owner approved docs/DATA.md. The submission target is 27 December 2026 at 9 PM IST. Public repository: https://github.com/LakshyaKGupta/twiggy-genie. Website: https://twiggy-genie-nine-pi.vercel.app. Production MCP: https://twiggy-genie-nine-pi.vercel.app/mcp.

Seed passed on local PostgreSQL and hosted Neon, with 120 restaurants and 3,000 dishes across six cities. The production build passed. Official SDK smoke passed signup, login, eval token, all eight tool schemas, menu, add, preview, place, track and cancel. The local direct MCP contract suite and 17 tests passed. Typecheck passed. Lint had four internal navigation warnings. MCP Inspector 2.21.0 CLI listed all eight tools. The mcp-remote 0.19.1 stdio bridge listed the same tools and called view_cart. Desktop app GUIs were not used.

Vercel's built-in Gateway returned HTTP 403 because the account required a card. Direct Groq restored chat and later reached its daily request quota. Production now uses the native Gemini provider. The official SDK and production browser verified checkout. See README.md for measured results from both 47-case runs and provider failures. Raw traces are in the ignored evals/results folder.

Jain search now uses the verified city and diet. It filters redundant Jain meal keywords before catalogue browsing so an eligible menu can be found even when those words are not part of a dish or cuisine name. The final production Gemini browser check started with an empty cart, reviewed a ₹343 order, confirmed it, tracked it and cancelled it. The full runs record their exact baselines. The final clean clone passed install, seed, build and 17 tests. No grading form was submitted.

The local website is served on loopback port 3000 using ordinary time. The local database service remains running. See README.md for the curl token request, MCP client setup and the dedicated local eval instructions.

The README submission section contains the three form entries and links to the walkthrough. The Git tag `submission-2026-12-27` identifies the public submission snapshot.

The homepage redesign adds a public four-section experience at /, a dedicated ordering route at /genie, and original WebP food illustrations. Login and onboarding land in Genie, and homepage suggestions carry an editable draft through that flow. The existing submission tag identifies the earlier checked version.


Final submission verification passed on the production alias. Fresh browser signup, profile setup, prompt handoff, confirmation of a ₹343 Mysore Masala Dosa, tracking, cancellation, history and returning login passed. Signup and profile forms now wait for hydration before enabling submit. The live Inspector and SDK checks covered typed tool listing, bearer authentication, diet/allergen filtering, cross-user rejection, replay, placement, tracking and cancellation. Clean-clone install, seed, build and tests passed along with the dedicated MCP contract checks. The tag submission-2026-12-27-final identifies the updated snapshot. No grading form was submitted.

Request guardrail update adds migration 002 for temporary diet, tighter ETA across clients, and atomic cart swaps. The live agent uses MCP to record explicit constraints before the model runs. The evaluator inspects stored cart and order state even after provider errors. Existing 40 source and seven scripted cases are retained. The subsequent eval report records the release gate for voice.

The full guardrail run on 325d77c attempted all 40 source intents and seven scripted cases. It passed 23 source and all seven scripted cases, with 14 source provider errors and zero observed violations across all 47 checked states. Live checkout also verified explicit request restrictions and clarification for an unsupported allergen.

The voice pilot records a short clip, sends it to a bounded authenticated transcription route and fills an editable draft. Speech uses the browser or the hosted playback fallback. A local Chromium test with synthetic speech exercised actual recording and transcription, decoded and played hosted audio, blocked dictated yes, then confirmed, tracked and cancelled on screen.

The public deployment passed the same voice checkout in Chromium with a synthetic microphone source and an initial permission denial. Hosted audio decoded and started playback. Physical microphones and other browsers remain unverified. The submission snapshot is tagged `submission-2026-12-27-release`. The entrant still needs to submit the form and complete the walkthrough.

The model recovery release uses Gemini Helium with Gemini 3.1 Flash-Lite as the fallback for retryable HTTP errors. The previous model's daily quota was confirmed by a direct provider response. Genie now asks before editing for open-ended requests, explains named allergen conflicts and renders validated previews directly from MCP data. Tests exercise both recovery from HTTP 503 and preservation of HTTP 401. The unchanged 40 source cases and seven scripts were rerun on `4249cc0`. See the README for the results and docs/DATA.md for catalogue conflicts.

The production alias points to the deployment with the updated model routing, dedicated Gemini 3.5 Transcribe endpoint, and JSON confirmation response. A typed browser checkout passed after the confirmation response fix. A voice checkout passed on the preceding model-routing deployment in Chromium using synthetic speech. The hosted preview played, the dictated yes was blocked, and the on-screen confirmation placed the order before tracking and cancellation. The clean clone passed installation, seed, typecheck and 24 unit tests. The current tree passed 25 unit tests. The form and entrant walkthrough remain pending.

The final live voice check also passed using the dedicated transcription endpoint and the JSON confirmation path. The final eval passed 29/40 source cases and 6/7 scripts. Seven source turns and the removal script timed out. State checks ran for all 47 cases and found zero observed violations. The tag `submission-2026-12-27-recovery` links the current release and its documented results.

The fast catalogue release routes common searches and unambiguous cart edits without calling the chat model. Both local and public paths still use authenticated MCP. All 47 unchanged fixtures ran on `b269e9f`. The source score is 35/40, all seven scripts passed, and state checks found zero observed violations and provider errors. Five source checks remain infeasible with the supplied catalogue or budget. The full result is recorded in README.md.

The final public deployment runs in Singapore next to Neon. The user's exact Bengaluru dinner prompt returned the next opening in 0.28 to 1.22 seconds in three live samples. Typed and voice signups, confirmations, tracking and cancellations passed. Voice used synthetic speech, the dedicated transcription endpoint and hosted Gemini 3.8 Flash-Lite playback. The SDK listed all eight typed MCP tools. The submission snapshot is tagged `submission-2026-12-27-fast`.
