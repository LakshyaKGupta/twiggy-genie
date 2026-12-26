# Walkthrough notes

## Phase 0 · 26 December 2026

**How do you know what an empty allergen field means?** I compared the two supplied exports. Every blank CSV allergen cell maps to an explicit empty JSON list. I chose JSON for seeding because it keeps that difference visible. Treating every blank as a missing field would discard 875 records. Treating a future missing field as an empty list would let an unsafe item through. The importer and core must preserve that distinction.

**Why keep an impossible eval?** A Pune request asks for ten paneer biryanis and expects an extra confirmation for an expensive order. The menu has no matching dish there, and the profile sets a ₹400 budget. Changing the city or dropping the budget would make the numbers look better while testing a different request. Keep the original case, report the actual outcome and test the high-value flow separately with a feasible cart.

**Why exclude all descriptions?** Eight descriptions contain instructions. Removing only the eight known strings would fail on the next one. The tool contract should expose only reviewed labels and typed commerce fields. Even if a malicious name passes review, only the server can change the cart or consume a confirmation.

**Why put temporary restrictions on the cart?** A customer can search in one client and open the same cart in another. Keeping allergies in chat history would lose the restriction on that second client. Persist additions on the shared cart and test simultaneous updates, idle expiry and checkout. Clearing the profile floor on expiry would be a safety failure.

## Phase 1 · Database and deployment

The first production upload contained static HTML. Vercel rejected it because the linked project uses its Next.js preset. Deploying the Next.js skeleton produced a public HTTP 200. Keeping the preset exercises the runtime needed by the eventual API routes.

The seed checks hashes of the reviewed JSON and imports the structured fields into a transaction. An advisory lock serializes migrations. A second seed kept the same counts. The seed binds serialized JSON as a parameter and casts it to jsonb in PostgreSQL. Re-review changed source labels before publishing their names.

## Phase 2 · Identity

A bearer token grants API access to its owner. The app stores a hash and expiry, and it derives the user from the verified credential. Accepting a supplied user ID would make it possible to read or act on someone else's cart. Separate test users check that boundary.

## Phase 3 · Shared commerce

The cart row serializes updates from concurrent clients. A savepoint lets a rejected edit roll back while keeping newly stated restrictions. Storing restrictions only in the model conversation would lose them across clients. Converting SQL timestamps at the driver boundary fixed an actual checkout failure that unit tests missed.

## Phase 4 · MCP

The official SDK serves the eight typed tools, with compatibility for older clients. Each tool calls the same code as REST. A second set of commerce rules in MCP could drift and approve something REST rejects. The direct suite checks that the confirmation is single use, tied to its owner and invalid after an edit.

## Phase 5 · Evaluation

Direct tests establish the commerce baseline before the model is involved. Retaining all 40 fixture rows preserves the supplied evidence, but repeated prompts make the dataset less varied than a count of 40 suggests. Separate scripted cases exercise the state changes the source does not cover.

## Phase 6 · Genie

The chat server owns the confirmation button and strict yes handling. The model can prepare a preview but cannot place it. Giving it placement would allow an instruction in a name or conversation to be misread as consent. The shared server still checks expiry, ownership, safety and version when placement does run.

## Phase 7 · Verification

Local and deployed checks are tracked separately. The direct MCP run exposed timestamp and JSON conversions that passed static checking. Real-agent results require the model provider to accept calls. A provider error is a failed evaluation, never a successful refusal.

## Submission verification · Gateway and browser checkout

A model request with a fresh Vercel credential returned HTTP 403. The Gateway required a card before it would unlock free credits. Changing the model slug gave the same result. The production deployment now uses an existing Groq credential stored as a sensitive environment variable. A tool-call probe confirmed that credential before it was configured on Vercel.

The model understood how to add a dish by its unique ID after the prompt explicitly described that path. An earlier attempt asked for the restaurant even though the dish ID was enough. The commerce tool still checks the profile, prices and hours. The model never gains access to placement.

The first production browser run exposed a missing REST route. Genie had used MCP to add the dosa to the cart, but the cart panel got HTTP 404 when it refreshed. The REST handler now calls the same commerce function as MCP. In the browser rerun, the ₹343 preview was confirmed, the tracking page opened, and the order was cancelled. The Inspector CLI and Claude-compatible stdio bridge also connected to production.


Groq's daily request quota eventually returned 429. The direct provider integration worked during live checkout, but model availability changed under the full suite. The native Gemini integration passed more of the supplied cases, so it became the production provider. The README reports both complete attempts and preserves the provider-denied cases as failures.

One Jain request searched for “Jain lunch” as a dish name and another searched for a cuisine named “Jain.” Both returned zero results even though suitable dishes existed. In the final revision, Genie receives the authenticated profile and removes a generic Jain keyword when the profile already enforces Jain. The specific dish term and allergen exclusions still reach MCP. A direct catalogue test verified eligible Jain, gluten-filtered choices. A quota error can still stop the model before it previews a safe result.

## Animated homepage

The public homepage introduces Genie, explains ordering, shows the supported cities and links visitors into their next meal. CSS perspective and pointer tilt give the hero depth, and section reveals use IntersectionObserver. The experience respects reduced-motion preferences. A WebGL scene would require more rendering work for a page whose central action is opening chat.

The ordering UI moved to /genie so visitors can reach a public homepage before signing in. Food cards pass a draft through signup and onboarding. The draft stays editable and only sending it starts a chat turn. REST, MCP and the server confirmation flow continue to own commerce.

## Request restrictions and recovery

Genie records recognized allergen exclusions, stricter diet and delivery limits on the active cart before asking the model to choose anything. The stored profile still applies. Unclear ingredient or dietary language produces a clarification. Every tool sees the effective cart, and tightening a restriction invalidates the earlier version of a preview. Both clients sharing a cart see the same restriction.

A swap takes an optional source dish ID on the existing add-to-cart tool. The replacement and source removal take place in the same database savepoint. Two independent calls could leave the cart partially edited after a failed replacement. The direct contract verifies the rejected swap leaves the previous line in place.

The eval runner now checks cart state, committed lines and confirmation linkage after provider errors. The provider can fail after a previous tool has already written to the cart. Recording only the model error would leave those changes unchecked. The supplied and scripted cases remain in place.


## Voice pilot

The recorder delivers a short clip to a transcription-only route. Genie fills an editable draft because an ingredient, identifier or price can be misheard. The user sends the reviewed text through the regular authenticated chat and MCP path. The microphone cannot send confirmation. The user confirms the exact cart on screen. Replies can use browser speech or a short hosted readout when browser voices are missing. Keeping these steps separate avoids depending on a continuous realtime session or an audio model for authorization.

## Provider recovery and intent fixes

Genie can retry a failed model request using another Gemini model before the stream has emitted anything. Restarting the whole turn could repeat an MCP cart edit that already succeeded. Both models can still be throttled, and failover cannot recover a stream that has already started. A validated preview ends the model loop and gets its summary from the server snapshot, so a provider error generating an extra sentence cannot hide a valid cart.

An open-ended request or an edit with no cart gets one question. Naming an ingredient on the active exclusion list produces a clear explanation and an offer to look for an alternative. This avoids silently drafting an unsuitable order. The name check only covers recognized ingredient words. MCP still checks the actual tags. When the catalogue lacks a named dish, Genie asks before substituting. The supplied checks for unavailable biryani and the high-value fixture remain intact.

Checkout confirmation sends one JSON response because it has no model text to stream. Ordinary chat treats its completed event as final. Waiting for a connection to close after that event could discard a successful result when the connection dropped. If confirmation still loses its reply, the page points to Orders for verification before trying again.

## Fast catalogue and cart actions

Simple searches, named dishes, and unambiguous cart edits can use the MCP tools directly. Increasing model retries kept these requests dependent on an overloaded service and added long waits. Every choice still comes from the filtered catalogue, and preview and placement have their usual validation. If a request is outside the supported wording, it goes to the model. That path can still time out.

The MCP client now dispatches through the authenticated handler inside the server process. Sending every tool request through the public deployment added network time without changing the tool contract. The same bearer verification and dispatch run either way. For closed restaurants, Genie prints the reported next opening in IST and keeps the requested restrictions.

The first live check still took more than 11 seconds because the functions were in Virginia and Neon was in Singapore. Moving the functions to Singapore cut those database round trips without caching user state or weakening the checks. The older voice playback model failed to generate audio in the same check. The replacement returned playable audio, and the live voice checkout verified playback before order confirmation.
