# Twiggy Genie

The graded product is a six-city food-ordering service. Read docs/PRD.md for the owner's contract, docs/DATA.md for the approved catalogue review, and HANDOFF.md for verified progress. The source fixtures and their IDs are part of the public grading contract. PostgreSQL owns cart and confirmation state. REST and MCP share the commerce core. Genie must call the authenticated MCP endpoint.

The public repository is LakshyaKGupta/twiggy-genie. Vercel project twiggy-genie owns the production alias and the linked Neon database. Local credentials belong in ignored environment files. Run the eval process against a separate local database and clock.
