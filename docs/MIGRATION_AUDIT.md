# Provider Migration Audit

**Audit date:** 2026-12-27

## Repository state before migration

The repository contained only two Markdown specifications, four
provider-research/fixture artifacts from the previous provider direction,
and no executable frontend or backend project. There were no package
manifests, source modules, tests, environment files, or configured LLM.
Consequently, there was no working runtime functionality to preserve or
provider client code to replace.

## Migration completed in this pass

- Replaced the provider assumptions in the PRD and phase plan with
  Open-Meteo forecast/geocoding contracts.
- Reviewed official forecast, geocoding, terms, pricing, and licence
  documentation.
- Verified live geocoding and forecast JSON responses and captured
  sanitized fixtures.
- Added an HTTPX-backed FastAPI provider adapter with input validation,
  normalized current/hourly/daily records, geocoding, timeouts, rate-limit
  handling, and controlled provider errors.
- Added `/api/v1/health`, `/api/v1/locations/search`, and
  `/api/v1/weather` endpoints plus mocked adapter/route tests.
- Finalized and implemented the versioned chat contract, deterministic
  `/api/v1/chat` flow, timezone-aware relative periods, and controlled
  chat errors.
- Added a responsive Next.js chat interface with browser geolocation,
  manual Open-Meteo location search, forecast display, and attribution.
- Smoke-tested the browser flow against the local backend and live
  Open-Meteo for location search and current conditions.
- Added provider integration notes, a capability matrix, architecture
  overview, and a versioned chat API draft.
- Removed old provider-specific research notes and fixtures.

## Still to implement

- LLM provider selection/configuration, structured interpretation, and
  generated response grounding; the current chat uses deterministic
  parsing and a grounded template.
- Frontend automated tests and broader keyboard/accessibility coverage.
- Selective provider variable requests, bounded retries, redacted
  structured logging, and deployment hardening.
- Production confirmation of terms, quotas, and attribution requirements.

See `WEATHER_CHATBOT_IMPLEMENTATION_PLAN.md` for the sequenced work.

