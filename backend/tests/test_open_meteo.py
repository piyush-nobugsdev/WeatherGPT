import asyncio
import json
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.providers.open_meteo import (
    OpenMeteoProvider,
    ProviderInvalidResponse,
    ProviderRateLimited,
    ProviderTimeout,
)


FIXTURES = Path(__file__).parent / "fixtures"


def load_fixture(name: str) -> dict:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def provider_for(handler):
    transport = httpx.MockTransport(handler)
    client = httpx.AsyncClient(transport=transport)
    return OpenMeteoProvider(client), client


def test_geocoding_normalizes_bengaluru_result():
    fixture = load_fixture("open_meteo_geocoding_bengaluru.json")

    async def handler(request):
        assert request.url.params["name"] == "Bengaluru"
        assert request.url.params["countryCode"] == "IN"
        return httpx.Response(200, json=fixture)

    provider, client = provider_for(handler)

    async def run():
        try:
            results = await provider.search_places(" Bengaluru ", country_code="in")
            assert len(results) == 1
            assert results[0].name == "Bengaluru"
            assert results[0].timezone == "Asia/Kolkata"
            assert results[0].admin2 == "Bengaluru Urban"
        finally:
            await client.aclose()

    asyncio.run(run())


def test_forecast_normalizes_current_hourly_and_daily_data():
    fixture = load_fixture("open_meteo_forecast_bengaluru.json")

    async def handler(request):
        assert request.url.params["timezone"] == "Asia/Kolkata"
        assert request.url.params["forecast_days"] == "2"
        return httpx.Response(200, json=fixture)

    provider, client = provider_for(handler)

    async def run():
        try:
            result = await provider.get_forecast(
                12.9716, 77.5946, timezone_name="Asia/Kolkata", forecast_days=2
            )
            assert result.current is not None
            assert result.current.values["temperature_2m"] == 21.6
            assert result.current.units["temperature_2m"] == "°C"
            assert len(result.hourly) == 4
            assert result.hourly[0].values["precipitation_probability"] == 0
            assert len(result.daily) == 2
            assert result.daily[1].values["temperature_2m_max"] == 28.1
            assert result.timezone == "Asia/Kolkata"
            assert result.retrieved_at.tzinfo is not None
        finally:
            await client.aclose()

    asyncio.run(run())


@pytest.mark.parametrize(
    ("latitude", "longitude", "forecast_days"),
    [(91, 0, 7), (0, 181, 7), (0, 0, 17)],
)
def test_rejects_invalid_forecast_parameters_without_request(
    latitude, longitude, forecast_days
):
    async def handler(request):
        raise AssertionError("Invalid input must not make a provider request.")

    provider, client = provider_for(handler)

    async def run():
        try:
            with pytest.raises(ValueError):
                await provider.get_forecast(
                    latitude, longitude, forecast_days=forecast_days
                )
        finally:
            await client.aclose()

    asyncio.run(run())


def test_rejects_misaligned_hourly_arrays():
    fixture = load_fixture("open_meteo_forecast_bengaluru.json")
    fixture["hourly"]["temperature_2m"].pop()

    async def handler(request):
        return httpx.Response(200, json=fixture)

    provider, client = provider_for(handler)

    async def run():
        try:
            with pytest.raises(ProviderInvalidResponse):
                await provider.get_forecast(12.9, 77.5)
        finally:
            await client.aclose()

    asyncio.run(run())


def test_maps_rate_limit():
    async def handler(request):
        return httpx.Response(429)

    provider, client = provider_for(handler)

    async def run():
        try:
            with pytest.raises(ProviderRateLimited):
                await provider.search_places("Bengaluru")
        finally:
            await client.aclose()

    asyncio.run(run())


def test_maps_provider_timeout():
    async def handler(request):
        raise httpx.ReadTimeout("timed out", request=request)

    provider, client = provider_for(handler)

    async def run():
        try:
            with pytest.raises(ProviderTimeout):
                await provider.search_places("Bengaluru")
        finally:
            await client.aclose()

    asyncio.run(run())


def test_health_route_does_not_depend_on_provider():
    with TestClient(app) as client:
        response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_weather_route_returns_normalized_provider_data():
    fixture = load_fixture("open_meteo_forecast_bengaluru.json")

    async def handler(request):
        return httpx.Response(200, json=fixture)

    provider, provider_client = provider_for(handler)
    with TestClient(app) as client:
        client.app.state.open_meteo = provider
        response = client.get(
            "/api/v1/weather",
            params={
                "latitude": 12.9716,
                "longitude": 77.5946,
                "timezone": "Asia/Kolkata",
                "forecast_days": 2,
            },
        )
    asyncio.run(provider_client.aclose())
    assert response.status_code == 200
    assert response.json()["current"]["values"]["temperature_2m"] == 21.6


def test_weather_route_validates_coordinate_ranges():
    with TestClient(app) as client:
        response = client.get(
            "/api/v1/weather", params={"latitude": 91, "longitude": 77}
        )
    assert response.status_code == 422
