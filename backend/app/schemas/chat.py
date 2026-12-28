from __future__ import annotations

from enum import StrEnum
from math import isfinite
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from backend.app.providers.open_meteo import ForecastResult, GeocodingResult


LanguageCode = Literal["en", "hi", "kn", "te"]


class Intent(StrEnum):
    CURRENT_WEATHER = "current_weather"
    WEATHER_FORECAST = "weather_forecast"
    PRECIPITATION_FORECAST = "precipitation_forecast"
    GENERAL_WEATHER_SUMMARY = "general_weather_summary"


class LocationInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    place_name: str | None = Field(default=None, min_length=1, max_length=120)
    timezone: str | None = Field(default=None, min_length=1, max_length=64)
    country: str | None = Field(default=None, max_length=100)
    admin1: str | None = Field(default=None, max_length=100)
    admin2: str | None = Field(default=None, max_length=100)

    @field_validator("latitude", "longitude")
    @classmethod
    def coordinates_must_be_finite(cls, value: float | None) -> float | None:
        if value is not None and not isfinite(value):
            raise ValueError("Coordinates must be finite numbers.")
        return value

    @field_validator("timezone")
    @classmethod
    def timezone_must_be_valid(cls, value: str | None) -> str | None:
        if value is not None:
            try:
                ZoneInfo(value)
            except ZoneInfoNotFoundError as exc:
                raise ValueError("Timezone must be a valid IANA timezone.") from exc
        return value

    @field_validator("place_name")
    @classmethod
    def trim_place_name(cls, value: str | None) -> str | None:
        if value is not None:
            value = value.strip()
            if not value:
                raise ValueError("Place name cannot be blank.")
        return value

    @model_validator(mode="after")
    def validate_location_shape(self) -> LocationInput:
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Latitude and longitude must be supplied together.")
        if self.latitude is None and self.place_name is None:
            raise ValueError("Provide coordinates or a place name.")
        if self.latitude is None and self.timezone is not None:
            raise ValueError("Timezone requires coordinates or a selected place.")
        return self


class ConversationItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)

    @field_validator("content")
    @classmethod
    def trim_content(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Conversation content cannot be blank.")
        return value


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=1, max_length=1000)
    location: LocationInput | None = None
    language: LanguageCode = "en"
    conversation_context: list[ConversationItem] = Field(default_factory=list, max_length=12)

    @field_validator("message")
    @classmethod
    def trim_message(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Message cannot be blank.")
        return value


class ResolvedLocation(BaseModel):
    name: str
    country: str | None = None
    admin1: str | None = None
    admin2: str | None = None
    latitude: float
    longitude: float
    timezone: str


class Period(BaseModel):
    start: str
    end: str
    label: str


class Source(BaseModel):
    name: str = "Open-Meteo"
    url: str = "https://open-meteo.com/"
    retrieved_at: str


class WeatherData(BaseModel):
    current: dict | None = None
    hourly: list[dict] = Field(default_factory=list)
    daily: list[dict] = Field(default_factory=list)


class ChatResponse(BaseModel):
    request_id: str
    answer: str
    resolved_location: ResolvedLocation
    intent: Intent
    period: Period
    weather: WeatherData
    sources: list[Source]
    limitations: list[str] = Field(default_factory=list)


class ChatError(BaseModel):
    request_id: str
    error: ChatErrorDetail


class ChatErrorDetail(BaseModel):
    code: str
    message: str
    candidates: list[GeocodingResult] | None = None


class ChatServiceError(Exception):
    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        candidates: list[GeocodingResult] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.candidates = candidates


class ChatServiceResult(BaseModel):
    response: ChatResponse | None = None
    error: ChatError | None = None
