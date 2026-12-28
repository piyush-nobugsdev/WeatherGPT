"use client";

import { useEffect, useRef, useState } from "react";
import { TranslationDict } from "@/i18n/translations";
import {
  LocationCandidate,
  SelectedLocation,
  searchLocations,
} from "@/lib/weather-api";

export function LocationPicker({
  t,
  selectedLocation,
  onSelectLocation,
  places,
  setPlaces,
  locationMessage,
  setLocationMessage,
}: {
  t: TranslationDict;
  selectedLocation: SelectedLocation | null;
  onSelectLocation: (loc: SelectedLocation | null) => void;
  places: LocationCandidate[];
  setPlaces: (places: LocationCandidate[]) => void;
  locationMessage: string;
  setLocationMessage: (msg: string) => void;
}) {
  const [placeQuery, setPlaceQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [geolocating, setGeolocating] = useState(false);
  const placeInput = useRef<HTMLInputElement>(null);
  const placeResultsList = useRef<HTMLUListElement>(null);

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
          setLocationMessage(results.length === 0 ? t.noMatchingPlaces : "");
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
  }, [placeQuery, selectedLocation?.place_name, setLocationMessage, setPlaces, t.noMatchingPlaces]);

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
    onSelectLocation(place);
    setPlaceQuery(candidate.name);
    setPlaces([]);
    setLocationMessage("");
  }

  function useMyLocation() {
    setLocationMessage("");
    if (!navigator.geolocation) {
      setLocationMessage(t.geoUnavailable);
      return;
    }

    setGeolocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        onSelectLocation({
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
            ? t.geoDenied
            : error.code === error.TIMEOUT
              ? t.geoTimeout
              : t.geoFailed;
        setLocationMessage(message);
        setGeolocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  return (
    <section className="location-card" aria-labelledby="location-heading">
      <div className="section-kicker">{t.locationKicker}</div>
      <h2 id="location-heading">{t.locationHeading}</h2>
      <p className="location-description">{t.locationDescription}</p>

      <button
        className="location-button"
        onClick={useMyLocation}
        type="button"
        disabled={geolocating}
        aria-busy={geolocating}
      >
        <LocationPinIcon />
        {geolocating ? t.findingLocation : t.useMyLocation}
      </button>

      <div className="divider-label">
        <span />
        <small>{t.orSearchPlace}</small>
        <span />
      </div>

      <div className="search-wrap">
        <SearchGlassIcon />
        <label className="sr-only" htmlFor="place-search">
          {t.searchLabel}
        </label>
        <input
          id="place-search"
          ref={placeInput}
          role="combobox"
          aria-autocomplete="list"
          value={placeQuery}
          aria-expanded={places.length > 0}
          aria-controls="place-results-list"
          aria-busy={searching}
          onChange={(event) => {
            const nextQuery = event.target.value;
            setPlaceQuery(nextQuery);
            if (selectedLocation) onSelectLocation(null);
            if (nextQuery.trim().length < 2) {
              setPlaces([]);
              setSearching(false);
            }
            setLocationMessage("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && places.length > 0) {
              event.preventDefault();
              setPlaces([]);
            } else if (event.key === "ArrowDown" && places.length > 0) {
              event.preventDefault();
              const firstButton = placeResultsList.current?.querySelector(
                "button",
              ) as HTMLButtonElement | null;
              firstButton?.focus();
            }
          }}
          placeholder={t.searchPlaceholder}
          autoComplete="off"
        />
        {searching && <span className="search-spinner" aria-hidden="true" />}
      </div>

      {places.length > 0 && (
        <ul
          id="place-results-list"
          ref={placeResultsList}
          className="place-results"
          aria-label="Matching locations"
        >
          {places.map((place, index) => (
            <li key={place.id}>
              <button
                type="button"
                onClick={() => choosePlace(place)}
                onKeyDown={(event) => {
                  const buttons = Array.from(
                    placeResultsList.current?.querySelectorAll("button") ?? [],
                  ) as HTMLButtonElement[];
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    buttons[(index + 1) % buttons.length]?.focus();
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    if (index === 0) {
                      placeInput.current?.focus();
                    } else {
                      buttons[index - 1]?.focus();
                    }
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    setPlaces([]);
                    placeInput.current?.focus();
                  }
                }}
              >
                <span className="result-pin">
                  <LocationPinIcon />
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
                .join(" · ") || t.coordinatesSelected}
            </small>
          </span>
          <button
            type="button"
            onClick={() => {
              onSelectLocation(null);
              setPlaceQuery("");
              placeInput.current?.focus();
            }}
            aria-label={t.clearSelectedLocation}
          >
            ×
          </button>
        </div>
      )}
    </section>
  );
}

function LocationPinIcon() {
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

function SearchGlassIcon() {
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
