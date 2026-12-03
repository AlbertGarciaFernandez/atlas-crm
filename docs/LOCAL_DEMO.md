# Local-first browser demo

This is a deliberately small, static TypeScript preview of the standalone product, informed by the original supplier directory and commercial comparison. It is not a copy of the full React/Next.js CRM. The original source depends on authenticated server actions and Supabase; the temporary browser shell reduces infrastructure and provides a working target for later component migration.

Run `npm install`, `npm test`, `npm run typecheck`, `npm run build`, then serve `dist/` over HTTP (e.g. `python3 -m http.server 8080 --directory dist`). No runtime npm package, API, database or credentials are required. The same artifact can be hosted on a static host. No deployment configured in this PR.

Features: overview, searchable/filterable supplier directory, add example supplier, registration edits, validated local research import, example quote comparison and deterministic audit with trace, IndexedDB persistence and reset. The seed includes eight public names, not their real relationship status. Private catalog import requires an explicit file choice and confirmation, replaces current workspace and persists only selected fields. Use an authorized private/local browser profile for confidential research. Browser persistence is not an authenticated data store, and clearing site data removes it. No network calls, analytics, real payments, bookings, communications or AI. Commission inputs are fictional; the rates are not derived from the imported research. No full approved public catalog is bundled.

Next: validate browser behavior (including storage denied, concurrent tabs and import errors), review approved supplier data for public redistribution, add travel/customer/itinerary/portal modules, and migrate reviewed React components or evaluate retaining a static shell. Keep financial and supplier logic reusable and production adapter separate.

Travel operations are documented in [TRAVEL_OPERATIONS.md](TRAVEL_OPERATIONS.md).

## Local save and recovery

Both interfaces share one IndexedDB workspace. A genuinely absent workspace can receive example data on startup; an existing unreadable record is left untouched. If Atlas reports unreadable data, keep the same browser profile and do not clear site data. A failed save is not a commit: retain the form or copy the draft if a reload is needed. A second save while the first is pending is rejected rather than queued. The archive is a private export, not an automatic restore mechanism.

A travel-file link selects a record in the local workspace; it does not share the record with another browser or grant access to the traveler preview. Use an approved Client Pack export for an offline handoff instead.

Current React and legacy builds share a local revision and check a unique save token in the same transaction. If another tab saves first, Atlas warns you and rejects the stale write; it does not merge drafts or reload your tab. Copy any unsaved fields, reload, and reapply them. This build upgrades IndexedDB to version 2 without rewriting existing records and prevents version-1 builds from reopening the upgraded database. Close old Atlas tabs if the upgrade is blocked. Older snapshots remain readable; a successful edit records the workspace format and revision without moving or deleting records.
