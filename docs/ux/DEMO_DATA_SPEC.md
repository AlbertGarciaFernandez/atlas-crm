# Demo data and scenarios (F4)

Volumen de «Full agency» (registros guardados): 35 clientes, 65 acompañantes, 45 solicitudes (1 archivada), 18 expedientes, 12 reservas, 18 servicios, 27 tareas, 25 comunicaciones, 4 campañas en borrador y 2 reglas. No se siembran ejecuciones de automatización; 5 registros de comisión y 1 adjunto.

## Generator contract (DEMO-01)

`src/scenarios.ts` · `generateScenario(key, {referenceDate, seed, now})` returns `{snapshot, counts, diagnostics}`. It is pure: the same key, generator version, reference date and seed give the same records and relations. `now` only fills `scenario.generatedAt`. The module never writes.

Each snapshot carries `scenario: {key, generatorVersion, referenceDate, seed, generatedAt}`. This metadata is separate from the IndexedDB format (`workspaceMeta`) and from the snapshot `version`. Changing `SCENARIO_GENERATOR_VERSION` does not touch saved workspaces.

| Key | Content | Dates |
|---|---|---|
| `empty` | Public supplier catalog only; every collection written empty, including `travel` and `leads`, so nothing falls back to the seed | — |
| `original` | Same records as the previous reset (`initialWorkspace`) with the four seed inquiries written explicitly | Fixed dates of the built-in demo |
| `original-samples` | `original` + the five sample files (`src/sample-data.ts`) | Fixed trip dates; sample inquiries received at the reference date, 09:00 UTC |

Fixed dates are not moved to the reference date; the preview says so. Operational alerts keep using the real local date. The additive "Add sample customers" action on Overview stays as before.

## Counts

`workspaceCounts` counts what the app shows, including the seed fallbacks for an older workspace without `travel` or `leads`: customers, trips, active and archived inquiries, quotes, bookings, payment and refund movements, services, itinerary activities, tasks, communications, commission records, client packs, attachments (count and bytes) and whether supplier research was imported.

## The twelve stories (DEMO-02)

`src/scenario-stories.ts` builds each story only through domain commands (`saveCustomer`, `createLead`, `createTripFromInquiry`, `createOffer`/`createDetailedProposal`, `approve*`, `attachProposal`/`moveLead`, `acceptAndBook`, `recordPayment`, `createService`/`updateService`, `addItem`, `addTraveler`, `confirmCommission`/`recordCommissionReceipt`, `saveGuide`, `createClientPacket`, `createTask`, `composeCommunication`, `archiveLead`). A command that refuses stops the generator: no state is written by hand.

- **IDs:** stable UUIDs from `atlas-demo:<seed>:<name>` (FNV-1a lanes), so routes accept them; another seed gives other IDs and the same stories.
- **Dates:** offsets from the reference date R. Trips, deadlines, installments and receipts move together.
- **People and suppliers:** invented, with ordinary names (no `(demo)` marker since the product-language pass) and `@example.invalid` emails. Bookings use three invented suppliers (Velaro Parks Wholesale, Nautilia Cruise Partners, Caminara Tours; `origin: 'example'`, not shown) that match no name in the public catalog, which is untouched. No customer, booking, document or supplier text says demo, fictional, synthetic, illustrative or example (unit test).

| Story | What it shows | Stage |
|---|---|---|
| Orlando Family Adventure | Disney + Universal brief with child ages, offer with Value/Premium, Premium accepted and booked, deposit, hotel/flight/tickets, travelers, itinerary | Won |
| Mediterranean Cruise | Interior/Balcony offer, Balcony booked, cruise service with ship and cabin, commission confirmed | Won |
| Japan Grand Tour | Approved quote, 8 itinerary days, 3 guide notes, published client pack | Proposal |
| Disneyland Paris | Departs R+10, fully paid, services issued, documents task | Won |
| Virgin Voyages Experience | Premium adults-only cruise quote, follow-up task (no brand agreement in the demo) | Proposal |
| Mexico & Caribbean | Trip created from the inquiry, no quote yet | Qualified |
| Australia Discovery | Flexible dates and a next action | New |
| Iceland in winter | Archived with reason, tag and review date R+90 | Archived |
| Greek islands cruise | Deposit paid, balance due R−5 unpaid, departure R+25 | Won |
| Lisbon and Porto | Travelled (R−40…R−33), fully paid, commission confirmed and partly received | Won |
| Seville and Granada | Hotel reserved on a booking, supplier confirmation to review | Won |
| New York city break | Moved to Lost, with a note | Lost |

Scenarios: **Full** (all 12), **Disney & Universal** (Orlando, Paris), **Cruise specialist** (Mediterranean, Virgin, Greek islands, Lisbon commission), **Tailor-made** (Japan, Australia, Mexico). Invariants are in `tests/scenario-stories.test.mjs` (unique UUIDs, stage coverage, fictional data, whole cents, dates across a month and year change, seeds); `e2e/scenarios.spec.mjs` loads Full through Settings and checks the board and trip statuses.

## Synthetic PDF attachment (DEMO-04)

The Seville story stores the supplier's hotel confirmation as a real trip attachment (`attachDocument`, kind `confirmation`, `seville-hotel-confirmation-demo.pdf`). `src/synthetic-pdf.ts` writes it synchronously, so scenarios stay pure:

- **The file:** one A4 page, standard Helvetica, one text object per line (selectable and extractable), printable ASCII only. The writer allows up to 40 lines of 90 characters, and the attachment's 5 MB and 30-page limits still apply.
- **No dates or IDs inside the file:** the same input gives the same bytes.
- **Content:** labelled synthetic and "Not a real booking". The service, date (R+40), reference `DEMO-SEV-4821` and supplier match the reserved service and its booking.
- **Not pre-applied:** attaching is not verification, so the service stays reserved until a person reviews this file in the trip's Documents tab.
- **Tests:** `tests/synthetic-pdf.test.mjs` loads the file with pdf-lib and extracts it with PDF.js. It covers confirmation only with review, refusal for another service, and refusal for a shifted date. The e2e test downloads the file, extracts it in the browser under the CSP, and confirms the service with the file's evidence and fingerprint.
- **No OCR.** The writer is used instead of pdf-lib only because pdf-lib saves asynchronously.

## Replacement (DEMO-03, UX-08)

Settings → Sample workspaces (load) and Local data → Reset workspace (the `full` scenario, dated today) share `ReplaceWorkspace`:

1. Preview without writing: current and resulting counts, imported research, diagnostics.
2. Copy offered: downloads the private archive. A failed copy does not count; replacing then needs "Replace without keeping a copy" again.
3. Explicit confirmation, visible Cancel.
4. One write through the versioned commit. If another tab changed the workspace, nothing is replaced ("No data was changed").

If the selected scenario, generator version, reference date and seed match the loaded one, Load is not offered and edits stay; "Recreate from scratch…" opens the same guided replacement. Legacy keeps its own reset.

## Pending

- DEMO-02 (rest): grow Full toward the target volumes, and add companions, campaign drafts and rule runs, still through domain commands.
