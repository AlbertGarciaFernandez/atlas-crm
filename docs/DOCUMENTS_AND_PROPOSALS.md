# Document intake and proposals

The local-first demo now accepts pasted labeled text, with literal line-level evidence, strict ISO dates, explicitly EUR-labeled amounts, and nulls for missing/invalid/conflicting fields. No raw text is persisted. Review and approve a title/date before applying it as a planned activity; the travel engine validates the selected trip range. This is rule-based extraction, not OCR, PDF parsing or an LLM.

Create a one-line manual EUR quote draft linked to a trip; internal approval unlocks a copyable text preview. It does not confirm availability, accept on behalf of the traveler, send communications or create a booking. Both modules use the existing browser-local workspace and reset behavior. No network calls, new dependencies or paid AI.

Remaining: direct file/PDF ingestion, richer evidence and review history, multi-line proposals and versions, supplier quote association, authenticated production storage, React UI and browser E2E verification.

React additionally accepts local UTF-8 TXT files within size limits and provides a print stylesheet for reviewed proposal text. Browser save-as-PDF is available through the print dialog; no binary PDF parser, OCR, direct PDF generator or separately validated print artifact.
