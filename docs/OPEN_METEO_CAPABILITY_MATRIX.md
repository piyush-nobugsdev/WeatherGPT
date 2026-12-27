# Open-Meteo Capability Matrix

**Research date:** 2026-12-26
**Decision:** Open-Meteo is the V1 default forecast and geocoding provider.
**Verification:** Official documentation reviewed and live geocoding and forecast requests succeeded.

## Verified capabilities

| Capability | API | Verified evidence | V1 status | Important limits |
|---|---|---|---|---|
| Place-name geocoding | `https://geocoding-api.open-meteo.com/v1/search` | Live Bengaluru query returned coordinates, country, state, district, and `Asia/Kolkata` timezone | Supported | Search can return multiple matches; ask the user to choose if ambiguous |
| Current conditions | `https://api.open-meteo.com/v1/forecast` with `current` variables | Live JSON response included values, units, model time, interval, and requested timezone | Supported | “Current” is model-based, with current values based on 15-minute model data; it is not a station observation |
| Hourly forecast | Forecast endpoint with `hourly` variables | Live JSON returned aligned hourly arrays, precipitation probability, timestamps, and units | Supported | Request only the variables needed; validate equal array lengths and optional values |
| Daily forecast | Forecast endpoint with `daily` variables | Live JSON returned daily weather codes, min/max temperature, precipitation probability, sunrise, and sunset | Supported | Daily values do not justify claims about a specific hour |
| Multi-day forecast | Forecast endpoint `forecast_days` | Official docs state a default of 7 days and support up to 16 days | Supported within requested horizon | Honor the API's configured and documented maximum |
| Timezone | Forecast endpoint `timezone`; geocoding result `timezone` | Live responses included `Asia/Kolkata`, timezone abbreviation, and local ISO timestamps | Supported | Use the geocoded timezone or `auto`; backend computes date boundaries |
| WMO weather codes | `weather_code` current/hourly/daily | Returned in live response; official docs list weather-code variables | Supported | Use documented WMO mappings, do not infer alerts from codes |
| Severe-weather warnings | Not part of the verified forecast/geocoding response | No warning API verified in the reviewed endpoints | Deferred/unavailable | Do not claim warnings or all-clear based on ordinary forecast data |

## Live sample requests

Geocoding:

```text
GET https://geocoding-api.open-meteo.com/v1/search?name=Bengaluru&count=3&language=en&format=json
```

Forecast (representative parameters; the application should request only
the variables needed for the interpreted query):

```text
GET https://api.open-meteo.com/v1/forecast?latitude=12.9716&longitude=77.5946&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,precipitation_probability,precipitation,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max&forecast_days=2&timezone=Asia%2FKolkata
```

Sanitized response fixtures live in `backend/tests/fixtures/`. Their
timestamps and values are captured examples, not current forecasts.

## Terms, attribution, and operations

- The free API is for non-commercial use and is subject to published
  limits of 10,000 calls/day, 5,000/hour, and 600/minute. Re-check the
  official terms before deployment; limits and terms can change.
- Open-Meteo states API data are offered under CC BY 4.0. Provide visible
  Open-Meteo attribution and link to its website; review the current
  licence and underlying data-source attribution requirements before
  public release.
- Commercial use requires an appropriate paid plan.
- Availability and accuracy are not guaranteed by the free API. Handle
  timeouts, HTTP errors, malformed JSON, provider error objects, and
  partial data explicitly.
- Cache only with a documented freshness policy; avoid redundant
  geocoding and forecast calls.

Sources:

- https://open-meteo.com/en/docs
- https://open-meteo.com/en/docs/geocoding-api
- https://open-meteo.com/en/terms
- https://open-meteo.com/en/licence
- https://open-meteo.com/en/pricing

