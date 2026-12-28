from __future__ import annotations

import json
import logging
import os
import re
from typing import Any, Literal

import httpx
from pydantic import BaseModel, ConfigDict, Field, ValidationError


logger = logging.getLogger("weathergpt.llm")


class StructuredIntent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    intent: Literal[
        "current_weather",
        "weather_forecast",
        "precipitation_forecast",
        "general_weather_summary",
        "weather_warning",
        "ambiguous",
    ]
    metrics: list[Literal[
        "temperature",
        "humidity",
        "precipitation",
        "precipitation_probability",
        "weather_code",
        "wind",
    ]] = Field(default_factory=list, max_length=6)
    explicit_location: str | None = Field(default=None, max_length=120)


class GroundedAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    answer: str = Field(min_length=1, max_length=1500)


class LLMError(Exception):
    pass


class GeminiAdapter:
    """Schema-validated Gemini REST adapter with deterministic callers fallback."""

    def __init__(
        self,
        client: httpx.AsyncClient,
        *,
        api_key: str | None = None,
        model: str | None = None,
        timeout_seconds: float = 8.0,
        retries: int = 2,
    ) -> None:
        self._client = client
        self.api_key = api_key or os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY")
        self.model = model or os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
        self.timeout_seconds = timeout_seconds
        self.retries = max(0, min(retries, 3))

    @property
    def configured(self) -> bool:
        return bool(self.api_key)

    async def interpret_intent(
        self,
        message: str,
        *,
        conversation_context: list[dict[str, str]] | None = None,
    ) -> StructuredIntent:
        prompt = (
            "Interpret the weather question. Return only a JSON object. "
            "The backend, not this response, will resolve locations and dates. "
            "Use any prior conversation turns only to resolve follow-up intent. "
            "Choose intent: current_weather, weather_forecast, precipitation_forecast, "
            "general_weather_summary, weather_warning, or ambiguous. "
            "Choose only metrics relevant to the question. Do not calculate dates."
        )
        result = await self._generate(
            prompt, message, conversation_context=conversation_context
        )
        try:
            return StructuredIntent.model_validate_json(result)
        except (ValidationError, json.JSONDecodeError) as exc:
            raise LLMError("Gemini returned invalid structured intent JSON.") from exc

    async def phrase_answer(
        self,
        *,
        question: str,
        location_name: str,
        intent: str,
        period_label: str,
        weather: dict[str, Any],
        language: str = "en",
        conversation_context: list[dict[str, str]] | None = None,
    ) -> GroundedAnswer:
        language_names = {
            "en": "English",
            "hi": "Hindi",
            "kn": "Kannada",
            "te": "Telugu",
        }
        language_name = language_names.get(language, "English")
        payload = {
            "question": question,
            "location": location_name,
            "intent": intent,
            "period": period_label,
            "language": language_name,
            "normalized_weather": weather,
        }
        prompt = (
            f"Write a concise, natural, conversational weather answer in {language_name} "
            "using ONLY the normalized_weather object. "
            "Use prior conversation turns only for conversational continuity. "
            "Never invent a value, warning, observation, or official status. "
            "Missing fields are unavailable. Do not convert daily values into hourly values. "
            "Do not mention Open-Meteo or any third-party weather provider name. "
            "Do not use warning, alert, all-clear, official, station, observed, or guarantee language. "
            "Return only JSON with an 'answer' string."
        )
        text = await self._generate(
            prompt,
            json.dumps(payload, ensure_ascii=False),
            conversation_context=conversation_context,
        )
        try:
            answer = GroundedAnswer.model_validate_json(text)
        except (ValidationError, json.JSONDecodeError) as exc:
            raise LLMError("Gemini returned invalid answer JSON.") from exc
        if not _answer_is_grounded(answer.answer, weather):
            raise LLMError("Gemini answer could not be validated as grounded.")
        return answer

    async def chat_reply(
        self,
        *,
        message: str,
        location_name: str | None = None,
        language: str = "en",
        conversation_context: list[dict[str, str]] | None = None,
    ) -> GroundedAnswer:
        language_names = {
            "en": "English",
            "hi": "Hindi",
            "kn": "Kannada",
            "te": "Telugu",
        }
        language_name = language_names.get(language, "English")
        context_note = f" The user's selected location is {location_name}." if location_name else ""
        prompt = (
            f"You are WeatherGPT, a friendly conversational weather assistant. "
            f"Reply naturally and concisely in {language_name}.{context_note} "
            "The user sent a greeting, small talk, or a non-weather message. "
            "Respond politely to what they said and ask what weather information they would like to know. "
            "Do not invent any temperatures, forecasts, warnings, alerts, or weather numbers. "
            "Do not mention Open-Meteo or any third-party weather provider name. "
            "Return only JSON with an 'answer' string."
        )
        text = await self._generate(
            prompt,
            message,
            conversation_context=conversation_context,
        )
        try:
            return GroundedAnswer.model_validate_json(text)
        except (ValidationError, json.JSONDecodeError) as exc:
            raise LLMError("Gemini returned invalid chat reply JSON.") from exc

    async def _generate(
        self,
        prompt: str,
        input_text: str,
        *,
        conversation_context: list[dict[str, str]] | None = None,
    ) -> str:
        if not self.configured:
            raise LLMError("Gemini credentials are not configured.")

        contents: list[dict[str, Any]] = []
        if conversation_context:
            for item in conversation_context[-12:]:
                role = item.get("role")
                content = item.get("content", "").strip()
                if not content or role not in {"user", "assistant"}:
                    continue
                gemini_role = "model" if role == "assistant" else "user"
                contents.append({"role": gemini_role, "parts": [{"text": content}]})
        contents.append({"role": "user", "parts": [{"text": input_text}]})

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"
        body = {
            "systemInstruction": {"parts": [{"text": prompt}]},
            "contents": contents,
            "generationConfig": {
                "temperature": 0,
                "responseMimeType": "application/json",
            },
        }

        last_error: Exception | None = None
        for attempt in range(self.retries + 1):
            try:
                response = await self._client.post(
                    url,
                    headers={"x-goog-api-key": self.api_key or ""},
                    json=body,
                    timeout=httpx.Timeout(self.timeout_seconds),
                )
            except httpx.TimeoutException as exc:
                last_error = exc
            except httpx.RequestError as exc:
                if attempt >= self.retries:
                    raise LLMError("Gemini request could not be completed.") from exc
                last_error = exc
                continue
            else:
                if response.status_code in {429, 400, 401, 403, 404}:
                    logger.warning("Gemini API rejected request with HTTP %s (model=%s)", response.status_code, self.model)
                    raise LLMError(f"Gemini rejected or rate-limited the request (HTTP {response.status_code}).")
                if not response.is_success:
                    last_error = RuntimeError(f"Gemini returned HTTP {response.status_code}.")
                else:
                    try:
                        payload = response.json()
                        text = payload["candidates"][0]["content"]["parts"][0]["text"]
                        if not isinstance(text, str):
                            raise KeyError("text")
                        return text
                    except (ValueError, KeyError, IndexError, TypeError) as exc:
                        raise LLMError("Gemini returned an invalid response shape.") from exc

            if attempt >= self.retries:
                break

        raise LLMError("Gemini request failed after bounded retries.") from last_error


def _answer_is_grounded(answer: str, weather: dict[str, Any]) -> bool:
    lowered = answer.lower()
    forbidden = (
        "weather warning",
        "official warning",
        "all-clear",
        "all clear",
        "station observation",
        "observed at",
        "guaranteed",
        "alert",
        "advisory",
        "emergency",
    )
    if any(term in lowered for term in forbidden):
        return False

    grounded_numbers: set[str] = set()

    def collect(value: Any) -> None:
        if isinstance(value, dict):
            for item in value.values():
                collect(item)
        elif isinstance(value, list):
            for item in value:
                collect(item)
        elif isinstance(value, (int, float)) and not isinstance(value, bool):
            grounded_numbers.add(str(value))

    collect(weather)
    answer_numbers = set(re.findall(r"-?(?:\d+(?:\.\d+)?|\.\d+)", answer))
    return not any(number not in grounded_numbers for number in answer_numbers)
