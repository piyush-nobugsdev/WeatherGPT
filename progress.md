# Project Progress

**Last updated:** 2026-12-27  
**Project:** Weather Intelligence Chatbot  
**Primary weather provider:** Open-Meteo

## Current status

A working vertical slice now runs from the Next.js UI through FastAPI to
Open-Meteo and back. Chat responses are deterministic and grounded in the
returned weather fields. LLM integration, frontend automated tests, and
deployment hardening remain.

## What is built

- **API contract:** Frozen V1 chat request/success/error shapes, location
  behavior, resource routes, and grounding rules in
  `docs/API_CONTRACT.md`.
- **FastAPI backend:**
  - `GET /api/v1/health`
  - `GET /api/v1/locations/search`
  - `GET /api/v1/weather`
  - `POST /api/v1/chat`
- **Open-Meteo adapter:** Async HTTPX geocoding and forecast requests;
  coordinate/horizon validation; timeout, rate-limit, transport, and
  malformed-response handling; normalized current/hourly/daily records
  retaining units, timezone, and timestamps.
- **Chat flow:** Deterministic intent classification; simple explicit
  place extraction and precedence; geocoding with no-result/ambiguous
  outcomes; timezone-aware today/tomorrow/afternoon/tonight/week periods;
  unsupported-warning response; deterministic grounded summary; request
  IDs and source metadata.
- **Next.js frontend:** Responsive chat UI, suggestion prompts, manual
  place search and result selection, browser geolocation on user action,
  loading/error states, current metrics, daily preview, and Open-Meteo
  attribution.
- **Documentation and fixtures:** PRD/SRS, implementation plan, API
  contract, architecture, provider research, migration audit, setup
  instructions, and sanitized Open-Meteo fixtures.

## Verification

- `python -m pytest backend/tests -q` — **20 passed**.
- `npm run lint` — passed.
- `npm run build` — passed (Next.js production build and TypeScript).
- Local browser smoke test passed: searched/select Bengaluru, submitted a
  current-weather question, and displayed live Open-Meteo data and units.
- A live Open-Meteo geocoding-to-forecast smoke test passed.
- Backend tests report one upstream Starlette/AnyIO deprecation warning;
  no failures.

## Not complete

- LLM provider selection/configuration, structured query interpretation,
  and answer generation. No LLM credentials or client are configured.
- Robust natural-language parsing beyond deterministic supported phrases.
- Frontend component/E2E tests and full geolocation permission testing.
- Forecast request optimization (the adapter currently requests all
  current/hourly/daily variable groups), bounded retry policy, and
  structured redacted logging.
- CI, production CORS/HTTPS/rate limiting, deployment, and monitoring.
- Final provider terms/quota/attribution review for the actual deployment.
- Official weather warnings, which remain out of V1 scope.

## Remaining work — two parallel groups

The chat API contract is frozen. These groups can proceed independently
against it; coordinate any proposed contract changes before implementation.

### Group A — Backend intelligence and reliability

**Goal:** Complete backend query understanding, grounded answers, and
provider operations. No frontend dependency.

- Select/configure an LLM provider with server-side credentials.
- Add strict structured intent parsing; keep date/time resolution and
  provider calls in backend code.
- Add grounded answer generation from normalized data with deterministic
  fallback.
- Test ambiguous/unsupported requests, missing weather fields, timezone
  boundaries, LLM failures, and grounding.
- Optimize provider requests by intent; add bounded transient retries and
  structured redacted logs.

**Exit:** Mocked backend tests demonstrate correct intent, honest
limitations, grounded answers, and controlled failures.

### Group B — Frontend quality and release foundations

**Goal:** Test and harden the existing Next.js UI without waiting for
LLM work. Use mocked API responses where needed.

- Add UI/interaction tests for place search, selection, chat, loading,
  errors, and location precedence.
- Cover geolocation success, permission denial, timeout, and unavailable
  browser support.
- Audit keyboard/focus/accessibility and mobile behavior.
- Add CI for backend tests and frontend lint/build/tests.
- Document environment/deployment configuration, CORS, HTTPS, limits,
  privacy, secrets, and rollback.
- Review Open-Meteo terms, quotas, and attribution for deployment.

**Exit:** Frontend tests pass with mocks, accessibility findings are
addressed, and deployment readiness is documented.

### Shared integration gate

After both groups finish, validate the full API contract, cross-stack
request IDs, provider/LLM failures, production build, and deployment
acceptance. Keep any contract change coordinated and versioned.

## Phase tracking

| Phase | Status | Notes |
|---|---|---|
| Phase 0 — Project foundation and contract | Partially complete | Next.js/FastAPI projects and frozen API contract exist; CI, environment examples, and broader baseline conventions remain (Group B). |
| Phase 1 — Open-Meteo research and feasibility | Complete for current V1 scope | Official docs and live responses verified; production terms/quota review remains a release gate. |
| Phase 2 — Backend foundation and domain models | Partially complete | FastAPI routes, typed chat schemas, request IDs, controlled errors, and HTTPX lifecycle exist; structured redacted logging remains (Group A). |
| Phase 3 — Provider adapter and location resolution | Mostly complete | Geocoding and forecast endpoints work; selective variable requests and bounded retries remain (Group A). |
| Phase 4 — Query interpretation and period resolution | Partially complete | Deterministic intent, supported relative periods, and simple place extraction are implemented; LLM interpretation remains (Group A). |
| Phase 5 — Grounded answer generation | Partially complete | Deterministic grounded summaries work; LLM phrasing and expanded grounding validation remain (Group A). |
| Phase 6 — Frontend | Implemented; tests pending | Next.js UI builds and passed a manual local browser smoke test; interaction/a11y tests remain (Group B). |
| Phase 7 — End-to-end integration | Partially complete | Manual location-search-to-live-weather flow passed; automated E2E/failure flows remain after both groups. |
| Phase 8 — Hardening and release | Not started | Deployment, production policy, monitoring, and final compliance checks remain (primarily Group B). |

