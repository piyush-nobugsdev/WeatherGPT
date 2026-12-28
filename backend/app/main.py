from contextlib import asynccontextmanager
import json
import logging
import os
from pathlib import Path
import re
from typing import AsyncIterator
from uuid import uuid4

import httpx
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import JSONResponse
from pydantic import BaseModel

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
    ChatError,
    ChatErrorDetail,
    ChatRequest,
    ChatServiceError,
)
from backend.app.services.chat import ChatService
from backend.app.llm.gemini import GeminiAdapter


def _load_dotenv(path: Path | None = None) -> None:
    env_path = path or Path(__file__).resolve().parents[2] / ".env"
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    _load_dotenv()
    timeout = httpx.Timeout(connect=3.0, read=10.0, write=5.0, pool=3.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        app.state.open_meteo = OpenMeteoProvider(client)
        app.state.llm = GeminiAdapter(client)
        yield


app = FastAPI(title="Weather Chatbot API", version="1.0.0", lifespan=lifespan)
allowed_origins = [
    origin.strip()
    for origin in os.getenv("WEATHER_CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def assign_request_id(request: Request, call_next):
    request.state.request_id = str(uuid4())
    response = await call_next(request)
    response.headers["X-Request-ID"] = request.state.request_id
    logger.info(json.dumps({
        "event": "http_request",
        "request_id": request.state.request_id,
        "method": request.method,
        "path": request.url.path,
        "status": response.status_code,
    }, ensure_ascii=True))
    return response


@app.exception_handler(RequestValidationError)
async def validation_error_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    error = ChatError(
        request_id=request.state.request_id,
        error=ChatErrorDetail(
            code="INVALID_REQUEST", message="The request payload is invalid."
        ),
    )
    return JSONResponse(status_code=422, content=error.model_dump())


class LocationResult(BaseModel):
    results: list[GeocodingResult]


@app.get("/api/v1/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/v1/chat")
async def chat(request: Request, body: ChatRequest):
    service = ChatService(request.app.state.open_meteo, getattr(request.app.state, "llm", None))
    try:
        response = await service.respond(
            body, request_id=request.state.request_id
        )
        return response
    except ChatServiceError as exc:
        error = ChatError(
            request_id=request.state.request_id,
            error=ChatErrorDetail(
                code=exc.code,
                message=exc.message,
                candidates=exc.candidates,
            ),
        )
        return JSONResponse(
            status_code=exc.status_code, content=error.model_dump(mode="json")
        )


@app.get("/api/v1/locations/search", response_model=LocationResult)
async def search_locations(
    request: Request,
    name: str = Query(min_length=2, max_length=100),
    count: int = Query(default=10, ge=1, le=100),
    country_code: str | None = Query(default=None, min_length=2, max_length=2),
) -> LocationResult:
    provider: OpenMeteoProvider = request.app.state.open_meteo
    try:
        results = await provider.search_places(
            name, count=count, country_code=country_code
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ProviderRateLimited as exc:
        raise HTTPException(status_code=429, detail=_error("PROVIDER_RATE_LIMITED", str(exc))) from exc
    except ProviderTimeout as exc:
        raise HTTPException(status_code=504, detail=_error("PROVIDER_TIMEOUT", str(exc))) from exc
    except ProviderInvalidResponse as exc:
        raise HTTPException(status_code=502, detail=_error("PROVIDER_UNAVAILABLE", str(exc))) from exc
    except ProviderError as exc:
        raise HTTPException(status_code=502, detail=_error("PROVIDER_UNAVAILABLE", str(exc))) from exc
    return LocationResult(results=results)


@app.get("/api/v1/weather", response_model=ForecastResult)
async def get_weather(
    request: Request,
    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180),
    timezone_name: str = Query(default="auto", alias="timezone", min_length=1, max_length=64),
    forecast_days: int = Query(default=7, ge=1, le=16),
) -> ForecastResult:
    provider: OpenMeteoProvider = request.app.state.open_meteo
    try:
        return await provider.get_forecast(
            latitude,
            longitude,
            timezone_name=timezone_name,
            forecast_days=forecast_days,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ProviderRateLimited as exc:
        raise HTTPException(status_code=429, detail=_error("PROVIDER_RATE_LIMITED", str(exc))) from exc
    except ProviderTimeout as exc:
        raise HTTPException(status_code=504, detail=_error("PROVIDER_TIMEOUT", str(exc))) from exc
    except ProviderInvalidResponse as exc:
        raise HTTPException(status_code=502, detail=_error("PROVIDER_UNAVAILABLE", str(exc))) from exc
    except ProviderError as exc:
        raise HTTPException(status_code=502, detail=_error("PROVIDER_UNAVAILABLE", str(exc))) from exc


def _error(code: str, message: str) -> dict[str, str]:
    return {"code": code, "message": message}


class RedactingFilter(logging.Filter):
    SENSITIVE = ("api_key", "apikey", "authorization", "token", "secret", "cookie")

    def filter(self, record: logging.LogRecord) -> bool:
        message = record.getMessage()
        for key in self.SENSITIVE:
            pattern = re.compile(rf"({key}\s*[=:]\s*)[^\s,;]+", re.IGNORECASE)
            message = pattern.sub(r"\1[REDACTED]", message)
        record.msg = message
        record.args = ()
        return True


logging.basicConfig(level=logging.INFO)
logging.getLogger("uvicorn.access").disabled = True
logging.getLogger("httpx").setLevel(logging.WARNING)
logger = logging.getLogger("weathergpt")
logger.addFilter(RedactingFilter())
