# Twiggy Genie handoff

The owner approved docs/DATA.md. The submission target is 27 December 2026 at 9 PM IST. Public repository: https://github.com/LakshyaKGupta/twiggy-genie. Website: https://twiggy-genie-nine-pi.vercel.app. Production MCP: https://twiggy-genie-nine-pi.vercel.app/mcp.

Seed passed on local PostgreSQL and hosted Neon, with 120 restaurants and 3,000 dishes across six cities. The production build passed. Official SDK smoke passed signup, login, eval token, all eight tool schemas, menu, add, preview, place, track and cancel. The local direct MCP contract suite and 16 unit tests passed. Typecheck passed. Lint had four internal navigation warnings. No Claude Desktop, Cursor or Inspector GUI verification was performed.

The Genie's model gateway returned GatewayInternalServerError locally and on Vercel. A dedicated eval run saved traces under evals/results with 0/40 source and 0/7 scripted successes. It yielded no meaningful model-quality measurements. A working tool-capable model credential is required before scoring Genie. Set MODEL_BASE_URL, MODEL_ID and MODEL_API_KEY privately, then rerun npm run eval. The known inconsistent source intents remain unchanged. No grading form was submitted.

The local website is served on loopback port 3000 using ordinary time. The local database service remains running. See README.md for the curl token request, MCP client setup and the dedicated local eval instructions.
