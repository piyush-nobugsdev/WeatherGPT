# Weather Intelligence Chatbot — Product Requirements and SRS

**Version:** 1.1  
**Status:** Requirements for implementation  
**Product scope:** V1 structured-data weather chatbot  
**Primary provider:** Open-Meteo Forecast API and Geocoding API  
**Architecture:** Next.js + FastAPI + Pydantic + HTTPX + configurable LLM  

---

## 1. Purpose and current state

This specification defines a conversational assistant for current
conditions and forecasts, grounded only in weather-provider responses.
V1 uses Open-Meteo for weather forecasts and place-name geocoding.

The repository currently contains documentation and sanitized live
provider fixtures only. There is no executable frontend/backend,
configured LLM, package manifest, or automated test suite yet. This
document describes the required target behavior, not already
implemented features.

## 2. Product overview

Users ask natural-language questions about weather at a location and
time. The application resolves coordinates and timezone, interprets
the requested weather variables and period, retrieves forecast data,
normalizes it, then presents a concise answer with Open-Meteo attribution
and timestamps.

Open-Meteo data are model-based forecasts/conditions combined from
weather models. They must not be described as direct station
observations, government-issued forecasts, or official warnings.

**V1 is not a RAG application.** It does not require embeddings, a vector
database, document retrieval, or an agent framework.

## 3. Goals and success criteria

1. Let users ask supported weather questions in ordinary language.
2. Support current conditions, hourly forecasts, daily forecasts, and
   multi-day summaries within provider coverage.
3. Use browser geolocation only with permission; offer manual location
   search and selection.
4. Resolve relative periods using backend time and the selected
   location's timezone.
5. Ground every weather claim in retrieved provider data.
6. Clearly show Open-Meteo attribution, location, relevant period, and
   available timestamps.
7. Handle ambiguous places, missing fields, provider errors, and
   unsupported requests honestly.

## 4. Users and primary use cases

- “What's the weather now?” — show returned current variables.
- “What's the weather today/tomorrow?” — use local-day forecast values.
- “Will it rain this afternoon?” — use hourly precipitation and
  probability only when returned for the requested interval.
- “What's the weather this week?” — summarize available daily values.
- “What's the weather in Mysuru tomorrow?” — geocode the explicit place;
  do not replace it with browser location.
- “Should I carry an umbrella?” — offer a cautious answer only when
  retrieved precipitation data support it.
- “Is there a weather warning?” — explain that official warnings are not
  supported in V1; never infer a warning or an all-clear from forecast
  values.

## 5. Scope

### 5.1 In scope

- Conversational chat UI and versioned backend chat endpoint.
- Browser geolocation with explicit permission and manual place search.
- Open-Meteo geocoding for place names and coordinates/timezone.
- Current, hourly, daily, and multi-day forecast requests.
- Backend location/timezone-aware period resolution.
- Structured LLM query interpretation and grounded answer generation.
- Provider response validation and normalization into internal schemas.
- Visible source attribution, location, and available time metadata.
- Loading, empty, ambiguous-location, missing-data, timeout, rate-limit,
  provider-error, and unsupported-request states.
- Unit/integration tests with mocked provider and LLM responses.
- A separate optional live API smoke-test procedure.

### 5.2 Out of scope for V1

- Official severe-weather warnings or emergency alerts.
- Claims of official government or station-observation data.
- Street-level accuracy guarantees.
- Historical climate analytics, unless added in a later scope change.
- Travel, health, agricultural, or emergency decision-making advice.
- Push notifications, accounts, saved locations, and synchronized chat
  history.
- RAG, vector databases, embeddings, document chunking, and agent
  frameworks.

## 6. Provider capabilities and constraints

- Forecast endpoint: `https://api.open-meteo.com/v1/forecast`.
- Geocoding endpoint: `https://geocoding-api.open-meteo.com/v1/search`.
- Verified response groups include current, hourly, daily, units, local
  timestamps, timezone, and geocoding coordinates/administrative names.
- Forecast API documentation gives a 7-day default and up to 16 days.
- Requested fields may be absent; consumers must validate and tolerate
  missing optional metrics rather than assuming every response has them.
- Forecast results are model-based and assembled from weather models;
  there is no verified official warning endpoint in V1.
- Open-Meteo free API use is non-commercial, has published request
  limits, and requires attribution under its terms. Commercial deployment
  must use an appropriate commercial plan.
- Availability and accuracy are not guaranteed. Verify terms and
  attribution at deployment time.

Detailed evidence and limits: [Open-Meteo capability matrix](docs/OPEN_METEO_CAPABILITY_MATRIX.md).

## 7. Location and time requirements

Location precedence:

1. Explicit place in the user's message.
2. Place selected by the user in the UI.
3. Browser coordinates provided with permission.
4. Ask for a place when no location is available.

Requirements:

- Never silently replace an explicit or selected place with browser
  coordinates.
- Validate latitude `[-90, 90]` and longitude `[-180, 180]`.
- Use geocoding for manual place names. If several plausible results
  exist, ask the user to select one.
- Use the IANA timezone from geocoding. For raw browser coordinates,
  request `timezone=auto` and use the timezone returned by forecast API.
- Backend clock and location timezone are authoritative for today,
  tomorrow, afternoon, tonight, and week boundaries.
- Do not let the LLM calculate relative dates independently.
- Do not persist precise coordinates by default.

## 8. Functional requirements

### FR-01 — Submit a query

Accept non-empty natural-language messages. Reject blank input, assign a
request ID, and show an immediate frontend pending state.

### FR-02 — Resolve location

Resolve from explicit place, selected place, or permitted browser
coordinates. Provide a focused clarification when ambiguous and a manual
fallback when geolocation is denied/unavailable.

### FR-03 — Interpret query

Return schema-validated intent, requested metrics, period, and any
explicit location. Supported initial intents are `current_weather`,
`weather_forecast`, `precipitation_forecast`, and
`general_weather_summary`. `weather_warning` is recognized as
unsupported and must not trigger invented alert behavior.

### FR-04 — Resolve the time period

Use backend time and resolved location timezone for relative periods.
Validate requested dates against the actual API horizon and the data
returned.

### FR-05 — Retrieve and normalize forecast data

The server calls Open-Meteo through an isolated HTTPX adapter. Validate
HTTP status, JSON shape, requested groups, units, timestamps, and aligned
hourly/daily arrays. Normalize only values actually supplied. Use
explicit timeouts and bounded retries only for appropriate transient
failures.

### FR-06 — Generate a grounded answer

The LLM receives the question, normalized retrieved data, and relevant
period only. It must not invent values, extrapolate missing variables,
or make official-warning claims. Missing data are identified as
unavailable. On LLM failure, return a controlled response or a
deterministic summary from known normalized fields.

### FR-07 — Attribute source and freshness

Show Open-Meteo attribution and source link. Preserve provider timezone,
forecast timestamps, and backend retrieval time. Label forecast-valid
time separately from retrieval time.

### FR-08 — Errors and limitations

Handle invalid requests, invalid/ambiguous/unresolved places, absent
metrics, unsupported warnings, provider timeouts/non-success responses,
rate limits, malformed provider payloads, and LLM failures with
controlled, user-understandable responses.

## 9. Non-functional requirements

- **Correctness:** Weather facts originate from provider responses.
- **Privacy:** Request geolocation only when needed; avoid persistent
  precise coordinates and redact sensitive logs.
- **Security:** Validate inputs, keep paid-provider/LLM credentials
  server-side, configure CORS, HTTPS, and request-size limits.
- **Reliability:** Explicit connect/read timeouts; bounded retries for
  transient failures; no retry loops for client errors or 429s.
- **Performance:** Establish a measurable p95 target after a working
  baseline; avoid duplicate provider calls per request; cache only with
  explicit freshness semantics.
- **Maintainability:** Separate API, domain logic, provider adapter,
  LLM, and schemas. Keep provider JSON out of frontend types.
- **Accessibility:** Keyboard-capable chat and location controls with
  labeled inputs and clear loading/error states.

## 10. Target architecture

```text
Next.js client
  -> FastAPI POST /api/v1/chat
       -> validation and location precedence
       -> query interpretation (structured LLM output)
       -> Open-Meteo geocoding when a place name is supplied
       -> backend timezone/period resolution
       -> Open-Meteo forecast adapter (HTTPX)
       -> normalized weather domain models
       -> grounded answer generation (LLM)
       -> response/source/limitations
```

LLM components do not call Open-Meteo. The provider adapter remains
independent of LLM selection. The target module layout is in
[Technical Architecture](docs/TECHNICAL_ARCHITECTURE.md).

## 11. API and data contract

The current proposed request/response contract is documented in
[API Contract](docs/API_CONTRACT.md). Use ISO-8601 timestamps with
offsets/UTC and controlled error codes. Optional provider fields should
be omitted or represented consistently as unavailable; never fabricate
them.

Suggested internal types: `ResolvedLocation`, `WeatherObservation`,
`ForecastPeriod`, `ProviderMetadata`, and `ChatResponse`. V1 should not
add a `WeatherWarning` data object unless a warning source is separately
verified and approved.

## 12. LLM constraints

The LLM is limited to:

1. Interpreting a question into validated intent and requested metrics.
2. Explaining normalized retrieved weather data in plain language.

It must not act as a data source, directly call external weather APIs,
invent values, infer alerts, or convert daily values into hourly claims.
Validate both structured query output and final answer shape.

## 13. Testing and acceptance

Automated tests use mocked provider/LLM responses and cover:

- Current/hourly/daily response parsing and units.
- Geocoding results, no results, and ambiguous results.
- Missing/unexpected fields and array-length mismatch.
- Invalid coordinates, timeouts, HTTP errors, 429, and malformed JSON.
- Timezone/date boundaries and relative periods.
- Browser geolocation success, denial, timeout, and manual selection.
- LLM structured output validation and grounded answer behavior.
- Missing weather metrics and unsupported warning questions.

Keep live Open-Meteo checks separate from normal unit tests.

V1 acceptance checklist:

- [ ] Chat works end-to-end for supported current and forecast intents.
- [ ] Location precedence and manual fallback work.
- [ ] Relative periods use backend time and location timezone.
- [ ] Current/hourly/daily responses are normalized without losing units
      or timestamps.
- [ ] Every weather claim is grounded in returned data.
- [ ] Open-Meteo is attributed and not presented as an official warning
      source.
- [ ] Unsupported warnings and unavailable fields are clear.
- [ ] Provider/LLM failure paths are controlled.
- [ ] Automated tests and production build pass.
- [ ] Current terms, attribution, and deployment usage are reviewed.

## 14. Future opportunities

Historical forecasts, additional providers, warning data from an
approved source, multilingual support, saved locations, and alert
subscriptions require future scope and provider verification.

---

**End of V1 PRD/SRS**
