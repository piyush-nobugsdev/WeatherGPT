# Open-Meteo Integration Notes

**Status:** Provider research is complete; runtime integration is not yet implemented.

## Forecast API

- Base URL: `https://api.open-meteo.com/v1/forecast`
- Method: `GET`
- Inputs: validated WGS84 latitude/longitude, selected current/hourly/daily
  variables, forecast horizon, and an IANA timezone.
- Response groups: `current`, `hourly`, and `daily`, with a corresponding
  `*_units` object for each requested group.
- Timezone: pass the resolved location's IANA timezone. Geocoding results
  provide a timezone; for browser coordinates without a place lookup, use
  the API's `timezone=auto` option and validate the returned timezone.
- Forecast horizon: default 7 days, documented maximum 16 days.
- Units: request or normalize units explicitly; preserve provider units
  and timestamps in normalized data.
- Data source identity: describe results as Open-Meteo forecasts/model
  data, not official government warnings or station observations.

The hourly arrays are indexed in parallel by `hourly.time`; the daily
arrays are indexed by `daily.time`. Validate requested keys, units,
timestamp format, array lengths, and missing values before normalization.
Not every variable is guaranteed to be present in every result.

## Geocoding API

- Base URL: `https://geocoding-api.open-meteo.com/v1/search`
- Method: `GET`
- Required query: `name`
- Useful options: `count`, `language`, and `countryCode`.
- Result fields include place name, latitude, longitude, country,
  administrative areas, and timezone when available.
- Empty results are an unresolved location. Multiple plausible results
  require a user choice; never silently select an arbitrary match.

## Authentication and provider selection

No key was required for the tested non-commercial public endpoints.
That does not grant commercial-use rights. Commercial products must
select an appropriate paid service plan and follow its credential
requirements. Keep any paid API key server-side.

The backend owns provider URLs, HTTPX clients, timeouts, status mapping,
response validation, and normalization. The LLM does not call either
provider endpoint.

## Failure behavior

- Invalid coordinates or query parameters: reject before sending a request.
- Empty geocoding result: return a controlled unresolved-location result.
- Ambiguous geocoding results: request clarification.
- HTTP 429: return a rate-limit error; do not loop/retry aggressively.
- Other non-success statuses, network errors, and timeouts: return
  controlled provider-unavailable errors.
- Malformed JSON or unexpected response shape: log a redacted diagnostic
  and fail explicitly; do not fabricate or silently substitute values.
- Missing optional metrics: preserve as unavailable and state the
  limitation when relevant.

## Forecast warnings

The verified endpoints provide weather conditions and forecast variables;
they do not establish an official alert/warning service. Keep warning
requests explicitly unsupported until a separately verified source and
location coverage are approved.

