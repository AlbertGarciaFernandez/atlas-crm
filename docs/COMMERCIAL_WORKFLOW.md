# Commercial workflow and automation builder

The commercial workspace coordinates literal document extraction, selected trip date checks, two explicitly selected operational supplier records, deterministic EUR commission calculations, warning generation and manual selection. Internal approval revalidates the reviewed output against current local state before atomically saving a proposal draft, a planned itinerary item and a supplier/quote snapshot. Raw source text is not persisted. No live availability, real contracts, external booking, or LLM calls. The proposal still requires its separate internal approval for export.

The automation builder stores manual payment reminder rules (departure window and minimum outstanding EUR), runs deterministic dry runs, and records the last 100 execution summaries and traces. No real scheduler, outbound actions or autonomous agents. All values are illustrative except explicitly imported authorized supplier metadata.

Remaining: actual browser end-to-end testing, richer supplier detail/commission evidence, provider adapters and React/Next.js migration, public catalog review and deployment.

## Browser release checks

Run npm install, npm run build, npx playwright install chromium, and npm run test:e2e. CI installs Chromium and tests browser persistence/reset, commercial approval, linked itinerary and proposal, and automation history. A compiled preview artifact is uploaded only after the checks pass. This does not enable public hosting. A Pages or Cloudflare deployment needs separate configuration.
