from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
import json

import httpx
from pydantic import BaseModel, ConfigDict, Field, ValidationError


FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"

CURRENT_VARIABLES = (
    "temperature_2m",
    "relative_humidity_2m",
    "apparent_temperature",
    "precipitation",
    "rain",
    "showers",
    "snowfall",
    "weather_code",
    "cloud_cover",
    "wind_speed_10m",
    "wind_direction_10m",
    "wind_gusts_10m",
)
HOURLY_VARIABLES = (
    "temperature_2m",
    "relative_humidity_2m",
    "apparent_temperature",
    "precipitation_probability",
    "precipitation",
    "rain",
    "showers",
    "snowfall",
    "weather_code",
    "wind_speed_10m",
    "wind_direction_10m",
    "wind_gusts_10m",
)
DAILY_VARIABLES = (
    "weather_code",
    "temperature_2m_max",
    "temperature_2m_min",
    "apparent_temperature_max",
    "apparent_temperature_min",
    "sunrise",
    "sunset",
    "uv_index_max",
    "precipitation_sum",
    "precipitation_probability_max",
    "wind_speed_10m_max",
    "wind_direction_10m_dominant",
)


class ProviderError(Exception):
    """Base error for Open-Meteo request and response failures."""


class ProviderTimeout(ProviderError):
    pass


class ProviderRateLimited(ProviderError):
    pass


class ProviderUnavailable(ProviderError):
    pass


class ProviderInvalidResponse(ProviderError):
    pass


class GeocodingResult(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: int
    name: str
    latitude: float
    longitude: float
    timezone: str | None = None
    country_code: str | None = None
    country: str | None = None
    admin1: str | None = None
    admin2: str | None = None


class WeatherRecord(BaseModel):
    time: str
    values: dict[str, int | float | str | None]
    units: dict[str, str]


class ForecastResult(BaseModel):
    latitude: float
    longitude: float
    elevation: float | None = None
    timezone: str
    timezone_abbreviation: str | None = None
    current: WeatherRecord | None = None
    hourly: list[WeatherRecord] = Field(default_factory=list)
    daily: list[WeatherRecord] = Field(default_factory=list)
    retrieved_at: datetime


class OpenMeteoProvider:
    def __init__(self, client: httpx.AsyncClient) -> None:
        self._client = client

    async def search_places(
        self,
        name: str,
        *,
        count: int = 10,
        language: str = "en",
        country_code: str | None = None,
    ) -> list[GeocodingResult]:
        clean_name = name.strip()
        if len(clean_name) < 2:
            raise ValueError("Place search must contain at least two characters.")
        if not 1 <= count <= 100:
            raise ValueError("Geocoding result count must be between 1 and 100.")

        params: dict[str, str | int] = {
            "name": clean_name,
            "count": count,
            "language": language,
            "format": "json",
        }
        if country_code:
            params["countryCode"] = country_code.upper()

        payload = await self._get_json(GEOCODING_URL, params)
        try:
            raw_results = payload.get("results") or []
            if not isinstance(raw_results, list):
                raise ValueError("results must be a list.")
            return [GeocodingResult.model_validate(item) for item in raw_results]
        except (ValidationError, ValueError, TypeError) as exc:
            raise ProviderInvalidResponse("Geocoding response had an invalid shape.") from exc

    async def get_forecast(
        self,
        latitude: float,
        longitude: float,
        *,
        timezone_name: str = "auto",
        forecast_days: int = 7,
        current_variables: tuple[str, ...] | None = None,
        hourly_variables: tuple[str, ...] | None = None,
        daily_variables: tuple[str, ...] | None = None,
    ) -> ForecastResult:
        if not -90 <= latitude <= 90:
            raise ValueError("Latitude must be between -90 and 90.")
        if not -180 <= longitude <= 180:
            raise ValueError("Longitude must be between -180 and 180.")
        if not 1 <= forecast_days <= 16:
            raise ValueError("Forecast days must be between 1 and 16.")

        params: dict[str, str | int | float] = {
            "latitude": latitude,
            "longitude": longitude,
            "timezone": timezone_name,
            "forecast_days": forecast_days,
        }
        if current_variables is not None:
            params["current"] = ",".join(current_variables)
        if hourly_variables is not None:
            params["hourly"] = ",".join(hourly_variables)
        if daily_variables is not None:
            params["daily"] = ",".join(daily_variables)
        if current_variables is None and hourly_variables is None and daily_variables is None:
            params.update({
                "current": ",".join(CURRENT_VARIABLES),
                "hourly": ",".join(HOURLY_VARIABLES),
                "daily": ",".join(DAILY_VARIABLES),
            })

        payload = await self._get_json(FORECAST_URL, params)
        try:
            normalized = _normalize_forecast(payload)
            normalized["retrieved_at"] = datetime.now(timezone.utc)
            return ForecastResult.model_validate(normalized)
        except (ValidationError, ValueError, TypeError, KeyError) as exc:
            raise ProviderInvalidResponse("Forecast response had an invalid shape.") from exc

    async def _get_json(
        self, url: str, params: dict[str, str | int | float]
    ) -> dict[str, Any]:
        retries = 2
        for attempt in range(retries + 1):
            try:
                response = await self._client.get(url, params=params)
            except httpx.TimeoutException as exc:
                if attempt >= retries:
                    raise ProviderTimeout("Open-Meteo request timed out.") from exc
            except httpx.RequestError as exc:
                if attempt >= retries:
                    raise ProviderUnavailable("Open-Meteo could not be reached.") from exc
            else:
                if response.status_code == 429:
                    raise ProviderRateLimited("Open-Meteo rate limit was reached.")
                if response.status_code in {408, 425, 500, 502, 503, 504} and attempt < retries:
                    continue
                if not response.is_success:
                    raise ProviderUnavailable(
                        f"Open-Meteo returned HTTP {response.status_code}."
                    )
                try:
                    payload = json.loads(response.content.decode("utf-8"))
                except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                    raise ProviderInvalidResponse("Open-Meteo returned invalid JSON.") from exc
                if not isinstance(payload, dict) or payload.get("error") is True:
                    raise ProviderInvalidResponse("Open-Meteo returned an error payload.")
                return payload

        raise ProviderUnavailable("Open-Meteo remained unavailable after bounded retries.")

def _normalize_forecast(payload: dict[str, Any]) -> dict[str, Any]:
    result: dict[str, Any] = {
        "latitude": payload["latitude"],
        "longitude": payload["longitude"],
        "elevation": payload.get("elevation"),
        "timezone": payload["timezone"],
        "timezone_abbreviation": payload.get("timezone_abbreviation"),
        "current": None,
        "hourly": [],
        "daily": [],
    }

    current = payload.get("current")
    if current is not None:
        if not isinstance(current, dict) or not isinstance(current.get("time"), str):
            raise ValueError("current data must contain a timestamp.")
        units = _normalize_units(payload.get("current_units") or {})
        values = {key: value for key, value in current.items() if key not in {"time", "interval"}}
        result["current"] = {"time": current["time"], "values": values, "units": units}

    for group in ("hourly", "daily"):
        data = payload.get(group)
        if data is None:
            continue
        if not isinstance(data, dict) or not isinstance(data.get("time"), list):
            raise ValueError(f"{group} data must contain a time array.")
        times = data["time"]
        if any(not isinstance(value, str) for value in times):
            raise ValueError(f"{group} timestamps must be strings.")
        series = {key: values for key, values in data.items() if key != "time"}
        if any(not isinstance(values, list) or len(values) != len(times) for values in series.values()):
            raise ValueError(f"{group} value arrays must align with timestamps.")
        units = _normalize_units(payload.get(f"{group}_units") or {})
        result[group] = [
            {
                "time": timestamp,
                "values": {key: values[index] for key, values in series.items()},
                "units": units,
            }
            for index, timestamp in enumerate(times)
        ]
    return result

def _normalize_units(units: dict[str, Any]) -> dict[str, str]:
    normalized: dict[str, str] = {}
    for key, value in units.items():
        if not isinstance(value, str):
            normalized[key] = str(value)
            continue
        normalized[key] = (
            value.replace("Â°C", "°C")
            .replace("Â°", "°")
            .replace("�C", "°C")
            .replace("�", "°")
        )
    return normalized
