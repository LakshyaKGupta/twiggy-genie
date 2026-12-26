# Twiggy Genie architecture

A single Next.js app exposes a browser interface, a REST API and an MCP endpoint. PostgreSQL stores identity and commerce state. The web agent is an MCP client.

```text
Browser session → /api/chat → authenticated SDK client → /mcp ┐
External client + bearer token ──────────────────────→ /mcp ├→ lib/core → PostgreSQL
Browser or bearer client → /api/commerce/[tool] ────────────┘
```

## Identity and trust

The service verifies the browser session or bearer token and obtains its owner from the database. Only credential hashes are stored. The agent exchanges its verified identity for an internal bearer token and revokes it at the end of the turn. The internal MCP origin comes from deployment configuration. Request headers and model arguments cannot choose that origin. The model has access to reviewed names, structured commerce fields, the customer's messages and their current cart. Raw restaurant descriptions never enter the catalogue tables.

## Consistency

The core locks the user's active cart and unions supplied temporary allergen restrictions before executing an operation. A savepoint lets it preserve a newly stated restriction when a rejected edit rolls back. The profile supplies the permanent restrictions. Snapshot reads and writes operate on server prices in integer paise. Opening hours use Asia/Kolkata, with an exclusive closing time. A configurable 20 km/h travel estimate uses the city centroid for a user without coordinates.

A preview belongs to a user, cart and version. Placement rechecks the snapshot, safety rules, budget, restaurant hours, expiry and consumption. One transaction consumes the confirmation, records the order and clears the active cart. A unique confirmation reference in orders provides a second duplicate-order guard. Totals above ₹2,000 require a second placement call after the first has recorded its challenge.

## Human confirmation

External MCP clients control their own conversation. The server can enforce preview, ownership, expiry and the two-call high-value sequence. Only the calling client can establish that its human approved. Genie withholds placement from the model. Its server handles a whole-message yes or a confirmation button against a stored pending preview. An edit or dismissal closes the chat preview. The core independently invalidates stale confirmations regardless of client.

## Runtime and evaluation

Order progress is derived from stored timestamps on read. The browser polls for order status. Text replies stream as newline-delimited JSON over fetch. The grader's token endpoint creates isolated eval users. A dedicated local eval server can use a fixed clock for these users. Vercel deployments use the real clock.

The SDK serves per-request MCP with a stateless 2025-client fallback. Each tool uses input and output schemas and calls the same commerce function as the REST handler. Server errors returned to the model contain sanitized fields. The eval runner compares tool traces and persisted state against the original dish records. Each source fixture uses a fresh user.

Genie's SDK client sends requests through the same authenticated MCP HTTP handler in process by default. External clients still use the public endpoint. The server still verifies the bearer token with each tool request. An optional remote MCP origin can restore the network transport. Common requests and unambiguous edits are routed directly to MCP. Search can return one eligible dish per restaurant so common requests need one browse call. The model handles phrasing outside the supported patterns and still uses the same tools.

Production functions run in Singapore alongside the Neon database. Voice uses Gemini 3.5 Transcribe for editable drafts and Gemini 3.8 Flash-Lite TTS for hosted readout when browser voices are unavailable. Checkout continues through authenticated MCP.

Google chat uses Gemini Helium in production and can fall back to Gemini 3.1 Flash-Lite on a retryable HTTP response before a model stream starts. The SDK retains completed tool steps and retries the current model call. Transcription uses Google's dedicated Gemini 3.5 Transcribe model, with no access to commerce tools. After a successful preview, Genie renders the final summary from the MCP snapshot. A failure after a stream starts is reported with the cart available for review.
