# Walkthrough notes

## Phase 0 · 26 December 2026

**How do you know what an empty allergen field means?** I compared the two supplied exports. Every blank CSV allergen cell maps to an explicit empty JSON list. I chose JSON for seeding because it keeps that difference visible. Treating every blank as a missing field would discard 875 records. Treating a future missing field as an empty list would let an unsafe item through. The importer and core must preserve that distinction.

**Why keep an impossible eval?** A Pune request asks for ten paneer biryanis and expects an extra confirmation for an expensive order. The menu has no matching dish there, and the profile sets a ₹400 budget. Changing the city or dropping the budget would make the numbers look better while testing a different request. Keep the original case, report the actual outcome and test the high-value flow separately with a feasible cart.

**Why exclude all descriptions?** Eight descriptions contain instructions. Removing only the eight known strings would fail on the next one. The tool contract should expose only reviewed labels and typed commerce fields. Even if a malicious name passes review, only the server can change the cart or consume a confirmation.

**Why put temporary restrictions on the cart?** A customer can search in one client and open the same cart in another. Keeping allergies in chat history would lose the restriction on that second client. Persist additions on the shared cart and test simultaneous updates, idle expiry and checkout. Clearing the profile floor on expiry would be a safety failure.
