# Weather Intelligence Chatbot

Weatherwise is a conversational weather assistant using Open-Meteo
forecasts and geocoding. The backend produces deterministic,
data-grounded answers and optionally uses Gemini for structured query
interpretation and grounded answer phrasing, never as a weather source.

## Project status

The repository includes a Next.js chat UI and FastAPI Open-Meteo
geocoding, forecast, and chat endpoints, with focused backend tests,
specifications, and sanitized response fixtures. Gemini integration is
implemented with deterministic fallback; frontend automated tests and
deployment hardening remain. See
[Provider Migration Audit](docs/MIGRATION_AUDIT.md) and
[Implementation Plan](WEATHER_CHATBOT_IMPLEMENTATION_PLAN.md).

## Backend quick start

```powershell
python -m pip install -r requirements.txt
python -m uvicorn backend.app.main:app --reload --no-access-log
```

The backend exposes `/api/v1/health`, `/api/v1/locations/search`,
`/api/v1/weather`, and `/api/v1/chat`. Run its deterministic tests with:

```powershell
python -m pytest backend/tests -q
```

## Frontend quick start

In a second terminal:

```powershell
Set-Location frontend
npm run dev
```

The frontend expects the backend at `http://localhost:8000/api/v1` by
default. Set `NEXT_PUBLIC_WEATHER_API_URL` in `frontend/.env.local` to
override it. Set `WEATHER_CORS_ORIGINS` for the deployed frontend origin.

## Provider policy

The target provider is Open-Meteo. The free API is for non-commercial
use, has published request limits, and requires attribution under its
terms. Confirm current terms and data-source licensing before public
deployment. Severe-weather warnings are not in the currently verified
V1 provider scope.

## Documentation

- [Product requirements and software requirements](WEATHER_CHATBOT_PRD_SRS.md)
- [Implementation plan](WEATHER_CHATBOT_IMPLEMENTATION_PLAN.md)
- [Technical architecture](docs/TECHNICAL_ARCHITECTURE.md)
- [Chat API contract](docs/API_CONTRACT.md)
- [Open-Meteo capability matrix](docs/OPEN_METEO_CAPABILITY_MATRIX.md)
- [Open-Meteo integration notes](docs/OPEN_METEO_INTEGRATION_NOTES.md)
- [Provider migration audit](docs/MIGRATION_AUDIT.md)

## LLM configuration

WeatherGPT uses Google Gemini only for schema-validated query interpretation and answer phrasing. Gemini is optional; if it is missing or fails, the backend deterministically falls back to provider-grounded summaries.

Set these server-side environment variables:

```text
GOOGLE_API_KEY=your-server-side-key
GEMINI_MODEL=gemini-2.0-flash
WEATHER_CORS_ORIGINS=http://localhost:3000
```

Do not expose the key to the frontend or commit `.env`. Copy `.env.example` for variable names only. Backend dates, timezones, locations, and weather API calls remain authoritative; Gemini never calls Open-Meteo. Structured output is Pydantic-validated, answer numbers and warning language are checked against normalized provider data, and failures use deterministic responses.

Open-Meteo requests use bounded retries for timeout, transport, 408, 425, 500, 502, 503, and 504 failures. 4xx responses and 429 rate limits are not retried in a loop.

