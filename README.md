# Atlas CRM

**Intelligent Travel Operations**

Atlas CRM is an independent travel-agency operations platform built around real business needs at Atlas by Albert. This repository is its public development edition.

## Run locally

Requires Node.js 22.13+.

```sh
npm install
npm test
npm run typecheck
npm run audit:catalog -- /path/to/authorized/catalog-staging.json
```

The initial core validates supplier research, reports data quality, projects explicitly approved public fields, calculates commissions with integer minor units and runs deterministic workflows with step-level traces. No database or AI key is required.

The core now includes a local-first browser preview. Run `npm run build` and `python3 -m http.server 8080 --directory dist`, then open `http://localhost:8080`. See [local demo details](docs/LOCAL_DEMO.md). The primary interface is React; the legacy UI is available at /legacy.html. Four fictional travel scenarios are loaded in a fresh or reset workspace. This is not a deployed CRM or a complete extraction of the production application. See [the implementation plan](docs/IMPLEMENTATION_PLAN.md).

Keep private datasets and credentials outside the public repository. The public demo will use approved real supplier research and synthetic travelers and bookings. No real messaging, bookings, payments or production connection will be enabled.

## Architecture

TypeScript engines → repository contracts → browser-local demo persistence or authenticated production persistence. Optional AI assists with unstructured inputs; calculations, validation and workflow rules remain deterministic.

The initial money model assumes two-decimal currencies; use EUR for the initial demo. Production commission precedence and RPC parity remain to be tested. The workflow runner does not implement sandboxing, transactions, scheduling or persistence.
