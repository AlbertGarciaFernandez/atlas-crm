# TASS audit follow-up (2 December 2026 source archive)

Reviewed original TASS_FUNCTIONAL_AUDIT, TASS_WORKFLOWS, ATLAS_TRAVEL_OS_PRODUCT_SPEC, ATLAS_IMPLEMENTATION_ROADMAP and feature matrix. The archive documents 15 menu surfaces and one public form; it explicitly records zero end-to-end business writes in TASS. Do not equate visible buttons with verified external actions.

F02/F03 / ATL-003: grouped mutually exclusive alternatives, service presets (cruise, parks, combined, tailor-made), itemized totals, validity, inclusions/exclusions, explicit approval and printable comparison. Existing proposal rows represent individual alternatives, with independent revision history; this is a local adaptation, not the original production revision/alternative schema. Booking one blocks other options and moves the corresponding linked lead. Proposal KPI uses the maximum unbooked option or accepted booked option per group, not the sum; not earned revenue.

Remaining priorities from the audit: F04 service records linked to reservations; F05 arbitrary installment schedules and idempotent receipts; F06/F07 published snapshots and private revocable portal (server needed); F08/F09 archive/recovery; F10 consent-aware campaign audience and outbox; F11 commission settlement; F12 derived alerts. Public conditional intake, role boundaries and live channels require separate validation. No production code, private source archive, confidential rates or real data published.
F04/ATL-103: separate typed service records, trip-scoped booking reference, dates and deadline, explicit planned/reserved/confirmed/issued/cancelled transitions. F12/ATL-107: derived local attention inbox for deadlines, payments and tasks, read/unread and one-day snooze, contextual source navigation. Resolution follows source state; no external delivery or worker. Service types are generic rather than detailed flight/hotel/cruise schemas.

F08/F09 / ATL-102: reversible inquiry archive with reason, tags and optional review date. Original customer, trip and proposal links remain. Archived inquiries excluded from active pipeline and open budget; reactivation restores the same record. Last archive metadata retained (not a full event history). Existing tasks remain visible; agent decides whether to complete or reschedule. Travel-file section shortcuts provide contextual navigation without opening a different journey. No marketing eligibility inferred from archive.

F05 / ATL-106: optional 1, 2, 4, 6 or 12 balance installments plus separate deposit, generated from explicitly chosen start/end deadlines with integer-cent allocation and ordered dates. This differs deliberately from the ambiguous TASS installment-count semantics. The trip payment form requires a unique receipt reference; repeating the same reference/booking/amount is idempotent, mismatches rejected. Older generic/legacy payment forms still support unreferenced payments. No reversals, actual bank reconciliation or supplier payment-plan validation.


## Workflow-by-workflow comparison (local public showcase)

| Source | Current local scope | Outstanding |
|---|---|---|
| F01 / ATL-101 | Manual/customer-linked inquiry, date and pax counts, one trip per inquiry | public conditional multi-product intake and ambiguous contact matching |
| F02 / ATL-003 | itemized alternatives, presets, validity, explicit approval, print preview | private PDF delivery and shared revision envelope |
| F03 / ATL-003 | accepted option to recorded reservation, duplicate conversion blocked | independent acceptance record, real supplier confirmation |
| F04 / ATL-103 | service types, booking linkage, deadlines and confirmation reference | typed flight/hotel/cruise fields, traveler-level assignments |
| F05 / ATL-106 | deposit, balance installments, partial payments, receipt duplicate prevention on trip form | reversal, arbitrary due-date editing, reconciliation, currencies |
| F06 / ATL-105 | scoped editable itinerary, local read-only preview and print | authenticated grants, publication snapshots and revocation |
| F07 / ATL-104 | local PDF/TXT attachments, download, scope | verification/publication workflow, private storage, OCR |
| F08/F09 / ATL-102 | linked tasks, messages prepared, reversible inquiry archive | full audit log, automated follow-up and scheduled reactivation |
| F10 / ATL-202 | no campaign execution | consent-specific audience, frozen draft and outbox |
| F11 / ATL-108 | commission research and quote estimate | realized commission ledger and settlement |
| F12 / ATL-107 | derived attention inbox, read/unread, snooze, source resolution | owners, rules, event history and external delivery |

The original production repository has additional implementations identified in the archive; this comparison describes the separate public local demo, not production. Do not copy private commercial data or original research into the public repository.
F11 / ATL-108: local booking-linked commission ledger, separate estimate/confirmed net/received/outstanding, required supplier evidence, partial receipts and duplicate reference prevention. Customer payment balances unchanged. No actual settlement integration, accounting, reversals or statement matching. Unlinked legacy bookings are not presented as commissionable by assumption.

Alternative revisions can update validity, inclusions and exclusions without mutating previous snapshots. Browser coverage includes booking-linked commission confirmation and partial receipt, in addition to the grouped offer/instalment journey.

## Workspace UX
Travel files and customer profiles use keyboard-accessible contextual tabs. Forms stay mounted while switching tabs within the same record; switching record resets unsaved form state. Payments and services share the reservation tab, quote conversion remains in Quotes. Existing persisted data is unchanged.

## Structured commercial intelligence
Explicit confirmed local rate rules can be scoped to market, exact brand/product, booking and travel dates, base and retained share, with exception/promotion precedence. Equal-priority ties fail closed. Imported narrative rates remain manual selections; no automatic inference of applicability. Renewal queue and supplier-linked recorded performance included. Rule application requires an explicit click and quote review; no live inventory or automatic booking.

## Traveler experience and local publication
Manual per-trip destination guide with sourced and dated entries, editorial branded proposal/guide preview, explicit current approved proposal or one-offer alternative selection, allowlisted snapshot fields, optional selected attachments, local version and revocation. Traveler portal can show the approved snapshot instead of live internal draft. Standalone HTML download prints to PDF via browser; selected attachments are separately downloadable. Revocation affects local view only, not saved copies. No remote grants, identity verification, live content research, photo uploads, direct PDF binary generator or customer acceptance endpoint.

Quote comparison now rejects out-of-scope structured agreements and mismatched retained share/total commission base. Manual cancellation/deposit/payment terms appear beside price and net commission and are preserved with the reviewed quote. Terms are not independently validated by a supplier.

Client packs additionally export a genuine multi-page PDF locally using pinned pdf-lib 1.17.1, with optional agent-provided cover photograph resized in-browser. No external requests or font downloads; standard PDF fonts support Latin text, HTML print remains fallback for other scripts. Cover photograph is explicit and part of the reviewed snapshot. PDF and HTML exports are not remotely revocable.

Supplier profile now separates overview, products/markets, agreements and evidence. Browser tests include the scoped agreement workflow and the real client-pack PDF download. The visual review artifact includes a sample PDF and screenshot generated from fictional records.

## Agency operations
Independent inquiry inbox with stage, product, source and text filters; manual multiproduct intake (Disney, Universal, cruise, hotel, flight and ancillary products), received timestamp on new records and retained context. Operational calendar derives day/week/month agenda from departures, returns, recorded payment deadlines, services and tasks. No public form endpoint, external synchronization or automatic contact matching.

Agency automation previews new inquiry and payment/service deadline tasks, revalidates the selected candidates at commit time, and uses stable source IDs to prevent duplicate tasks. Global communication history shares existing customer records. Campaign drafts restrict the selected audience to active customers with recorded newsletter opt-in and email; recheck current eligibility when saving and display subsequent changes. No actual marketing send, scheduled workers, sync, or legal consent proof.

Digital PDF text extraction uses pinned PDF.js with a bundled same-origin worker and explicit page markers. File/page/text limits, signature check and human review remain mandatory; layout reconstruction can be imperfect, scanned PDFs and arbitrary supplier layouts are not guaranteed, no OCR or external API. Existing TXT workflow unchanged. Source text stays in component memory until reviewed activity is saved.

Contextual Copilot in each travel file uses read-only local tools: 30-day attention review, candidate supplier lookup with scoped rate match, current proposal/budget review, traveler-pack readiness, and a personalized follow-up draft. No other customer context, external model, invented itinerary, automatic writes or live quotation.

Customer tags and status filters; duplicate email/phone blocked unless agent explicitly reviews and allows a shared contact. Reusable companion records are customer-scoped, copied into travel files with the trip-specific age category; removing saved profile preserves historical traveler. No passport/identity records, automatic merge, or contact synchronization.

Itinerary activity details include local time, address, transport and traveler-facing notes; map links open external search only on click. Reviewed snapshots and HTML/PDF exports retain these fields. Local archival JSON export includes all workspace records and encoded attachments with an explicit confidentiality warning; no automatic restore/import or encryption yet. Export is for retention and inspection, not a fully validated disaster-recovery backup.

Reviewed document confirmation: labeled reference and supplier evidence, explicit human review against original source, exact title/date match and existing reserved service/booking link. Conflicting references or mismatching supplier evidence block the operation. Only local service status/evidence is recorded; no automatic supplier confirmation or financial mutation. Editable extracted text is not proof of authenticity.
