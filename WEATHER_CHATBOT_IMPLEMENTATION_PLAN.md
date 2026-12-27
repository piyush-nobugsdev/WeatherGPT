# Weather Intelligence Chatbot — Implementation Plan

**Version:** 1.1  
**Status:** Provider migration planning baseline  
**Target architecture:** Next.js + FastAPI + Open-Meteo + LLM  
**Delivery:** Small, testable phases with fixture-based integration

## 1. Current repository state

The repository has specifications, architecture/API documentation,
sanitized Open-Meteo fixtures, a Next.js frontend, a FastAPI provider
adapter/chat route, and focused backend tests. It has no configured LLM,
frontend automated tests, or deployment setup. The provider migration
replaced the prior provider documentation and fixtures; there was no
existing runtime adapter to migrate.

The intended architecture and product requirements are specified in
[Technical Architecture](docs/TECHNICAL_ARCHITECTURE.md) and
[PRD/SRS](WEATHER_CHATBOT_PRD_SRS.md).

## 2. Workstreams

| Workstream | Responsibility | Deliverable |
|---|---|---|
| A — Product/API | Requirements, response/error contracts | Versioned contract |
| B — Provider | Open-Meteo verification and adapter | Capability matrix and tested client |
| C — Backend | FastAPI core, schemas, orchestration | Working backend |
| D — LLM | Structured intent and grounded phrasing | Validated LLM adapter/prompts |
| E — Frontend | Chat, location permission/search, display | Working Next.js client |
| F — QA/integration | Fixtures, tests, regression and release | Test and acceptance report |

One person can own multiple roles; each deliverable needs one accountable
owner.

## 3. Shared implementation rules

1. `docs/API_CONTRACT.md` is the frontend/backend integration boundary.
2. Keep deterministic tests independent of live provider and LLM services.
3. Use sanitized JSON fixtures and typed schemas.
4. Keep Open-Meteo request/response details in the backend provider
   adapter.
5. Never let the LLM make weather API calls.
6. Never present Open-Meteo model data as official government warnings
   or direct station observations.
7. Surface provider/LLM failures; do not silently substitute values.
8. Re-check Open-Meteo terms, rate limits, and attribution before
   deployment.
9. Keep V1 warning requests explicitly unsupported.

## 4. Target repository structure

```text
frontend/
  app/
  components/
  lib/
  types/
  tests/
backend/
  app/
    api/
    core/
    schemas/
    services/
    providers/open_meteo/
    llm/
    main.py
  tests/
    unit/
    integration/
    fixtures/
docs/
README.md
WEATHER_CHATBOT_PRD_SRS.md
WEATHER_CHATBOT_IMPLEMENTATION_PLAN.md
```

This is a target, not a description of currently existing source code.

## 5. Shared contract

Use `POST /api/v1/chat` with message, optional coordinates/place, and
optional explicit conversation context. Return request ID, grounded
answer, resolved location including timezone, intent, period, Open-Meteo
source/retrieval timestamp, limitations, and controlled error.
Coordinate bounds, error codes, and examples are defined in
`docs/API_CONTRACT.md`.

## 6. Phase 0 — Project foundation and contract

**Objective:** Create runnable project foundations and freeze shared
interfaces.  
**Dependencies:** None.  
**Status:** Partially complete. The Next.js/FastAPI skeletons and chat API
contract exist; CI, environment examples, and full setup conventions
remain.

**Tasks**

- [x] Create Next.js TypeScript and FastAPI Python project skeletons.
- [x] Agree and version chat request, response, and error schemas in
  `docs/API_CONTRACT.md`.
- [ ] Add `.env.example` with no real secrets.
- [ ] Configure formatter, lint, type-check, tests, and CI commands.
- [ ] Add setup instructions and mocked chat fixtures.
- [ ] Define privacy, CORS, logging, and request-ID conventions.

**Tests:** Frontend lint/build, backend health/schema/API tests pass.
CI and frontend component tests are not configured yet.

**Deliverables:** Runnable skeletons, API contract, environment example,
README setup, CI baseline.

**Exit:** Frontend and backend can work locally against the contract.
CI and environment setup conventions remain incomplete.

## 7. Phase 1 — Open-Meteo research and data feasibility

**Objective:** Verify forecast/geocoding capabilities, parameters,
payloads, terms, and limits before adapter code.  
**Dependencies:** None.  
**Status:** Research and initial adapter are complete; deployment terms,
quota behavior, and live integration remain to be revalidated.

**Completed**

- [x] Review official forecast and geocoding documentation.
- [x] Verify live Bengaluru geocoding and forecast calls.
- [x] Record current/hourly/daily response groups, units, timezone, and
  example values.
- [x] Review official terms, pricing, and licensing pages.
- [x] Document unsupported official warnings and provider limits.
- [x] Save sanitized fixtures in `backend/tests/fixtures/`.
- [x] Add an HTTPX adapter with normalized current/hourly/daily data,
  geocoding, timeout/error handling, and input validation.
- [x] Add `/api/v1/locations/search` and `/api/v1/weather` service routes.
- [x] Add deterministic mocked-provider tests.
- [x] Record evidence in `docs/OPEN_METEO_CAPABILITY_MATRIX.md` and
  `docs/OPEN_METEO_INTEGRATION_NOTES.md`.

**Remaining provider gate**

- [ ] Re-check terms and permitted use for the actual deployment.
- [ ] Verify quota behavior and timeout assumptions from deployment
  environment.
- [ ] Complete attribution wording and any underlying data-source
  notice required for production.

**Tests:** Fixture JSON parsing and mocked adapter/API tests; manual live
smoke test is optional and must not be a unit-test dependency.

**Deliverables:** Capability matrix, integration notes, sanitized
geocoding and forecast fixtures.

**Exit:** Provider contract, supported V1 variables, forecast horizon,
and warning limitations are understood. Adapter tests pass; deployment
terms/quotas still need review before release.

## 8. Phase 2 — Backend foundation and domain models

**Objective:** Build provider-independent FastAPI core.  
**Dependencies:** Phase 0.  
**Status:** Partially complete. FastAPI lifecycle, health, chat schemas,
request IDs, controlled chat errors, and HTTPX timeout configuration are
implemented. Redacted structured logging and a separately defined
provider protocol remain.

**Tasks**

- [x] Add FastAPI application and `/api/v1/health`.
- [x] Add Pydantic chat request/response/error schemas.
- [ ] Add configuration validation, request IDs, redacted logs, and
  controlled errors.
- [ ] Define location, current observation, hourly/daily forecast,
  source, and limitation models.
- [x] Add HTTPX lifecycle/configuration with explicit timeouts.
- [ ] Define a minimal weather-provider protocol for testing without
  unnecessary generalization.

**Tests:** Schema/coordinate/input tests, health test, error serialization,
config failures, fake-provider service tests.

**Deliverables:** Running backend foundation and domain schemas.

**Exit:** A valid request can produce a predictable normalized response
from a fake provider.

## 9. Phase 3 — Open-Meteo adapter and location resolution

**Objective:** Implement weather/geocoding calls, validate responses,
and normalize data.  
**Dependencies:** Phases 1 and 2.  
**Status:** Partially complete; the adapter and chat location path work,
but the adapter currently requests all forecast groups and does not
implement bounded retries.

**Tasks**

- [x] Implement HTTPX geocoding client for place-name lookup.
- [x] Handle no results and multiple candidates without arbitrary
  selection.
- [ ] Implement forecast client for only requested `current`, `hourly`,
  and/or `daily` fields.
- [x] Resolve timezone from geocoding or forecast `timezone=auto`.
- [x] Validate provider status/error object, payload shape, units,
  timestamp arrays, and optional fields.
- [x] Normalize values and preserve units, timestamps, timezone,
  coordinates, source, and retrieval time.
- [ ] Implement explicit connect/read timeout and bounded transient
  retry behavior; do not retry 4xx/429 in a loop.
- [ ] Add rate-limit and malformed-payload error mapping.

**Tests:** Fixture mapping, missing fields, malformed JSON, mismatched
arrays, geocode empty/ambiguous, coordinates, timeout, 429, server error,
and unit/timestamp preservation.

**Deliverables:** Open-Meteo adapter, location resolver, normalized
weather service, tests.

**Exit:** Backend can retrieve and normalize supported forecast data
without an LLM.

## 10. Phase 4 — Query interpretation and period resolution

**Objective:** Turn user questions into validated metrics and periods,
using backend time and location timezone.  
**Dependencies:** Phases 0 and 2; can begin before Phase 3 completes.  
**Status:** Partially complete. Deterministic intent classification,
simple explicit-place recognition, and backend timezone-aware periods
are implemented; LLM interpretation remains.

**Tasks**

- [ ] Select/configure the LLM provider and document credentials,
  quotas, and retention.
- [ ] Define strict structured output for intent, metrics, period,
  explicit location, and clarification status.
- [x] Implement supported current/forecast/precipitation/summary
  intents; classify warning requests as unsupported.
- [x] Resolve today/tomorrow/afternoon/tonight/week from backend clock
  and IANA timezone, not LLM-supplied calculated dates.
- [ ] Validate requested periods against available data/horizon.
- [ ] Add timeout, quota, invalid output, and provider error handling.

**Tests:** Structured output, ambiguous queries, relative dates across
timezone/day boundaries, unsupported warning intent, LLM failure.

**Deliverables:** Intent schema, interpreter, deterministic period
resolver, prompts, representative query tests.

**Exit:** Query interpretation is schema-valid and period boundaries
are deterministic.

## 11. Phase 5 — Grounded answer generation

**Objective:** Explain retrieved data without unsupported claims.  
**Dependencies:** Phases 2–4.  
**Status:** Partially complete. A deterministic response uses returned
provider values and discloses missing data; LLM answer generation and
regression validation remain.

**Tasks**

- [ ] Pass only the user question, relevant normalized fields, source,
  and requested period to the response LLM.
- [x] Require deterministic responses to disclose missing data and
  unsupported warning requests.
- [x] Validate response shape and metadata with the typed chat schema.
- [x] Add deterministic answer generation from normalized data as the
  current response path.
- [x] Preserve attribution, retrieval time, forecast-valid period, and
  limitations.

**Tests:** Missing temperature/probability, no warnings inferred,
daily-vs-hourly claim checks, provenance and timestamps, LLM outage,
fixture-based grounding regressions.

**Deliverables:** Grounded response generator, prompts, fallback, tests.

**Exit:** No tested answer invents unsupported values or warnings.

## 12. Phase 6 — Frontend chat and location experience

**Objective:** Implement Next.js UI against the shared contract.  
**Dependencies:** Phase 0; parallel with Phases 2–5 using mocks.  
**Status:** UI implemented and production build passes; UI tests remain.

**Tasks**

- [x] Create responsive chat page, message input, conversation display.
- [x] Add loading, empty, error, and clarification states.
- [x] Request browser geolocation only on user action and handle success,
  denial, timeout, and unavailable API.
- [x] Add manual Open-Meteo geocoding/search and explicit selection for
  ambiguous results.
- [x] Honor explicit query/place over browser location.
- [x] Display resolved location/timezone, answer, Open-Meteo attribution,
  periods, timestamps, and limitations.
- [ ] Add keyboard and accessibility support.

**Tests:** Next.js lint and production build pass; automated UI tests,
geolocation mocking, and keyboard/accessibility audit remain.

**Deliverables:** Next.js chat UI, API client/types, location flow, tests.

**Exit:** Frontend works with the real local backend via configuration;
component/interaction test coverage remains.

## 13. Phase 7 — End-to-end integration

**Objective:** Connect UI, backend, provider, time resolution, and LLM.
**Dependencies:** Phases 2–6.  
**Status:** Partially complete. Manual browser verification completed for
place search and a live current-weather chat; automated end-to-end and
failure-path checks remain.

**Tasks**

- [x] Verify local API, development CORS, configuration, and request IDs.
- [ ] Validate location-to-answer path for browser coordinates and
  explicit/manual place.
- [ ] Check source, timezone, and timestamps through to the UI.
- [ ] Verify all errors and unavailable fields use the agreed contract.
- [ ] Review logs for secrets or unnecessary precise location.

**Tests:** Current weather, today, tomorrow, afternoon precipitation,
weekly summary, explicit location precedence, no/ambiguous location,
unsupported warning, provider/LLM timeout, unavailable requested metric.

**Deliverables:** Integrated application and end-to-end test report.

**Exit:** Critical supported flows pass; unsupported information is
communicated honestly.

## 14. Phase 8 — Hardening and release

**Objective:** Prepare stable, compliant, demonstrable V1.  
**Dependencies:** Phase 7.

**Tasks**

- [ ] Reconfirm Open-Meteo free/commercial terms, quotas, and attribution.
- [ ] Configure HTTPS, CORS, rate limits, request size, and secrets.
- [ ] Review privacy/logging/retention.
- [ ] Verify timeouts/retries and provider outage behavior.
- [ ] Add basic operational monitoring and deployment/rollback notes.
- [ ] Run regression, production build, and desktop/mobile acceptance.
- [ ] Document known limitations and supported forecast horizon.

**Tests:** Full test suite, build, environment review, outage simulation,
basic concurrency smoke test, grounding regression.

**Deliverables:** Release checklist, QA report, setup/API/limitations
documentation.

**Exit:** V1 requirements are met or explicitly deferred with no critical
unresolved defects.

## 15. Remaining work — two parallel groups

The API contract is frozen, so these groups can start independently.
Changes to shared request/response fields must be agreed and documented
before either group changes them.

### Group A — Backend intelligence and reliability

**Goal:** Complete the backend behavior without depending on frontend
implementation details.  
**Phases:** Remaining Phase 2–5 work.  
**Prerequisites:** Frozen `docs/API_CONTRACT.md` and existing Open-Meteo
adapter.

Tasks:

- [ ] Select/configure an LLM provider; keep credentials server-side.
- [ ] Add schema-validated structured intent parsing; backend code
  remains authoritative for dates, timezone, location validation, and
  provider calls.
- [ ] Add grounded LLM answer phrasing using only normalized provider
  data, with deterministic fallback.
- [ ] Expand tests for missing fields, unsupported warnings, ambiguous
  intent, timezone boundaries, LLM failures, and grounding.
- [ ] Request only the forecast groups/variables needed for an intent.
- [ ] Add bounded retry handling for appropriate transient failures and
  structured, redacted logs.

Deliverable/exit: mocked backend tests prove valid intents, honest
limitations, grounded responses, and controlled dependency failures.
No frontend changes are required.

### Group B — Frontend quality and release foundations

**Goal:** Make the existing UI testable, accessible, and deploy-ready
without waiting for the LLM.  
**Phases:** Remaining Phase 0, 6, and selected Phase 7–8 work.  
**Prerequisites:** Frozen API contract; use mocked API responses until
the full backend behavior is ready.

Tasks:

- [ ] Add frontend interaction tests for search/selection, chat,
  loading/error states, and location precedence.
- [ ] Test geolocation success, denial, timeout, and unavailable API.
- [ ] Audit keyboard navigation, labels, focus, and mobile layout.
- [ ] Add CI commands for backend tests and frontend lint/build/tests.
- [ ] Document environment variables and configure deployment CORS,
  HTTPS, request limits, and secret handling.
- [ ] Review Open-Meteo terms, quotas, attribution, privacy, and
  deployment/rollback needs.

Deliverable/exit: UI tests pass with API mocks, accessibility issues are
addressed, and the deployment checklist is documented. This work can
proceed without the LLM.

### Shared integration gate

After Groups A and B are complete, run cross-stack tests against the
frozen contract, verify provider/LLM failures and request IDs, then
perform production-build and deployment acceptance checks. Update the
contract only through an explicit, coordinated version change.

## 16. Dependency map

```text
Frozen API + Open-Meteo adapter
       |                         |
       v                         v
Group A: Backend             Group B: Frontend / QA
LLM + reliability            UI tests + accessibility + CI
       |                         |
       +------------+------------+
                    v
       Shared integration and release gate
```

## 17. Definition of done

- Relevant tests pass; lint/type-check pass.
- Public schemas and behavior are documented.
- Error cases are explicit and no secrets are committed.
- Provider facts are backed by response data and attribution.
- No daily/hourly overstatement, fabricated metrics, or invented alerts.
- Reviewer can demonstrate the deliverable.

## 18. Test strategy

- **Unit:** dates/timezones, coordinates, schema validation, normalization,
  error mapping, grounding.
- **Integration:** API-to-service and service-to-mocked-provider/LLM.
- **Contract:** fixture and frontend/backend contract consistency.
- **End-to-end:** deterministic provider/LLM mocks.
- **Live smoke:** separate optional Open-Meteo call; never required for
  routine CI.

## 19. Project board

Columns: Backlog, Ready, In Progress, Review, Testing, Done, Blocked.
Labels: `frontend`, `backend`, `provider`, `llm`, `qa`, `documentation`,
`blocked-by-contract`. Every ticket specifies phase, owner, dependencies,
acceptance criteria, tests, and deliverable.

## 20. Release checklist

- [ ] Provider and usage terms verified for deployment.
- [ ] Current/hourly/daily and geocoding paths tested.
- [ ] Manual location and geolocation fallback work.
- [ ] Relative periods use backend time and selected timezone.
- [ ] Open-Meteo attribution and forecast timestamps are displayed.
- [ ] Warnings remain unsupported unless a separately approved source
      is added.
- [ ] Missing values and failures are explicit.
- [ ] LLM output is grounded and validated.
- [ ] Automated tests, lint/type checks, and production build pass.
- [ ] README and known limitations reflect actual implementation.

---

**End of implementation plan**
