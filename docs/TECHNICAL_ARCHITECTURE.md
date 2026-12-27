# Technical Architecture

**Target stack:** Next.js + TypeScript, FastAPI + Pydantic + HTTPX,
configured LLM adapter, Open-Meteo APIs.
**Current state:** A Next.js frontend and initial FastAPI/Open-Meteo chat
vertical slice are implemented. LLM integration and deployment hardening
remain pending.

## Request flow

1. The user submits a natural-language weather question.
2. The browser requests geolocation only with user permission; the user
   can instead search/select a place manually.
3. The frontend sends the question and either coordinates or a selected
   place name to `POST /api/v1/chat`.
4. The backend validates input and currently uses deterministic intent
   classification for the initial chat slice. Planned LLM interpretation
   may extract structured intent but will not choose dates authoritatively
   or call weather APIs.
5. Backend resolves a place name through Open-Meteo geocoding if needed,
   handles ambiguous results, and obtains an IANA timezone.
6. Backend resolves dates using its clock and the resolved location's
   timezone.
7. An Open-Meteo adapter requests forecast variables using HTTPX,
   validates the response, and normalizes values, units,
   timestamps, and source metadata.
8. The current implementation creates a deterministic answer from
   returned normalized fields. A future LLM response step may receive
   only those normalized fields; output must be checked for missing data
   and source/period accuracy.
9. The frontend displays the answer, location, Open-Meteo attribution,
   valid period, retrieval timestamp, and limitations.

## Boundaries

- Provider-specific HTTP and JSON formats stay in the Open-Meteo adapter.
- Domain models and the chat API do not expose provider-shaped arrays.
- LLM code receives no provider credentials and cannot make HTTP provider
  calls.
- Forecasts are model-based data aggregated by Open-Meteo, not official
  government warnings or direct station observations.
- Weather alerts are unavailable until an approved warning source is
  separately selected and verified.

## Proposed modules

```text
backend/app/
  api/routes/chat.py
  core/config.py
  schemas/chat.py
  schemas/weather.py
  providers/open_meteo/client.py
  providers/open_meteo/models.py
  services/location.py
  services/weather.py
  services/query_interpreter.py
  services/answer_generator.py
  main.py
frontend/
  app/
  components/
  lib/
  types/
```

The listed target layout describes module responsibilities. Existing
code currently lives in `backend/app/main.py`,
`backend/app/providers/open_meteo.py`, `backend/app/schemas/chat.py`,
`backend/app/services/chat.py`, and `frontend/src/app/`.

