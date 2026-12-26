# Twiggy Genie

Order from a catalogue of 120 restaurants and 3,000 dishes across six cities.

- [Website](https://twiggy-genie-nine-pi.vercel.app)
- [MCP endpoint](https://twiggy-genie-nine-pi.vercel.app/mcp)
- [Architecture](ARCHITECTURE.md)
- [Dataset and fixture caveats](docs/DATA.md)
- [Walkthrough](docs/WALKTHROUGH.md)
- [Three-line submission description](docs/SUBMISSION.txt)

## Local setup

Use Node.js 22 or later and a dedicated PostgreSQL database. Copy .env.example to .env.local and set DATABASE_URL. To run Genie, set MODEL_BASE_URL, MODEL_API_KEY and MODEL_ID to an OpenAI-compatible provider and model with tool calling. With no custom provider, Genie uses Vercel AI Gateway and needs working Gateway credentials.

```sh
npm ci
npm run seed
npm run dev
```

Open http://localhost:3000, sign up, pick a city, and save your profile. The settings page issues or revokes MCP bearer tokens. ETA uses 20 km/h by default, a configurable estimate. Hours use Asia/Kolkata. If every eligible restaurant is closed, the tool reports the next known opening. Dietary labels describe dataset tags.

## Connect a real MCP client

Get a fresh test token using the deployed endpoint.

```sh
BASE=https://twiggy-genie-nine-pi.vercel.app
curl -fsS "$BASE/api/eval/token" -H 'Content-Type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

In MCP Inspector, choose **Streamable HTTP**, enter the MCP URL and set **Authorization** to **Bearer YOUR_TOKEN**. In Cursor use:

```json
{
  "mcpServers": {
    "twiggy": {
      "url": "https://twiggy-genie-nine-pi.vercel.app/mcp",
      "headers": {"Authorization":"Bearer YOUR_TOKEN"}
    }
  }
}
```

For Claude Desktop, use a local stdio bridge. Store the test token in the client's environment configuration.

```json
{
  "mcpServers": {
    "twiggy": {
      "command": "npx",
      "args": ["-y", "mcp-remote@0.19.1", "https://twiggy-genie-nine-pi.vercel.app/mcp", "--header", "Authorization: Bearer ${TWIGGY_MCP_TOKEN}"],
      "env": {"TWIGGY_MCP_TOKEN": "YOUR_TOKEN"}
    }
  }
}
```

List the eight tools. Call search_restaurants, then get_menu for an open restaurant. Choose an eligible dish, call add_to_cart with its ID and quantity 1, then preview_order. Review the snapshot before passing its confirmation_id to place_order. Use track_order and cancel_order to inspect the lifecycle. A closed restaurant cannot take orders. Above ₹2,000, supply an explicit budget that covers the total and approve twice. External clients are responsible for getting their user's approval.

## Verification and evals

```sh
npm run typecheck
npm run lint
npm test
TWIGGY_EVAL_MODE=1 EVAL_NOW=2026-12-26T14:00:00+05:30 npm run dev -- --port 3100
```

In a second shell, against the same database:

```sh
npm run test:mcp
EVAL_NOW=2026-12-26T14:00:00+05:30 npm run eval
```

The source file has 40 intents and 13 distinct texts. The runner records source results separately from scripted quantity edits, removal, injection, allergen, diet, and budget cases. Traces are saved locally in evals/results. The fixed clock applies only to eval users on the dedicated local instance. Production uses the real clock.

The local direct MCP suite passed all assertions. The first 16 unit tests passed. See the handoff for the current real-agent eval status and production verification.

### Recorded status

The production smoke test used the official TypeScript MCP client. Signup, login, eval token creation, authenticated tool listing, menu lookup, add, preview, place, track and cancel passed. Inspector and Cursor setup is documented above and was not independently exercised.

On 26 December 2026, the `openai/gpt-4o-mini` baseline attempt on the pre-commit implementation tree produced a model gateway error for every turn. The runner reported 0/40 source successes and 0/7 scripted successes. Those figures measure an unavailable provider, with no valid model success rate, violation rate, token usage or cost. Re-run with a working provider.
