# Weather Chat API Contract

**Version:** 1.0  
**Status:** Frozen and implemented for the V1 frontend/backend integration  
**Base path:** `/api/v1`

All payloads use JSON and UTF-8. Timestamps returned in period fields use
ISO-8601 with the resolved location's UTC offset. `sources[].retrieved_at`
is UTC. Provider values retain their units as returned by Open-Meteo.

## 1. Chat request

### `POST /api/v1/chat`

```json
{
  "message": "Will it rain this afternoon?",
  "location": {
    "latitude": 12.97194,
    "longitude": 77.59369,
    "place_name": "Bengaluru",
    "timezone": "Asia/Kolkata",
    "country": "India",
    "admin1": "Karnataka",
    "admin2": "Bengaluru Urban"
  },
  "conversation_context": []
}
```

#### Fields

| Field | Type | Required | Rules |
|---|---|---|---|
| `message` | string | Yes | Trimmed, 1–1000 characters |
| `location` | object or `null` | No | Omit/null if user has not selected a location |
| `location.latitude` | number | Conditional | Must be paired with longitude; `[-90, 90]` |
| `location.longitude` | number | Conditional | Must be paired with latitude; `[-180, 180]` |
| `location.place_name` | string or `null` | No | Display/search label; if coordinates are absent, backend geocodes it |
| `location.timezone` | string or `null` | No | IANA timezone from a selected geocoding result; backend validates it |
| `location.country`, `admin1`, `admin2` | string or `null` | No | Display metadata from the selected geocoding result |
| `conversation_context` | array | No | Ordered `{ "role": "user" \| "assistant", "content": "..." }` items; defaults to `[]` |

Coordinates must be supplied together. If coordinates are supplied,
they are the location identifier and `place_name` is display metadata.
If only `place_name` is supplied, the backend searches Open-Meteo
Geocoding. No match returns `LOCATION_NOT_FOUND`; multiple plausible
matches return `LOCATION_AMBIGUOUS` with candidates so the UI can ask the
user to select one. A missing location returns `LOCATION_REQUIRED`.

Location precedence is explicit place in the message, selected place,
browser coordinates, then clarification. The deterministic backend
recognizes simple explicit place phrases such as "weather in Bengaluru";
the frontend should still pass the selected location in `location` for
unambiguous behavior. It does not infer arbitrary locations from complex
natural-language messages.

## 2. Successful chat response

HTTP `200 OK`:

```json
{
  "request_id": "a6d41583-5c29-4a33-8319-6d6a76a3627c",
  "answer": "Bengaluru is currently 21.6 °C. The forecast data is from Open-Meteo.",
  "resolved_location": {
    "name": "Bengaluru",
    "country": "India",
    "admin1": "Karnataka",
    "admin2": "Bengaluru Urban",
    "latitude": 12.97194,
    "longitude": 77.59369,
    "timezone": "Asia/Kolkata"
  },
  "intent": "current_weather",
  "period": {
    "start": "2026-12-27T11:00:00+05:30",
    "end": "2026-12-27T11:15:00+05:30",
    "label": "Current conditions"
  },
  "weather": {
    "current": {
      "time": "2026-12-27T11:00",
      "values": {
        "temperature_2m": 21.6,
        "weather_code": 2
      },
      "units": {
        "temperature_2m": "°C",
        "weather_code": "wmo code"
      }
    },
    "hourly": [],
    "daily": []
  },
  "sources": [
    {
      "name": "Open-Meteo",
      "url": "https://open-meteo.com/",
      "retrieved_at": "2026-12-27T05:31:12Z"
    }
  ],
  "limitations": []
}
```

`intent` is one of `current_weather`, `weather_forecast`,
`precipitation_forecast`, or `general_weather_summary`. Weather groups
may be `null`/empty when not requested or unavailable. Values must only
be displayed or described when present. The example values are
illustrative, not live data.

## 3. Error response

Errors use an HTTP error status and this JSON shape:

```json
{
  "request_id": "a6d41583-5c29-4a33-8319-6d6a76a3627c",
  "error": {
    "code": "LOCATION_NOT_FOUND",
    "message": "We could not find that place. Try a nearby city or add a region.",
    "candidates": []
  }
}
```

`candidates` is optional and used for `LOCATION_AMBIGUOUS`. Candidate
objects follow the geocoding location fields above.

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `INVALID_REQUEST` | Invalid request semantics |
| 422 | `INVALID_REQUEST` | Pydantic/input validation failed |
| 422 | `LOCATION_REQUIRED` | No usable location was provided |
| 404 | `LOCATION_NOT_FOUND` | Geocoding returned no result |
| 409 | `LOCATION_AMBIGUOUS` | User must choose among candidate places |
| 422 | `UNSUPPORTED_REQUEST` | V1 does not support the requested feature (including official warnings) |
| 429 | `PROVIDER_RATE_LIMITED` | Open-Meteo rate limit response |
| 502 | `PROVIDER_UNAVAILABLE` | Provider failed or returned an invalid response |
| 504 | `PROVIDER_TIMEOUT` | Provider request timed out |

Do not return stack traces, credentials, or raw upstream response bodies.
Every response, including errors, includes a request ID.

## 4. Location search resource

### `GET /api/v1/locations/search?name=Bengaluru&count=10&country_code=IN`

Returns `{ "results": [Location, ...] }`. `name` is required (2–100
characters); `count` is 1–100, default 10; `country_code` is optional.
Each result includes the provider ID, name, coordinates, timezone, and
available country/administrative labels. The frontend must let a user
select among multiple results.

## 5. Forecast resource

### `GET /api/v1/weather?latitude=...&longitude=...&timezone=auto&forecast_days=7`

Returns normalized current, hourly, and daily records, including units,
timezone, coordinates, and a backend retrieval timestamp. Latitude and
longitude bounds are enforced. `forecast_days` is 1–16. This resource
exists for provider-level use; the chat UI should call `/chat`.

## 6. Health

### `GET /api/v1/health`

Returns `{"status":"ok"}`. This is a liveness check and does not fail
solely because Open-Meteo is unavailable.

## 7. Grounding and source rules

- Open-Meteo is the source for weather values and must be attributed.
- Open-Meteo model data must not be described as direct station
  observations or official government forecasts/warnings.
- Do not infer warnings or an all-clear from ordinary weather fields.
- Backend time and the resolved IANA timezone define relative periods;
  browser and model-calculated dates are not authoritative.
- Missing fields remain unavailable; daily data must not be presented as
  hourly detail.
- V1 chat currently uses deterministic intent/date handling and a
  data-grounded summary; LLM integration is a later phase.
