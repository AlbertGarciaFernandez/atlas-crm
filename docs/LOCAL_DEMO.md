# Local-first browser demo

This is a deliberately small, static TypeScript preview of the standalone product, informed by the original supplier directory and commercial comparison. It is not a copy of the full React/Next.js CRM. The original source depends on authenticated server actions and Supabase; the temporary browser shell reduces infrastructure and provides a working target for later component migration.

Run `npm install`, `npm test`, `npm run typecheck`, `npm run build`, then serve `dist/` over HTTP (e.g. `python3 -m http.server 8080 --directory dist`). No runtime npm package, API, database or credentials are required. The same artifact can be hosted on a static host. No deployment configured in this PR.

Features: overview, searchable/filterable supplier directory, add example supplier, registration edits, validated local research import, example quote comparison and deterministic audit with trace, IndexedDB persistence and reset. The seed includes eight public names, not their real relationship status. Private catalog import requires an explicit file choice and confirmation, replaces current workspace and persists only selected fields. Use an authorized private/local browser profile for confidential research. Browser persistence is not an authenticated data store, and clearing site data removes it. No network calls, analytics, real payments, bookings, communications or AI. Commission inputs are fictional; the rates are not derived from the imported research. No full approved public catalog is bundled.

Next: validate browser behavior (including storage denied, concurrent tabs and import errors), review approved supplier data for public redistribution, add travel/customer/itinerary/portal modules, and migrate reviewed React components or evaluate retaining a static shell. Keep financial and supplier logic reusable and production adapter separate.

Travel operations are documented in [TRAVEL_OPERATIONS.md](TRAVEL_OPERATIONS.md).
