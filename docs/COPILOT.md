# Atlas Copilot (deterministic tools)

Read-only typed requests for supplier search, data quality audit, payment reminder preview and trip summary. All outputs use the existing local engines and are labeled with their data origin. No arbitrary commands, model provider, external network call, or write tool. Unknown values remain unknown; invalid requests fail without a result. The React operations view displays traces and existing saved reminder execution summaries. This is a structured assistant, not a conversational LLM or autonomous agent.

Future optional server-side adapters may convert natural language into a validated allowlisted request, without authority to make bookings, send messages, change records, or disclose unauthorized data. API keys must never be embedded in the static build. Add separate consent, budget, authentication and evidence evaluations before enabling live AI.

The question interface now supports explicit English/Spanish command templates, parsed locally into the four allowlisted tools. Unsupported and ambiguous questions are rejected. This is intentionally not general free-form LLM reasoning.
