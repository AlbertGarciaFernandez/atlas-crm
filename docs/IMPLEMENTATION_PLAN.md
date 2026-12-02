# Atlas CRM standalone implementation plan

Keep the Atlas brand and travel domain. The public repository has a new history and must not contain production secrets, customer information, restricted supplier agreements or private research. The public live demo will use approved real supplier research and synthetic customer and booking data. Private integration tests use the full catalog outside the repository. Public browser assets are downloadable.

| Milestone | Deliverable | Acceptance gate |
|---|---|---|
| P0 | Standalone repository | Initial core and documented migration scope; original app untouched. |
| P1 | Business engines | Test money, missing values, rule precedence, currency, dates and parity with original production RPC. |
| P2 | CRM UI and adapters | Extract reviewed travel UI and dependencies; IndexedDB demo CRUD, reset and persistence; authenticated production adapter later. |
| P3 | Supplier intelligence and pricing | Validate imported catalog, preserve registration and market eligibility separately, review approved public fields, compare equivalent quotes. |
| P4 | Workflows and automations | Typed triggers, conditions, steps, logs, dry run, replay, idempotency and human approval; no live outbound actions in demo. |
| P5 | Documents, itinerary and portal | Text/PDF extraction with evidence, manual review, linked bookings, traveler view with synthetic data. |
| P6 | Optional AI | Off by default; local or server-side provider, structured outputs, costs, limits, timeout and evidence checks. |
| P7 | Live showcase | English-first, Spanish option, deterministic end-to-end flows, real approved supplier dataset, independent deploy, browser tests and accessibility. |
| P8 | Production migration | Backups, parity, staging, security and rollback; reconnect web lead intake only after approval. |

## Extraction rules

Review transitive imports, auth boundaries, configuration, CSS, assets, SQL contracts and commercial logic. Do not fork the agency's private history. Keep travel modules: customers, suppliers, quotes, bookings, travel, itinerary, payments, reminders, portal. Do not extract marketing routes. Existing server actions must not bypass authentication. Demo adapters cannot connect to production.

Initial test scenario: browse approved suppliers, validate and preview a local catalog import, compare two example quotations, process a sample confirmation, approve itinerary item, simulate a reminder, inspect workflow trace, reload and reset. Any sample rates must be labeled synthetic. Unverified rates remain unknown. No real messages, payment or bookings.

## Limitations

The initial code is a portable core rather than the extracted UI. No production parity, database adapter, live AI, deployment or E2E tests yet. Public supplier projection requires explicit approval of record and field scope. The full catalog is not bundled.
