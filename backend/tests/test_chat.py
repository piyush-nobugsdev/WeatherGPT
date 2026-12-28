import asyncio
import json
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import httpx
from pydantic import ValidationError
from fastapi.testclient import TestClient
import pytest

from backend.app.main import app
from backend.app.llm.gemini import GeminiAdapter, LLMError
from backend.app.providers.open_meteo import OpenMeteoProvider
from backend.app.schemas.chat import ChatRequest, LocationInput
from backend.app.services.chat import ChatService, _location_from_message, _resolve_period
from zoneinfo import ZoneInfo


FIXTURES = Path(__file__).parent / "fixtures"


@pytest.mark.parametrize("language", ["en", "hi", "kn", "te"])
def test_chat_request_accepts_supported_language_codes(language):
    request = ChatRequest(message="Weather now", language=language)

    assert request.language == language


def test_chat_request_rejects_unsupported_language_code():
    with pytest.raises(ValidationError):
        ChatRequest(message="Weather now", language="fr")


def load_fixture(name: str) -> dict:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def test_chat_returns_grounded_current_weather():
    forecast = load_fixture("open_meteo_forecast_bengaluru.json")

    async def handler(request):
        return httpx.Response(200, json=forecast)

    provider_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    provider = OpenMeteoProvider(provider_client)
    with TestClient(app) as client:
        client.app.state.open_meteo = provider
        response = client.post(
            "/api/v1/chat",
            json={
                "message": "What's the weather now?",
                "location": {
                    "latitude": 12.97194,
                    "longitude": 77.59369,
                    "place_name": "Bengaluru",
                    "timezone": "Asia/Kolkata",
                    "country": "India",
                    "admin1": "Karnataka",
                    "admin2": "Bengaluru Urban",
                },
            },
        )
    asyncio.run(provider_client.aclose())

    assert response.status_code == 200
    body = response.json()
    assert body["request_id"]
    assert response.headers["x-request-id"] == body["request_id"]
    assert body["intent"] == "current_weather"
    assert "21.6" in body["answer"]
    assert body["resolved_location"]["timezone"] == "Asia/Kolkata"
    assert body["sources"][0]["name"] == "Open-Meteo"


def test_chat_geocodes_unique_place_from_message():
    geocoding = load_fixture("open_meteo_geocoding_bengaluru.json")
    forecast = load_fixture("open_meteo_forecast_bengaluru.json")
    local_today = datetime.now(ZoneInfo("Asia/Kolkata")).date()
    forecast["daily"]["time"] = [
        local_today.isoformat(),
        (local_today + timedelta(days=1)).isoformat(),
    ]

    async def handler(request):
        if "geocoding-api" in request.url.host:
            return httpx.Response(200, json=geocoding)
        return httpx.Response(200, json=forecast)

    provider_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    provider = OpenMeteoProvider(provider_client)
    with TestClient(app) as client:
        client.app.state.open_meteo = provider
        response = client.post(
            "/api/v1/chat",
            json={"message": "What's the weather tomorrow in Bengaluru?"},
        )
    asyncio.run(provider_client.aclose())

    assert response.status_code == 200
    assert response.json()["resolved_location"]["name"] == "Bengaluru"
    assert response.json()["period"]["label"] == "Tomorrow"
    assert response.json()["weather"]["daily"]


def test_chat_requests_location_when_missing():
    with TestClient(app) as client:
        response = client.post("/api/v1/chat", json={"message": "Weather tomorrow"})

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "LOCATION_REQUIRED"
    assert response.json()["request_id"]


def test_chat_rejects_warning_requests_without_inventing_alerts():
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/chat",
            json={
                "message": "Are there any weather warnings?",
                "location": {
                    "latitude": 12.9,
                    "longitude": 77.5,
                },
            },
        )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "UNSUPPORTED_REQUEST"


def test_chat_returns_ambiguous_location_candidates():
    geocoding = load_fixture("open_meteo_geocoding_bengaluru.json")
    geocoding["results"].append(
        {
            **geocoding["results"][0],
            "id": 987,
            "name": "Bengaluru Township",
        }
    )

    async def handler(request):
        return httpx.Response(200, json=geocoding)

    provider_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    provider = OpenMeteoProvider(provider_client)
    with TestClient(app) as client:
        client.app.state.open_meteo = provider
        response = client.post(
            "/api/v1/chat",
            json={
                "message": "Weather tomorrow",
                "location": {"place_name": "Bengaluru"},
            },
        )
    asyncio.run(provider_client.aclose())

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "LOCATION_AMBIGUOUS"
    assert len(response.json()["error"]["candidates"]) == 2


def test_explicit_place_in_message_takes_precedence_over_selected_location():
    geocoding = load_fixture("open_meteo_geocoding_bengaluru.json")
    forecast = load_fixture("open_meteo_forecast_bengaluru.json")

    async def handler(request):
        if "geocoding-api" in request.url.host:
            assert request.url.params["name"] == "Bengaluru"
            return httpx.Response(200, json=geocoding)
        return httpx.Response(200, json=forecast)

    provider_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    with TestClient(app) as client:
        client.app.state.open_meteo = OpenMeteoProvider(provider_client)
        response = client.post(
            "/api/v1/chat",
            json={
                "message": "What's the weather in Bengaluru?",
                "location": {
                    "latitude": 40.7128,
                    "longitude": -74.006,
                    "place_name": "New York",
                },
            },
        )
    asyncio.run(provider_client.aclose())

    assert response.status_code == 200
    assert response.json()["resolved_location"]["name"] == "Bengaluru"


def test_afternoon_phrase_is_not_mistaken_for_a_place():
    assert _location_from_message("Should I carry an umbrella in the afternoon?") is None


def test_next_week_resolves_to_next_local_monday():
    timezone = ZoneInfo("Asia/Kolkata")
    now = datetime(2026, 12, 27, 11, 0, tzinfo=timezone)

    period, start, end = _resolve_period("Weather next week", timezone, now)

    assert period.label == "Next week"
    assert start.isoformat() == "2026-12-28T00:00:00+05:30"
    assert end.isoformat() == "2027-01-04T00:00:00+05:30"


def test_chat_validation_uses_contract_error_envelope():
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/chat",
            json={
                "message": "   ",
                "location": {"latitude": 12.9, "longitude": 77.5},
            },
        )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "INVALID_REQUEST"
    assert response.json()["request_id"]


def test_gemini_structured_intent_validation_rejects_unknown_intent():
    client = httpx.AsyncClient(transport=httpx.MockTransport(lambda request: httpx.Response(200)))
    llm = GeminiAdapter(client, api_key="test-key")

    async def run():
        try:
            with pytest.raises(Exception):
                from backend.app.llm.gemini import StructuredIntent
                StructuredIntent.model_validate({"intent": "invented_intent", "metrics": []})
        finally:
            await client.aclose()

    asyncio.run(run())


def test_missing_precipitation_field_returns_honest_fallback():
    forecast = load_fixture("open_meteo_forecast_bengaluru.json")
    forecast["hourly"].pop("precipitation_probability")

    async def handler(request):
        return httpx.Response(200, json=forecast)

    provider_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    provider = OpenMeteoProvider(provider_client)

    async def run():
        try:
            from backend.app.services.chat import _make_answer
            from backend.app.schemas.chat import Period, ResolvedLocation, WeatherData
            limitations = []
            answer = _make_answer(
                ResolvedLocation(name="Bengaluru", latitude=12.97194, longitude=77.59369, timezone="Asia/Kolkata"),
                __import__("backend.app.schemas.chat", fromlist=["Intent"]).Intent.PRECIPITATION_FORECAST,
                Period(start="2026-12-27T00:00:00+05:30", end="2026-12-28T00:00:00+05:30", label="Today"),
                WeatherData(hourly=[]),
                limitations,
            )
            assert "couldn't find hourly precipitation details" in answer
            assert limitations
        finally:
            await provider_client.aclose()

    asyncio.run(run())


def test_timezone_boundary_tonight_crosses_midnight():
    timezone = ZoneInfo("Asia/Kolkata")
    now = datetime(2026, 12, 27, 23, 30, tzinfo=timezone)
    period, start, end = _resolve_period("Weather tonight", timezone, now)
    assert period.label == "Tonight"
    assert start.date().isoformat() == "2026-12-27"
    assert end.date().isoformat() == "2026-12-28"


class FailingLLM:
    configured = True

    async def interpret_intent(self, message, **kwargs):
        raise LLMError("mock failure")

    async def phrase_answer(self, **kwargs):
        raise LLMError("mock failure")


def test_llm_failure_uses_deterministic_grounded_answer():
    forecast = load_fixture("open_meteo_forecast_bengaluru.json")

    async def handler(request):
        return httpx.Response(200, json=forecast)

    provider_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    provider = OpenMeteoProvider(provider_client)

    async def run():
        try:
            service = ChatService(provider, FailingLLM())
            response = await service.respond(ChatRequest(
                message="What's the weather now?",
                location=LocationInput(
                    latitude=12.97194,
                    longitude=77.59369,
                    place_name="Bengaluru",
                    timezone="Asia/Kolkata",
                ),
            ))
            assert "21.6" in response.answer
            assert response.intent.value == "current_weather"
        finally:
            await provider_client.aclose()

    asyncio.run(run())


def gemini_response(text: str) -> httpx.Response:
    return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": text}]}}]})


def test_gemini_invalid_json_falls_back_to_llm_error():
    async def handler(request):
        return gemini_response("not valid JSON")
    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    llm = GeminiAdapter(client, api_key="test-key", retries=0)
    async def run():
        try:
            with pytest.raises(LLMError):
                await llm.interpret_intent("What's the weather now?")
        finally:
            await client.aclose()
    asyncio.run(run())


def test_gemini_invalid_structured_intent_falls_back_to_llm_error():
    async def handler(request):
        return gemini_response('{"intent":"invented_intent","metrics":[]}')  # <--- Fixed line
    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    llm = GeminiAdapter(client, api_key="test-key", retries=0)
    async def run():
        try:
            with pytest.raises(LLMError):
                await llm.interpret_intent("What's the weather now?")
        finally:
            await client.aclose()
    asyncio.run(run())


def test_gemini_ungrounded_answer_is_rejected():
    async def handler(request):
        return gemini_response('{"answer":"It is 99.9 degrees Celsius with an official warning."}')
    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    llm = GeminiAdapter(client, api_key="test-key", retries=0)
    async def run():
        try:
            with pytest.raises(LLMError):
                await llm.phrase_answer(
                    question="What's the weather now?",
                    location_name="Bengaluru",
                    intent="current_weather",
                    period_label="Current conditions",
                    weather={"current": {"values": {"temperature_2m": 21.6}}},
                )
        finally:
            await client.aclose()
    asyncio.run(run())


def test_gemini_timeout_falls_back_to_llm_error():
    async def handler(request):
        raise httpx.ReadTimeout("timed out", request=request)
    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    llm = GeminiAdapter(client, api_key="test-key", retries=1)
    async def run():
        try:
            with pytest.raises(LLMError):
                await llm.interpret_intent("What's the weather now?")
        finally:
            await client.aclose()
    asyncio.run(run())


def test_gemini_429_falls_back_without_retry():
    attempts = 0
    async def handler(request):
        nonlocal attempts
        attempts += 1
        return httpx.Response(429)
    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    llm = GeminiAdapter(client, api_key="test-key", retries=2)
    async def run():
        try:
            with pytest.raises(LLMError):
                await llm.interpret_intent("What's the weather now?")
        finally:
            await client.aclose()
    asyncio.run(run())
    assert attempts == 1


def test_gemini_503_is_retried_and_then_rejected():
    attempts = 0
    async def handler(request):
        nonlocal attempts
        attempts += 1
        return httpx.Response(503)
    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    llm = GeminiAdapter(client, api_key="test-key", retries=2)
    async def run():
        try:
            with pytest.raises(LLMError):
                await llm.interpret_intent("What's the weather now?")
        finally:
            await client.aclose()
    asyncio.run(run())
    assert attempts == 3
