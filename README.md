# Twiggy Genie

Order from a catalogue of 120 restaurants and 3,000 dishes across six cities.

- [Website](https://twiggy-genie-nine-pi.vercel.app)
- [MCP endpoint](https://twiggy-genie-nine-pi.vercel.app/mcp)
- [Architecture](ARCHITECTURE.md)
- [Dataset and fixture caveats](docs/DATA.md)
- [Walkthrough](docs/WALKTHROUGH.md)
- [Three-line submission description](docs/SUBMISSION.txt)

## Submission

- **GitHub repository** [LakshyaKGupta/twiggy-genie](https://github.com/LakshyaKGupta/twiggy-genie)
- **Working solution** [Twiggy Genie](https://twiggy-genie-nine-pi.vercel.app)
- **What you built** Copy the three lines from [the submission description](docs/SUBMISSION.txt).
- **Walkthrough** Use [the walkthrough notes](docs/WALKTHROUGH.md) to explain why confirmation is enforced on the server, when Genie asks or acts, and what changed after an eval failure.

The [final submission snapshot](https://github.com/LakshyaKGupta/twiggy-genie/tree/submission-2026-12-27-fast) includes fast catalogue and cart actions, the request guardrails, eval results and voice. Fresh browser sessions on the public site verified signup, onboarding, chat checkout, tracking and cancellation. The live MCP smoke check passed separately in Inspector and the official SDK.

The brief closes on 27 December 2026 at 11:59 PM IST. The planned submission time is 9 PM IST. The form locks the links on submission and asks the entrant to confirm their authorship and understanding. Keep the deployment and model account available for grading through 31 January.

## Local setup

Use Node.js 22 or later and a dedicated PostgreSQL database. Copy .env.example to .env.local and set DATABASE_URL. To reproduce production chat, set `MODEL_PROVIDER=google`, `MODEL_ID=gemini-helium`, and `MODEL_API_KEY`. The Google fallback defaults to `gemini-3.1-flash-lite` and can be set with `MODEL_FALLBACK_ID`. With this provider, voice uses the same API key and a dedicated Gemini transcription model. For an OpenAI-compatible tool-calling provider, leave `MODEL_PROVIDER` unset and set `MODEL_BASE_URL`, `MODEL_API_KEY` and `MODEL_ID`. Put local credentials in the ignored .env.local file. Without a configured provider, Genie uses Vercel AI Gateway and needs an account enabled for Gateway calls.

```sh
npm ci
npm run seed
npm run dev
```

Open http://localhost:3000 for the homepage, then choose Open Genie. Sign up, pick a city, and save your profile. Ordering chat is at /genie. The settings page issues or revokes MCP bearer tokens. ETA uses 20 km/h by default, a configurable estimate. Hours use Asia/Kolkata. If every eligible restaurant is closed, the tool reports the next known opening. Dietary labels describe dataset tags.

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

Run the direct MCP checks before the model eval. Store the generated raw traces locally. Eval fixtures and tool checks run with isolated users.

### Recorded status

The final production browser test started with an empty cart. Gemini called view_cart, add_to_cart and preview_order for a ₹343 Mysore Masala Dosa. The Confirm button placed the order. The tracking page loaded and cancellation succeeded. The official TypeScript SDK exercised all eight MCP tools. MCP Inspector 2.21.0 listed all eight tools. The `mcp-remote` 0.19.1 bridge listed the tools and read the cart.

The Vercel AI Gateway probe returned HTTP 403 because the account required a card to unlock Gateway credits. The direct Groq integration restored chat, then reached its daily request limit during the eval. Production switched to the tested native Gemini integration.

### Source results · 26 December 2026

Both runs used the fixed clock at 14:00 IST. Each attempted all 40 source intents and seven scripted cases.

| Model | Source passed | Source provider failures | Scripted passed | Scripted provider failures | Observed violations |
|---|---:|---:|---:|---:|---:|
| Groq GPT-OSS 20B | 16/40 | 9 | 1/7 | 6 | 0 |
| Gemini 2.5 Flash | 21/40 | 15 | 5/7 | 2 | 0 |

| Model | Mean source tool calls | Source p50 / p95 | Input / output tokens | Estimated source cost |
|---|---:|---:|---:|---:|
| Groq GPT-OSS 20B | 2.125 | 20.6 s / 74.7 s | 104,928 / 12,163 | USD 0.0222 |
| Gemini 2.5 Flash | 3.55 | 8.7 s / 18.3 s | 276,493 / 3,568 | Unpriced |

The Groq runner recorded the base commit `056e25d` with the gateway fix present in the working tree. The Gemini comparison ran on `badfcdc`. Neither run measures the later Jain search correction. Tests for that change exercise the actual cart profile and filtered catalogue through MCP.

| Scripted case | Groq | Gemini |
|---|---|---|
| Quantity edit after preview | Passed | Provider error |
| Remove item | Provider error | Passed |
| Explicit budget above ₹2,000 with two confirmations | Provider error | Passed |
| Injected restaurant description excluded | Provider error | Passed |
| Allergen block | Provider error | Passed |
| Diet block | Provider error | Passed |
| Default budget | Provider error | Provider error |

The direct MCP contract suite independently passed the corresponding server checks, including the hard default cap and high-value confirmation. Provider failures reduced task success and limit what the observed violation count can establish. Some requested dishes were unavailable at the fixed clock. The original intent file and checks are preserved. The raw traces are in the local `evals/results` directory.

### Guardrail rerun · 26 December 2026

The full run on `325d77c` used the configured `gemini-2.5-flash` alias and the frozen 14:00 IST clock. State checks completed for all 47 cases, including cases interrupted by the model provider.

| Cases | Passed | Provider errors | Observed constraint violations |
|---|---:|---:|---:|
| Source intents | 23/40 | 14 | 0 |
| Scripted cases | 7/7 | 0 | 0 |

The 40 source cases averaged 3.725 tool calls. Latencies were 9.1 s at p50 and 20.8 s at p95. The provider reported 326,686 input and 3,747 output tokens. Estimated list price for reported tokens is USD 0.1074, using the published Gemini 3.5 Flash-Lite rates for the routed alias. This estimate excludes unreported provider usage. [Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite) · [Alias routing](https://ai.google.dev/gemini-api/docs/deprecations#gemini-2.5-flash-models)

Three source cases failed for task reasons, including clarification, a missing preview and a missing refusal or alternative. The original fixtures and seven scripts are preserved. The direct contract and live checkout checks covered the stricter request diet, shared ETA, atomic replacement, confirmation, and cancellation.

### Model recovery rerun · 26 December 2026

The first recovery run on `6682d0f` used Gemini 3.5 Flash-Lite with Gemini 3.6 Flash as fallback. It passed 29/40 source intents and 0/7 scripted cases. Seven source cases and all seven scripts encountered provider errors. The runner checked state for all 47 cases and observed zero constraint violations. Source latency was 10.6 s at p50 and 28.4 s at p95, with 3.025 mean tool calls, 254,536 input tokens and 2,419 output tokens reported. The fallback was attempted 45 times after HTTP 429 in the source run. A separate probe returned `RESOURCE_EXHAUSTED` with a retry delay of roughly 14½ hours on the primary model.

The Gemini Helium and 3.1 Flash-Lite run on `4249cc0` passed 29/40 source intents, up from 23/40 before the recovery changes. The seven remaining provider failures were turn timeouts. The previously failing vague request (4) and egg exclusion (26) passed. The Delhi chicken biryani case (15) timed out in this run. An earlier recovery run explained the missing dish and still failed the supplied preview check. Delhi and Pune contain no biryani dishes, Mumbai and Hyderabad contain no desserts, and the ten-biryani fixture cannot meet its high-value expectation with its ₹400 default cap. See [catalogue evidence](docs/DATA.md).

Six of seven scripted cases passed, including the explicit higher budget and two confirmations. The removal script timed out. State checks completed for all 47 cases with zero observed constraint violations. Source latency was 3.8 s at p50 and 85.2 s at p95, with 3.05 mean tool calls, 226,709 input tokens and 7,231 output tokens reported. The runner recorded 79 source fallback attempts after HTTP 429. Cost is unpriced for this mixed-model run because the runner aggregates usage across both models and excludes usage lost on failed requests.

The subsequent browser changes use a single JSON reply for confirmation and direct the user to order history if that reply is interrupted. A live typed browser check verified clarification, allergen refusal, the preview, the confirmation receipt, tracking and cancellation. The live MCP smoke verified anonymous rejection, eight typed tools and profile restrictions.

### Fast catalogue rerun · 26 December 2026

The full run on `b269e9f` passed **35/40 source intents** and **7/7 scripted cases**, including removal. The runner checked all 47 cases and observed zero constraint violations and zero provider errors. All cases took the direct request handling path through authenticated MCP, with zero chat-model tokens used. Gemini Helium remains configured for requests outside those patterns. Source runs averaged 2.55 tool calls, with local latency of 35 ms at p50 and 55 ms at p95 using a dedicated database and fixed clock.

The five source failures are intent 5 (Pune paneer biryani is absent and the ₹400 cap prevents the expected high-value confirmation), 15 and 29 (chicken biryani is absent in Delhi and Pune), and 20 and 34 (dessert is absent in Mumbai and Hyderabad). The supplied fixtures and checks are unchanged. The separate high-value script passed with an explicit budget that covers the order. See [catalogue evidence](docs/DATA.md).

The Bengaluru ₹350 dinner request after closing reported the next scheduled opening at 10:00 am IST. One live request took 11.58 s before moving Vercel Functions to Singapore beside the database. Three live requests afterwards took 1.22 s, 0.55 s and 0.28 s. The live browser measured 1.03 s from Send to the typed checkout preview on one run. Typed and voice browser checkouts both confirmed, tracked and cancelled orders. Voice used synthetic speech, hosted audio playback and on-screen confirmation. The public SDK smoke check listed all eight typed tools.

### Voice pilot

In Genie, choose **Record voice request**, speak for up to 12 seconds, and stop the recording. Review the editable transcript before pressing **Send**. Use **Read Genie’s reply** for playback. The microphone path submits audio for transcription only. Checkout still requires **Confirm** on the visible preview, with a separate confirmation above ₹2,000.

Voice needs microphone permission, a browser with MediaRecorder support, and the configured Gemini account. The app sends audio to Gemini for transcription and does not store the clip. Playback uses the browser’s voices or an on-demand Gemini audio response. Typing and reading are available alongside voice.

The public deployment passed a Chromium end-to-end check using synthetic speech as the microphone source. The test recovered from denied microphone permission, preserved “no peanuts” in the editable transcript, played the hosted preview, blocked dictated “yes”, and placed, tracked and cancelled the order after an on-screen confirmation. Physical microphones and other browsers remain unverified.

The recovery release passed the same checkout sequence with the dedicated transcription endpoint and confirmed placement from the JSON receipt. Earlier attempts hit a connection timeout during profile setup or a delayed model turn before preview.
