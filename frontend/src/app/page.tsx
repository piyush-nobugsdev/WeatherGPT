"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChatResponse,
  LocationCandidate,
  SelectedLocation,
  WeatherApiError,
  WeatherRecord,
  searchLocations,
  sendChat,
} from "@/lib/weather-api";

type ChatEntry = {
  id: string;
  role: "user" | "assistant";
  content: string;
  response?: ChatResponse;
};

const suggestions = [
  "What's the weather right now?",
  "Will it rain this afternoon?",
  "What's the forecast tomorrow?",
];

const weatherDescriptions: Record<number, string> = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Rime fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Dense drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  80: "Rain showers",
  81: "Showers",
  82: "Heavy showers",
  95: "Thunderstorm",
};

export default function Home() {
  const [placeQuery, setPlaceQuery] = useState("");
  const [places, setPlaces] = useState<LocationCandidate[]>([]);
  const [selectedLocation, setSelectedLocation] =
    useState<SelectedLocation | null>(null);
  const [searching, setSearching] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const [geolocating, setGeolocating] = useState(false);
  const transcriptEnd = useRef<HTMLDivElement>(null);
  const messageInput = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const query = placeQuery.trim();
    if (query.length < 2 || selectedLocation?.place_name === query) {
      return;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      setSearching(true);
      searchLocations(query, controller.signal)
        .then((results) => {
          setPlaces(results);
          setLocationMessage(
            results.length === 0 ? "No matching places. Try adding a region." : "",
          );
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setPlaces([]);
          setLocationMessage(
            error instanceof Error
              ? error.message
              : "Location search is unavailable right now.",
          );
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 300);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [placeQuery, selectedLocation?.place_name]);

  useEffect(() => {
    transcriptEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  function choosePlace(candidate: LocationCandidate) {
    const place: SelectedLocation = {
      latitude: candidate.latitude,
      longitude: candidate.longitude,
      place_name: candidate.name,
      timezone: candidate.timezone,
      country: candidate.country,
      admin1: candidate.admin1,
      admin2: candidate.admin2,
    };
    setSelectedLocation(place);
    setPlaceQuery(candidate.name);
    setPlaces([]);
    setLocationMessage("");
  }

  function useMyLocation() {
    setLocationMessage("");
    if (!navigator.geolocation) {
      setLocationMessage(
        "Location isn't available in this browser. Search for a place instead.",
      );
      return;
    }

    setGeolocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setSelectedLocation({
          latitude: coords.latitude,
          longitude: coords.longitude,
          place_name: "My location",
          timezone: null,
          country: null,
          admin1: null,
          admin2: null,
        });
        setPlaceQuery("My location");
        setPlaces([]);
        setGeolocating(false);
      },
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Location permission was denied. Search for a city or town instead."
            : error.code === error.TIMEOUT
              ? "Location lookup timed out. Try again or search for a place."
              : "We couldn't access your location. Search for a place instead.";
        setLocationMessage(message);
        setGeolocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  async function submitMessage(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    if (!selectedLocation) {
      setChatError("Choose a place or use your current location first.");
      return;
    }

    const userEntry: ChatEntry = {
      id: crypto.randomUUID(),
      role: "user",
      content: message,
    };
    const context = messages
      .slice(-8)
      .map(({ role, content }) => ({ role, content }));
    setMessages((current) => [...current, userEntry]);
    setDraft("");
    setChatError("");
    setSending(true);

    try {
      const response = await sendChat(message, selectedLocation, context);
      setMessages((current) => [
        ...current,
        {
          id: response.request_id,
          role: "assistant",
          content: response.answer,
          response,
        },
      ]);
    } catch (error) {
      if (error instanceof WeatherApiError && error.candidates.length > 0) {
        setPlaces(error.candidates);
        setLocationMessage("Choose which place you meant, then ask again.");
      }
      setChatError(
        error instanceof Error
          ? error.message
          : "The weather request couldn't be completed.",
      );
    } finally {
      setSending(false);
      messageInput.current?.focus();
    }
  }

  function sendSuggestion(text: string) {
    setDraft(text);
    setChatError("");
    messageInput.current?.focus();
  }

  const latestResponse = [...messages]
    .reverse()
    .find((message) => message.response)?.response;
  const currentValues = latestResponse?.weather.current?.values;
  const currentUnits = latestResponse?.weather.current?.units;
  const conditionCode = currentValues?.weather_code;
  const condition =
    typeof conditionCode === "number"
      ? (weatherDescriptions[conditionCode] ?? "Weather conditions")
      : "Current conditions";
  const currentTemperature = currentValues?.temperature_2m;

  return (
    <main className="app-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Weatherwise home">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <span className="brand-name">weatherwise</span>
        </Link>
        <div className="topbar-right">
          <span className="provider-pill">
            <span className="provider-dot" />
            Forecasts by{" "}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>
          </span>
        </div>
      </header>

      <section className="intro">
        <div className="eyebrow">
          <span className="eyebrow-line" />
          WEATHER, IN BETTER FOCUS
        </div>
        <h1>
          A little more
          <br />
          <span>in tune with outside.</span>
        </h1>
        <p>
          Ask a question, pick a place, and get a forecast that tells you what
          the data actually says.
        </p>
      </section>

      <section className="dashboard" aria-label="Weather chatbot">
        <section className="chat-card">
          <div className="card-heading">
            <div>
              <div className="section-kicker">YOUR WEATHER ASSISTANT</div>
              <h2>What would you like to know?</h2>
            </div>
            <span className="status-badge">
              <span className="status-dot" />
              READY WHEN YOU ARE
            </span>
          </div>

          <div className="transcript" aria-live="polite">
            {messages.length === 0 ? (
              <div className="conversation-empty">
                <div className="welcome-icon" aria-hidden="true">
                  <SunCloudIcon />
                </div>
                <div>
                  <p className="welcome-title">Start with a question</p>
                  <p className="welcome-copy">
                    Try one of these, or ask in your own words.
                  </p>
                </div>
                <div className="suggestions">
                  {suggestions.map((suggestion) => (
                    <button
                      className="suggestion-chip"
                      key={suggestion}
                      onClick={() => sendSuggestion(suggestion)}
                      type="button"
                    >
                      {suggestion}
                      <ArrowUpRightIcon />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="message-list">
                {messages.map((message) => (
                  <article
                    className={`message message-${message.role}`}
                    key={message.id}
                  >
                    {message.role === "assistant" && (
                      <span className="assistant-avatar" aria-hidden="true">
                        <SunCloudIcon />
                      </span>
                    )}
                    <div className="message-body">
                      <div className="message-label">
                        {message.role === "assistant" ? "WEATHERWISE" : "YOU"}
                      </div>
                      <p>{message.content}</p>
                      {message.response && (
                        <div className="message-source">
                          <span className="provider-dot" />
                          Open-Meteo · {message.response.period.label}
                          {message.response.limitations.length > 0 && (
                            <span className="message-limitation">
                              {message.response.limitations.join(" ")}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
                {sending && (
                  <div className="typing-indicator" aria-label="Loading forecast">
                    <span />
                    <span />
                    <span />
                  </div>
                )}
                <div ref={transcriptEnd} />
              </div>
            )}
          </div>

          {chatError && (
            <div className="inline-error" role="alert">
              <span aria-hidden="true">!</span>
              {chatError}
            </div>
          )}

          <form className="composer" onSubmit={submitMessage}>
            <label className="sr-only" htmlFor="weather-question">
              Ask a weather question
            </label>
            <textarea
              id="weather-question"
              ref={messageInput}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void submitMessage();
                }
              }}
              placeholder="Ask about today, rain, or the week ahead..."
              rows={1}
              maxLength={1000}
            />
            <button
              className="send-button"
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Send question"
            >
              {sending ? <SpinnerIcon /> : <ArrowIcon />}
            </button>
            <div className="composer-hint">
              <span>Enter to send</span>
              <span>·</span>
              <span>Shift + Enter for a new line</span>
            </div>
          </form>
        </section>

        <aside className="side-column">
          <section className="location-card">
            <div className="section-kicker">MAKE IT YOURS</div>
            <h2>Choose your place</h2>
            <p className="location-description">
              Forecasts are based on a place you choose or your device location.
            </p>

            <button
              className="location-button"
              onClick={useMyLocation}
              type="button"
              disabled={geolocating}
            >
              <LocationIcon />
              {geolocating ? "Finding your location..." : "Use my location"}
            </button>

            <div className="divider-label">
              <span />
              <small>OR SEARCH A PLACE</small>
              <span />
            </div>

            <div className="search-wrap">
              <SearchIcon />
              <label className="sr-only" htmlFor="place-search">
                Search for a city, town, or place
              </label>
              <input
                id="place-search"
                value={placeQuery}
                onChange={(event) => {
                  const nextQuery = event.target.value;
                  setPlaceQuery(nextQuery);
                  if (selectedLocation) setSelectedLocation(null);
                  if (nextQuery.trim().length < 2) {
                    setPlaces([]);
                    setSearching(false);
                  }
                  setLocationMessage("");
                }}
                placeholder="City, town, or place"
                autoComplete="off"
              />
              {searching && <span className="search-spinner" />}
            </div>

            {places.length > 0 && (
              <ul className="place-results" aria-label="Matching locations">
                {places.map((place) => (
                  <li key={place.id}>
                    <button type="button" onClick={() => choosePlace(place)}>
                      <span className="result-pin">
                        <LocationIcon />
                      </span>
                      <span className="result-copy">
                        <strong>{place.name}</strong>
                        <small>
                          {[place.admin1, place.country].filter(Boolean).join(", ")}
                        </small>
                      </span>
                      <ArrowUpRightIcon />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {locationMessage && (
              <p className="location-message" role="status">
                {locationMessage}
              </p>
            )}

            {selectedLocation && (
              <div className="selected-place">
                <span className="selected-check" aria-hidden="true">
                  <CheckIcon />
                </span>
                <span>
                  <strong>{selectedLocation.place_name}</strong>
                  <small>
                    {[
                      selectedLocation.admin1,
                      selectedLocation.country,
                      selectedLocation.timezone,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Coordinates selected"}
                  </small>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedLocation(null);
                    setPlaceQuery("");
                  }}
                  aria-label="Clear selected location"
                >
                  ×
                </button>
              </div>
            )}
          </section>

          <section className="forecast-card">
            <div className="forecast-topline">
              <div>
                <div className="section-kicker">A QUICK LOOK</div>
                <h2>{latestResponse?.resolved_location.name ?? "Your forecast"}</h2>
              </div>
              <div className="sun-orbit" aria-hidden="true">
                <span className="sun-core" />
                <span className="sun-ray ray-one" />
                <span className="sun-ray ray-two" />
                <span className="sun-ray ray-three" />
                <span className="sun-ray ray-four" />
              </div>
            </div>

            {currentValues ? (
              <>
                <div className="current-condition">
                  <div className="temperature">
                    {currentTemperature ?? "—"}
                    <span>{currentUnits?.temperature_2m ?? "°C"}</span>
                  </div>
                  <div className="condition-copy">
                    <strong>{condition}</strong>
                    <span>Current model conditions</span>
                  </div>
                </div>
                <div className="metric-grid">
                  <Metric
                    label="FEELS LIKE"
                    value={currentValues.apparent_temperature}
                    unit={currentUnits?.apparent_temperature}
                  />
                  <Metric
                    label="HUMIDITY"
                    value={currentValues.relative_humidity_2m}
                    unit={currentUnits?.relative_humidity_2m}
                  />
                  <Metric
                    label="WIND"
                    value={currentValues.wind_speed_10m}
                    unit={currentUnits?.wind_speed_10m}
                  />
                  <Metric
                    label="PRECIPITATION"
                    value={currentValues.precipitation}
                    unit={currentUnits?.precipitation}
                  />
                </div>
                {latestResponse?.weather.daily &&
                  latestResponse.weather.daily.length > 0 && (
                    <div className="daily-preview">
                      <div className="daily-heading">COMING UP</div>
                      {latestResponse.weather.daily.slice(0, 3).map((record) => (
                        <DailyRow key={record.time} record={record} />
                      ))}
                    </div>
                  )}
                <p className="forecast-note">
                  Model-based forecast from Open-Meteo. Not an official weather
                  warning.
                </p>
              </>
            ) : (
              <div className="forecast-empty">
                <div className="empty-cloud" aria-hidden="true">
                  <SunCloudIcon />
                </div>
                <strong>
                  {selectedLocation ? "Ready for your first forecast" : "A forecast, your way"}
                </strong>
                <p>
                  {selectedLocation
                    ? "Ask a question to see conditions and the days ahead."
                    : "Choose a location, then ask what you’d like to know."}
                </p>
              </div>
            )}
          </section>

          <div className="privacy-note">
            <LockIcon />
            <span>Your precise location is not saved.</span>
          </div>
        </aside>
      </section>

      <footer className="page-footer">
        <span>Weatherwise · V1 preview</span>
        <span>Weather data by Open-Meteo</span>
      </footer>
    </main>
  );
}

function Metric({
  label,
  value,
  unit,
}: {
  label: string;
  value: number | string | null | undefined;
  unit: string | undefined;
}) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>
        {value ?? "—"}
        {value !== null && value !== undefined && unit ? (
          <small>{unit}</small>
        ) : null}
      </strong>
    </div>
  );
}

function DailyRow({ record }: { record: WeatherRecord }) {
  const values = record.values;
  const code = values.weather_code;
  const condition =
    typeof code === "number"
      ? (weatherDescriptions[code] ?? "Forecast")
      : "Forecast";
  const time = new Date(`${record.time}T12:00:00Z`);
  const dayLabel = time.toLocaleDateString("en", {
    weekday: "short",
    timeZone: "UTC",
  });
  const low = values.temperature_2m_min;
  const high = values.temperature_2m_max;
  return (
    <div className="daily-row">
      <span className="daily-day">{dayLabel}</span>
      <span className="daily-condition">{condition}</span>
      <span className="daily-temperatures">
        {low ?? "—"}° <b>{high ?? "—"}°</b>
      </span>
    </div>
  );
}

function SunCloudIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="29" cy="17" r="8" stroke="currentColor" strokeWidth="2.4" />
      <path
        d="M29 4v3m0 20v3m13-13h-3M19 17h-3m22.2-9.2-2.1 2.1m-14.2 14.2-2.1 2.1m20.5 0-2.1-2.1m-14.2-14.2-2.1-2.1"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2.4"
      />
      <path
        d="M13 37h22a7 7 0 0 0 .2-14A11 11 0 0 0 14 26a5.5 5.5 0 0 0-1 11Z"
        fill="currentColor"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 19V5m0 0-6 6m6-6 6 6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function ArrowUpRightIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M5.5 14.5 14 6m0 0H6m8 0v8"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function LocationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M19 10.2c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <circle cx="12" cy="10" r="2.3" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="m16 16 4 4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="m3.5 8.2 3 3 6-6.4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect
        x="4.5"
        y="8.5"
        width="11"
        height="8"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M7 8V5.8a3 3 0 0 1 6 0V8m-3 4v1.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function SpinnerIcon() {
  return <span className="button-spinner" aria-hidden="true" />;
}
