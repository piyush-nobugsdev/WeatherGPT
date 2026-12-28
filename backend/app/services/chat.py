from __future__ import annotations

import logging
import re
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo
from uuid import uuid4

from backend.app.providers.open_meteo import (
    ForecastResult,
    GeocodingResult,
    OpenMeteoProvider,
    ProviderError,
    ProviderInvalidResponse,
    ProviderRateLimited,
    ProviderTimeout,
)
from backend.app.schemas.chat import (
    ChatRequest,
    ChatResponse,
    ChatServiceError,
    Intent,
    LocationInput,
    Period,
    ResolvedLocation,
    Source,
    WeatherData,
)
from backend.app.llm.gemini import GeminiAdapter, LLMError

logger = logging.getLogger("weathergpt.chat")

CONVERSATIONAL_PATTERN = re.compile(
    r"^\s*(hi|hello|hey|good morning|good afternoon|good evening|how are you|who are you|what can you do|help|thanks|thank you|bye|goodbye|ok|okay)\b[.!?]*\s*$",
    re.IGNORECASE,
)

WARNING_PATTERN = re.compile(
    r"\b(warning|warnings|alert|alerts|cyclone|storm warning|severe weather)\b",
    re.IGNORECASE,
)
PRECIPITATION_PATTERN = re.compile(
    r"\b(rain|raining|precipitation|umbrella|shower|showers|wet)\b",
    re.IGNORECASE,
)
CURRENT_PATTERN = re.compile(
    r"\b(now|currently|right now|current|at present)\b", re.IGNORECASE
)
PERIOD_PATTERN = re.compile(
    r"\b(today|tomorrow|this afternoon|tonight|this week|next week)\b",
    re.IGNORECASE,
)
NON_PLACE_PHRASES = {
    "the afternoon",
    "afternoon",
    "the morning",
    "morning",
    "the evening",
    "evening",
    "the week",
    "my area",
    "my location",
    "here",
    "there",
}

WEATHER_CODES = {
    0: "clear sky",
    1: "mainly clear",
    2: "partly cloudy",
    3: "overcast",
    45: "fog",
    48: "depositing rime fog",
    51: "light drizzle",
    53: "moderate drizzle",
    55: "dense drizzle",
    56: "light freezing drizzle",
    57: "dense freezing drizzle",
    61: "slight rain",
    63: "moderate rain",
    65: "heavy rain",
    66: "light freezing rain",
    67: "heavy freezing rain",
    71: "slight snow fall",
    73: "moderate snow fall",
    75: "heavy snow fall",
    77: "snow grains",
    80: "slight rain showers",
    81: "moderate rain showers",
    82: "violent rain showers",
    85: "slight snow showers",
    86: "heavy snow showers",
    95: "thunderstorm",
    96: "thunderstorm with slight hail",
    99: "thunderstorm with heavy hail",
}


class ChatService:
    def __init__(
        self,
        provider: OpenMeteoProvider,
        llm: GeminiAdapter | None = None,
    ) -> None:
        self._provider = provider
        self._llm = llm

    async def respond(
        self, request: ChatRequest, *, request_id: str | None = None
    ) -> ChatResponse:
        request_id = request_id or str(uuid4())
        deterministic_intent = _classify_intent(request.message)
        if deterministic_intent is None:
            raise ChatServiceError(
                422,
                "UNSUPPORTED_REQUEST",
                "Official weather warnings are not supported. This service provides forecasts, not alert or all-clear information.",
            )
        context_items = [
            {"role": item.role, "content": item.content}
            for item in request.conversation_context
        ]

        if CONVERSATIONAL_PATTERN.match(request.message):
            location = request.location
            resolved = ResolvedLocation(
                name=location.place_name if location and location.place_name else "Your location",
                country=location.country if location else None,
                admin1=location.admin1 if location else None,
                admin2=location.admin2 if location else None,
                latitude=location.latitude if location and location.latitude is not None else 0.0,
                longitude=location.longitude if location and location.longitude is not None else 0.0,
                timezone=location.timezone if location and location.timezone else "UTC",
            )
            now_iso = datetime.now(ZoneInfo(resolved.timezone)).isoformat()
            answer = "Hi! I'm WeatherGPT. What would you like to know about the weather today?"
            if self._llm is not None and self._llm.configured:
                try:
                    reply = await self._llm.chat_reply(
                        message=request.message,
                        location_name=location.place_name if location else None,
                        language=request.language,
                        conversation_context=context_items,
                    )
                    answer = reply.answer
                except LLMError as exc:
                    logger.warning("Gemini chat_reply failed, using fallback: %s", exc)
            return ChatResponse(
                request_id=request_id,
                answer=answer,
                resolved_location=resolved,
                intent=Intent.GENERAL_WEATHER_SUMMARY,
                period=Period(start=now_iso, end=now_iso, label="Conversation"),
                weather=WeatherData(),
                sources=[Source(retrieved_at=now_iso)],
                limitations=[],
            )

        intent = await self._interpret_intent(
            request.message,
            deterministic_intent,
            conversation_context=context_items,
        )

        location = _location_from_message(request.message) or request.location
        if location is None:
            raise ChatServiceError(
                422,
                "LOCATION_REQUIRED",
                "Choose a place or share your location to get a forecast.",
            )

        resolved = await self._resolve_location(location)
        try:
            forecast = await self._provider.get_forecast(
                resolved.latitude,
                resolved.longitude,
                timezone_name=resolved.timezone,
                forecast_days=16 if "next week" in request.message.lower() else 7,
                current_variables=("temperature_2m", "relative_humidity_2m", "apparent_temperature", "weather_code") if intent == Intent.CURRENT_WEATHER else (("temperature_2m", "weather_code") if intent == Intent.GENERAL_WEATHER_SUMMARY else None),
                hourly_variables=("precipitation_probability", "precipitation", "weather_code") if intent == Intent.PRECIPITATION_FORECAST else None,
                daily_variables=("weather_code", "temperature_2m_max", "temperature_2m_min", "precipitation_probability_max") if intent in {Intent.WEATHER_FORECAST, Intent.GENERAL_WEATHER_SUMMARY} else None,
            )
        except ProviderRateLimited as exc:
            raise ChatServiceError(429, "PROVIDER_RATE_LIMITED", str(exc)) from exc
        except ProviderTimeout as exc:
            raise ChatServiceError(504, "PROVIDER_TIMEOUT", str(exc)) from exc
        except ProviderInvalidResponse as exc:
            raise ChatServiceError(502, "PROVIDER_UNAVAILABLE", str(exc)) from exc
        except ProviderError as exc:
            raise ChatServiceError(502, "PROVIDER_UNAVAILABLE", str(exc)) from exc

        timezone = ZoneInfo(forecast.timezone)
        resolved.timezone = forecast.timezone
        period, start, end = _resolve_period(
            request.message, timezone, datetime.now(timezone)
        )
        weather = _select_weather(forecast, intent, start, end, timezone)
        limitations: list[str] = []
        answer = _make_answer(resolved, intent, period, weather, limitations)
        if self._llm is not None and self._llm.configured:
            try:
                phrased = await self._llm.phrase_answer(
                    question=request.message,
                    location_name=resolved.name,
                    intent=intent.value,
                    period_label=period.label,
                    weather=weather.model_dump(mode="json"),
                    language=request.language,
                    conversation_context=context_items,
                )
                answer = phrased.answer
            except LLMError as exc:
                logger.warning("Gemini phrase_answer failed, using fallback: %s", exc)

        return ChatResponse(
            request_id=request_id,
            answer=answer,
            resolved_location=resolved,
            intent=intent,
            period=period,
            weather=weather,
            sources=[Source(retrieved_at=forecast.retrieved_at.isoformat())],
            limitations=limitations,
        )

    async def _resolve_location(self, location: LocationInput) -> ResolvedLocation:
        if location.latitude is not None and location.longitude is not None:
            timezone = location.timezone or "auto"
            return ResolvedLocation(
                name=location.place_name or "Selected location",
                country=location.country,
                admin1=location.admin1,
                admin2=location.admin2,
                latitude=location.latitude,
                longitude=location.longitude,
                timezone=timezone,
            )

        try:
            results = await self._provider.search_places(location.place_name or "")
        except ProviderRateLimited as exc:
            raise ChatServiceError(429, "PROVIDER_RATE_LIMITED", str(exc)) from exc
        except ProviderTimeout as exc:
            raise ChatServiceError(504, "PROVIDER_TIMEOUT", str(exc)) from exc
        except ProviderError as exc:
            raise ChatServiceError(502, "PROVIDER_UNAVAILABLE", str(exc)) from exc

        if not results:
            raise ChatServiceError(
                404,
                "LOCATION_NOT_FOUND",
                "We could not find that place. Try a nearby city or add a region.",
            )
        if len(results) != 1:
            raise ChatServiceError(
                409,
                "LOCATION_AMBIGUOUS",
                "Choose the matching place from the search results.",
                candidates=results,
            )

        place: GeocodingResult = results[0]
        return ResolvedLocation(
            name=place.name,
            country=place.country,
            admin1=place.admin1,
            admin2=place.admin2,
            latitude=place.latitude,
            longitude=place.longitude,
            timezone=place.timezone or "auto",
        )

    async def _interpret_intent(
        self,
        message: str,
        deterministic_intent: Intent,
        *,
        conversation_context: list[dict[str, str]] | None = None,
    ) -> Intent:
        if self._llm is None or not self._llm.configured:
            return deterministic_intent
        try:
            parsed = await self._llm.interpret_intent(
                message, conversation_context=conversation_context
            )
            if parsed.intent == "weather_warning":
                raise ChatServiceError(
                    422,
                    "UNSUPPORTED_REQUEST",
                    "Official weather warnings are not supported. This service provides forecasts, not alert or all-clear information.",
                )
            if parsed.intent == "ambiguous":
                return deterministic_intent
            return Intent(parsed.intent)
        except LLMError as exc:
            logger.warning("Gemini interpret_intent failed, using fallback: %s", exc)
            return deterministic_intent


def _location_from_message(message: str) -> LocationInput | None:
    match = re.search(
        r"\b(?:in|for|at)\s+(.+?)(?=\s+(?:today|tomorrow|this afternoon|tonight|this week|next week|now)\b|[?.!,]|$)",
        message,
        re.IGNORECASE,
    )
    if not match:
        return None
    place = match.group(1).strip()
    if len(place) < 2 or place.lower() in NON_PLACE_PHRASES:
        return None
    return LocationInput(place_name=place)


def _classify_intent(message: str) -> Intent | None:
    if WARNING_PATTERN.search(message):
        return None
    if CURRENT_PATTERN.search(message):
        return Intent.CURRENT_WEATHER
    if PRECIPITATION_PATTERN.search(message):
        return Intent.PRECIPITATION_FORECAST
    if PERIOD_PATTERN.search(message):
        return Intent.WEATHER_FORECAST
    return Intent.GENERAL_WEATHER_SUMMARY


def _resolve_period(
    message: str, timezone: ZoneInfo, now: datetime
) -> tuple[Period, datetime, datetime]:
    lowered = message.lower()
    today = now.date()
    if "tomorrow" in lowered:
        day = today + timedelta(days=1)
        label = "Tomorrow"
        start = datetime.combine(day, time.min, timezone)
        end = start + timedelta(days=1)
    elif "this afternoon" in lowered:
        day = today
        label = "This afternoon"
        start = datetime.combine(day, time(hour=12), timezone)
        end = datetime.combine(day, time(hour=18), timezone)
    elif "tonight" in lowered:
        day = today
        label = "Tonight"
        start = datetime.combine(day, time(hour=18), timezone)
        end = datetime.combine(day + timedelta(days=1), time(hour=6), timezone)
    elif "next week" in lowered:
        days_until_next_monday = 7 - today.weekday()
        day = today + timedelta(days=days_until_next_monday)
        label = "Next week"
        start = datetime.combine(day, time.min, timezone)
        end = start + timedelta(days=7)
    elif "this week" in lowered:
        day = today
        label = "This week"
        start = datetime.combine(day, time.min, timezone)
        end = start + timedelta(days=7)
    elif "today" in lowered:
        day = today
        label = "Today"
        start = datetime.combine(day, time.min, timezone)
        end = start + timedelta(days=1)
    else:
        label = "Current conditions"
        start = now.replace(second=0, microsecond=0)
        end = start
        day = today
    period = Period(start=start.isoformat(), end=end.isoformat(), label=label)
    return period, start, end


def _record_datetime(value: str, timezone: ZoneInfo) -> datetime:
    parsed = datetime.fromisoformat(value)
    return parsed.replace(tzinfo=timezone) if parsed.tzinfo is None else parsed


def _select_weather(
    forecast: ForecastResult,
    intent: Intent,
    start: datetime,
    end: datetime,
    timezone: ZoneInfo,
) -> WeatherData:
    current = forecast.current.model_dump() if forecast.current is not None else None
    hourly = [
        record.model_dump()
        for record in forecast.hourly
        if start <= _record_datetime(record.time, timezone) < end
    ]
    daily = [
        record.model_dump()
        for record in forecast.daily
        if start.date() <= _record_datetime(record.time, timezone).date() < end.date()
        or (end.date() == start.date() and _record_datetime(record.time, timezone).date() == start.date())
    ]
    if intent == Intent.CURRENT_WEATHER:
        return WeatherData(current=current)
    if intent == Intent.PRECIPITATION_FORECAST:
        return WeatherData(hourly=hourly, daily=daily if not hourly else [])
    return WeatherData(current=current, hourly=hourly, daily=daily)


def _make_answer(
    location: ResolvedLocation,
    intent: Intent,
    period: Period,
    weather: WeatherData,
    limitations: list[str],
) -> str:
    location_name = location.name
    if intent == Intent.CURRENT_WEATHER:
        if weather.current is None:
            limitations.append("Current conditions were not included in the provider response.")
            return f"Current conditions are unavailable for {location_name} right now."
        values = weather.current.get("values", {})
        units = weather.current.get("units", {})
        details: list[str] = []
        temperature = values.get("temperature_2m")
        if temperature is not None:
            details.append(f"{temperature} {units.get('temperature_2m', '°C')}")
        code = values.get("weather_code")
        if code is not None and int(code) in WEATHER_CODES:
            details.append(WEATHER_CODES[int(code)])
        humidity = values.get("relative_humidity_2m")
        if humidity is not None:
            details.append(f"{humidity}% relative humidity")
        if not details:
            limitations.append("The provider response did not include displayable current weather values.")
            return f"Current weather details are not available for {location_name}."
        return f"{location_name} is currently {', '.join(details)}. This is model-based weather data."

    if intent == Intent.PRECIPITATION_FORECAST:
        records = weather.hourly
        probability = [
            row["values"].get("precipitation_probability")
            for row in records
            if row["values"].get("precipitation_probability") is not None
        ]
        amounts = [
            row["values"].get("precipitation")
            for row in records
            if row["values"].get("precipitation") is not None
        ]
        if probability:
            detail = f"The precipitation probability for {location_name} {period.label.lower()} ranges from {min(probability)}% to {max(probability)}%"
            if amounts:
                detail += f", with hourly precipitation values from {min(amounts)} to {max(amounts)} mm"
            return detail + ". This is a model forecast, not an official warning."
        limitations.append(f"Hourly precipitation data were not available for {period.label.lower()}.")
        return f"I couldn't find hourly precipitation details for {location_name} {period.label.lower()} in the available forecast."

    if weather.daily:
        record = weather.daily[0]
        values = record["values"]
        units = record["units"]
        parts: list[str] = []
        high = values.get("temperature_2m_max")
        low = values.get("temperature_2m_min")
        if high is not None and low is not None:
            unit = units.get("temperature_2m_max", "°C")
            parts.append(f"a high of {high}{unit} and a low of {low}{unit}")
        code = values.get("weather_code")
        if code is not None and int(code) in WEATHER_CODES:
            parts.append(WEATHER_CODES[int(code)])
        if parts:
            return f"For {location_name} on {record['time']}, the forecast shows {' and '.join(parts)}."
    if weather.current is not None:
        values = weather.current.get("values", {})
        temperature = values.get("temperature_2m")
        if temperature is not None:
            unit = weather.current.get("units", {}).get("temperature_2m", "°C")
            limitations.append(f"Daily forecast details for {period.label.lower()} were unavailable; current conditions are shown instead.")
            return f"{location_name} is currently {temperature}{unit}. The requested daily forecast detail was not available."
    limitations.append(f"Weather data were not available for {period.label.lower()}.")
    return f"I couldn't find weather data for {location_name} {period.label.lower()} in the available forecast."
