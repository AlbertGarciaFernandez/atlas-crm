# TASS parity of the public local demo

Updated 4 December 2026 (DOC-03), at commit `773638e` on `feat/ux-refinement` / `feat/connected-agency-workspace`.

This compares the 54 rows of the TASS feature matrix (2 December 2026 research archive) with this repository: the public, local, serverless demo. It does not describe the private production repository. The archive (functional audit, workflows, product spec, roadmap and feature matrix) documents 15 menu surfaces and one public form, and records no end-to-end business writes in TASS: a visible TASS button is not taken as a verified external action.

Legend: ✅ implemented and tested · 🟡 partial · ⛔ out of scope by design (no server, no sending, no real payments or integrations) or dropped by decision · ❌ missing. Pending work points to the tasks in the demo plan (phase 10, H5).

**Summary: 36 ✅ · 8 🟡 · 5 ⛔ · 5 ❌.** Since the first coverage review (4 December 2026: 32 · 11 · 4 · 7), TASS-01/02/03 closed rows 6, 9, 11 and 21, and the itinerary map (27) was dropped at the user's request.

| # | Module | TASS feature | Prio | Status | Where / what is missing |
|---|---|---|---|---|---|
| 1 | Workspace | Operational dashboard | P0 | ✅ | Overview: metrics, quick actions, alerts; BI with definitions and the records behind each number (`src/metrics.ts`) |
| 2 | Workspace | Kanban pipeline and list view | P1 | ✅ | `react-ui/sales.tsx`: board, table view, drag to stage; every change goes through `src/application/pipeline.ts` |
| 3 | Workspace | Agenda and calendar | P1 | ✅ | Agency calendar derived from departures, returns, payment deadlines, services and tasks |
| 4 | Workspace | Notifications | P1 | ✅ | Alerts & deadlines: read/unread, snooze, complete task, source navigation |
| 5 | Workspace | Quick actions | P0 | ✅ | Quick actions and module search (⌘K) |
| 6 | Sales | Multi-block intake | P0 | ✅ | Customer request form (`react-ui/intake.tsx`): Disney, Universal, cruise and tailor-made blocks, one age 0–17 per child, consent. Local only: a public endpoint would need a server |
| 7 | Sales | Persistent reception and source | P0 | ✅ | Inquiry source and received time |
| 8 | Sales | Manual inquiry | P1 | ✅ | Inquiry inbox and pipeline dialog, same form |
| 9 | Sales | Inquiry search and filters | P1 | ✅ | Text search over customer, email, phone, destination, notes, next action and product blocks; stage, product and source filters |
| 10 | Sales | Customer profile CRUD | P0 | ✅ | `saveCustomer`, edit, archive |
| 11 | Sales | Link existing customer by contact | P0 | ✅ | `src/intake.ts`: normalized email/phone; one match proposed, several must be chosen, a new customer is explicit; never merged; idempotent retry |
| 12 | Sales | Communication history | P1 | ✅ | One composer (prepare, mark opened, record); customer file and communication center |
| 13 | Sales | Commercial follow-up | P1 | ✅ | Tasks, next action and date |
| 14 | Sales | Prefilled proposal | P0 | ✅ | Sourcing and quote prefilled from the inquiry |
| 15 | Sales | Line builder and total | P0 | ✅ | Itemized quote (EUR) |
| 16 | Sales | Presets by product | P0 | ✅ | `src/offers.ts`: cruise, parks, combined, tailor-made |
| 17 | Sales | Proposal versioning | P0 | ✅ | Immutable revisions (`supersedes`) |
| 18 | Sales | Private PDF and delivery | P0 | 🟡 | Local PDF/HTML from a reviewed, revocable snapshot; no private link or delivery (needs a server) |
| 19 | Sales | Acceptance and conversion to trip file | P0 | ✅ | ADR-03 `acceptAndBook`: acceptance record and booking per option; the board only marks Won from that record |
| 20 | Sales | Reusable message templates | P2 | 🟡 | Generated drafts (ES/EN); no editable library with variables → `TASS-04` |
| 21 | Operations | Trip files, filters and status | P1 | ✅ | Trip file list with derived, explained status (quoting, upcoming, traveling, completed, cancelled), filters and links (`src/trip-status.ts`). The file header shows the same derived status, the balance and the next alert (MOD-03) |
| 22 | Operations | External bookings | P1 | ✅ | Bookings, linked services, references |
| 23 | Operations | Travelers and lead traveler | P1 | ✅ | Travelers and companions per trip; `travelerIds` on services |
| 24 | Operations | Flights and accommodation | P1 | ✅ | Typed services; hotel and cruise have their own fields (flight has none) |
| 25 | Operations | Tickets, transfers, insurance, activities | P1 | ✅ | Service kinds |
| 26 | Operations | Day-by-day itinerary | P0 | ✅ | Time, place, transport, internal note, suggested items |
| 27 | Operations | Integrated map | P3 | ⛔ | Dropped by the user (4 December 2026); the CSP (`connect-src 'none'`) also blocks external tiles |
| 28 | Operations | Documents/vouchers and delivery | P1 | ✅ | Attachments, confirmation review with fingerprint, selection in the client pack |
| 29 | Operations | Traveler portal | P0 | 🟡 | Local view of the published snapshot; no authenticated access (needs a server) |
| 30 | Finance | Deposit and installments | P1 | ✅ | Deposit + 1/2/4/6/12 installments, plan adjustment with history |
| 31 | Finance | Partial payments and progress | P1 | ✅ | Receipt reference required, refunds as separate movements |
| 32 | Finance | Due dates and reminders | P1 | ✅ | Alert per installment on the local date |
| 33 | Finance | Online payment | P3 | ⛔ | No real payments by design |
| 34 | Finance | Financial reports and export | P2 | 🟡 | Explainable BI; no report export (only the full workspace archive) → `TASS-06` |
| 35 | Finance | Currencies and FX | P2 | ❌ | EUR only → `TASS-07`, needs a user decision |
| 36 | Finance | Commission engine and split | P0 | ✅ | `calculateCommission`, scoped rules and split |
| 37 | Finance | Settlement and reconciliation | P1 | ✅ | Commission ledger with settlement records; a pasted supplier statement is compared line by line and reviewed (a review aid, not accounting) |
| 38 | Marketing | Reversible archive with reason | P1 | ✅ | Archive history per inquiry |
| 39 | Marketing | Audiences and segments | P2 | 🟡 | Consent and language only; no segments by destination, tag or trip history → `TASS-05` |
| 40 | Marketing | Campaign, send and response | P2 | 🟡 | Drafts rechecked against current consent; nothing is sent (by design); recording a reply that creates an inquiry is missing → `TASS-05` |
| 41 | Marketing | Customer export | P2 | ❌ | Only the full JSON archive; no customer CSV → `TASS-06` |
| 42 | System | Rules and alert center | P1 | ✅ | Visual rules with history, alerts |
| 43 | System | Data flow and traces | P2 | ✅ | Workflow engine with traces; automation history |
| 44 | System | Webhooks and automation | P2 | ⛔ | No external integrations by design |
| 45 | System | Starter suite and branding | P3 | ❌ | No agency settings (name, WhatsApp, destinations); pack branding is fixed → `TASS-09` |
| 46 | System | Users, roles and permissions | P3 | ⛔ | Single-user local demo |
| 47 | System | General settings | P3 | ❌ | Settings has appearance, export, archive restore into a separate copy and reset only → `TASS-09` |
| 48 | Intelligence | Catalog, promotions and agreements | P0 | ✅ | Catalog, local agreements, promotion precedence, renewals |
| 49 | Intelligence | Price and commission comparison | P0 | ✅ | `compareSourcing` with scoped agreements and terms |
| 50 | Intelligence | Assisted commercial briefing | P2 | 🟡 | Deterministic Copilot ("Explain why"); no AI model by design |
| 51 | Intelligence | Confirmation extraction from text | P1 | ✅ | Reviewed document confirmation |
| 52 | Intelligence | OCR and PDF extraction | P2 | 🟡 | Digital PDF text (bundled PDF.js worker); no OCR (`DOC-02`, optional) |
| 53 | Intelligence | Traveler assistant | P2 | ❌ | No traveler questions in the portal → `TASS-08` |
| 54 | Intelligence | Live price/availability connections | P3 | ⛔ | No integrations by design |

## Done since the previous version of this document

The earlier text predated cuts 5–9 and listed as pending several things that now exist:

- **Independent acceptance** (row 19): `acceptAndBook` records the exact acceptance with its booking; an older booking is never taken as an acceptance, and the pipeline enforces the same rule.
- **Commission ledger and reconciliation** (37): settlement records and reviewed statement comparison.
- **Consent-aware campaigns** (40): audiences limited to recorded opt-in, rechecked when saved; nothing is sent.
- **Published snapshots** (18, 29): allowlisted, versioned and locally revocable client packs, with HTML and PDF export.
- **Refunds and plan history** (30, 31): refunds point at the original receipt; plan changes keep the previous plan.
- **Intake, duplicates and trip files** (6, 9, 11, 21): TASS-01/02/03.

## Limits that stay by design

- No server: no public form endpoint, private links, authenticated portal or remote revocation. Saved PDF and HTML copies cannot be revoked.
- No sending: messages and campaigns are prepared and recorded by hand; "opened" means opened in the agent's own app.
- No real payments, bookings or supplier confirmations; payments and confirmations are recorded with evidence and reviewed by a person.
- No live research, rates, inventory, AI model or OCR. Rate rules apply only after an explicit click and quote review.
- One local user; no roles.
- Fictional data only (`@example.invalid`). No private source archive, confidential rates or real customers are published.

## Pending, in order (demo plan, phase 10)

1. `TASS-04` templates with variables, `TASS-05` segments and campaign replies, `TASS-06` customer CSV and report export, `TASS-08` traveler questions (P2).
2. `TASS-09` agency settings and branding (P3).
3. Decision before any work: `TASS-07` currencies and FX.
