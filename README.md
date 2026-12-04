# Atlas CRM

**Intelligent Travel Operations**

Atlas CRM is an independent travel-agency operations platform built around real business needs at Atlas by Albert. This repository is its public development edition.

## Run locally

Requires Node.js 22.13+.

```sh
npm ci
npm test
npm run typecheck
npm run audit:catalog -- /path/to/authorized/catalog-staging.json
```

The initial core validates supplier research, reports data quality, projects explicitly approved public fields, calculates commissions with integer minor units and runs deterministic workflows with step-level traces. No database or AI key is required.

The core now includes a local-first browser preview. Run `npm run build` and `python3 -m http.server 8080 --directory dist`, then open `http://localhost:8080`. See [local demo details](docs/LOCAL_DEMO.md). The primary interface is React; the legacy UI is available at /legacy.html. Four fictional travel scenarios are loaded in a fresh or reset workspace. This is not a deployed CRM or a complete extraction of the production application. See [the implementation plan](docs/IMPLEMENTATION_PLAN.md).

For browser tests, run `npx playwright install chromium`, `npm run build`, and `npm run test:e2e`. Playwright starts its own loopback server on port 4173; set `ATLAS_E2E_PORT` to another free port if needed. The test server does not reuse the interactive preview on port 8080.

## Code quality

- `npm run lint` checks the TypeScript domain and React UI, including unused code, the Rules of Hooks and effect dependencies.
- `npm run format` formats all of `react-ui/` and `src/`, including the React styles and markup. `npm run format:check` checks the same files without changing them. For a smaller diff, use `npm exec -- prettier --write path/to/file.tsx`.
- Both checks run in the verification workflow before typecheck, unit tests, build and E2E. Keep behavior changes separate from mechanical formatting and use named handlers when JSX would otherwise contain a multi-step operation.

Keep private datasets and credentials outside the public repository. The public demo will use approved real supplier research and synthetic travelers and bookings. No real messaging, bookings, payments or production connection will be enabled.

The workspace is saved in this browser. If Atlas reports unreadable local data, keep the browser profile and do not clear site data. Atlas will not replace an unreadable workspace with examples. If a form cannot be saved, keep it open until you have copied the draft or can retry.

## First use (five-minute demo)

1. Open the preview. The overview shows four fictional journeys; use **Add sample customers, quotes and itineraries** to add five more fictional families (each with an inquiry, a day-by-day itinerary and a quote). Nothing already in the workspace is changed.
2. **Sales pipeline**: inquiries by stage, with each metric explaining the records behind it.
3. **Trips & itineraries**: pick a trip, then use the tabs for itinerary, quotes, sourcing, reservations, client pack and Copilot (*Explain why, with evidence*).
4. **Customers → Activity** or **Communication center**: prepare a message, mark it opened in your own mail app and record it manually.
5. **Agency automation**: simulate, review, apply or reject local tasks; the history shows every decision.
6. **Settings → Local data**: export a private copy before resetting the demo. **Restore a local archive** verifies and stores the archive as a separate copy, never over the current workspace.

## What is real locally and what is simulated

| Real in this browser | Simulated or out of scope |
| --- | --- |
| Data saved in IndexedDB, survives reload, conflict checks between tabs | No server, account, sync or backup outside this browser |
| Calculations: money in integer cents, commissions, balances, budgets | Supplier prices and availability are typed in by hand, never fetched |
| Validation, revalidation before saving, audit histories | Acceptances and bookings are local records, not supplier confirmations |
| PDF/HTML client pack generated on the device | Nothing is published online or emailed; packs are local snapshots |
| Attachments read and fingerprinted locally (PDF text, TXT) | No OCR of scanned documents |
| Deterministic Copilot over existing records | No language model or external AI call (model calls: 0) |
| Prepared messages and campaign audiences | Nothing is sent: no email, WhatsApp, SMS or scheduler |

All people, emails (`@example.invalid`) and bookings are fictional. Supplier names come from public research only.

## Architecture

TypeScript engines → repository contracts → browser-local demo persistence or authenticated production persistence. Optional AI assists with unstructured inputs; calculations, validation and workflow rules remain deterministic.

The initial money model assumes two-decimal currencies; use EUR for the initial demo. Production commission precedence and RPC parity remain to be tested. The workflow runner does not implement sandboxing, transactions, scheduling or persistence.

## Portfolio preview

The React showcase includes supplier research, customers, a validated sales pipeline, journeys and itinerary editing, booking balances, internal proposals, commercial comparison, data audits, visual reminder rules, and a read-only Copilot. Business metrics separate illustrative quotes and opportunities from booked value and collections. The static release requires no API key or database server. For screenshots and a compiled ZIP, open a successful GitHub Actions run. The optional server-only model adapter is documented in [AI_PROVIDER.md](docs/AI_PROVIDER.md); it is not enabled in the browser demo.
