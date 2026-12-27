import asyncio
import json
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import httpx
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.providers.open_meteo import OpenMeteoProvider
from backend.app.services.chat import _location_from_message, _resolve_period
from zoneinfo import ZoneInfo


FIXTURES = Path(__file__).parent / "fixtures"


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
