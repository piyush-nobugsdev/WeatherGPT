"use client";

import { TranslationDict } from "@/i18n/translations";
import {
  ChatResponse,
  SelectedLocation,
  WeatherRecord,
} from "@/lib/weather-api";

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

export function WeatherCard({
  t,
  latestResponse,
  selectedLocation,
}: {
  t: TranslationDict;
  latestResponse: ChatResponse | undefined;
  selectedLocation: SelectedLocation | null;
}) {
  const currentValues = latestResponse?.weather.current?.values;
  const currentUnits = latestResponse?.weather.current?.units;
  const conditionCode = currentValues?.weather_code;
  const condition =
    typeof conditionCode === "number"
      ? (weatherDescriptions[conditionCode] ?? "Weather conditions")
      : "Current conditions";
  const currentTemperature = currentValues?.temperature_2m;
  const todayDaily = latestResponse?.weather.daily?.[0]?.values;
  const uvMax = todayDaily?.uv_index_max;
  const sunrise = formatClock(todayDaily?.sunrise);
  const sunset = formatClock(todayDaily?.sunset);
  const hourly = latestResponse?.weather.hourly?.slice(0, 24) ?? [];
  const daily = latestResponse?.weather.daily?.slice(0, 7) ?? [];

  return (
    <section className="forecast-card" aria-labelledby="forecast-heading">
      <div className="forecast-topline">
        <div>
          <div className="section-kicker">{t.forecastKicker}</div>
          <h2 id="forecast-heading">
            {latestResponse?.resolved_location.name ?? t.yourForecast}
          </h2>
        </div>
        <div className="sun-orbit" aria-hidden="true">
          <WeatherConditionIcon
            code={typeof conditionCode === "number" ? conditionCode : 1}
          />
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
              <span>{t.currentModelConditions}</span>
            </div>
          </div>
          <div className="metric-grid">
            <Metric
              label={t.feelsLike}
              value={currentValues.apparent_temperature}
              unit={currentUnits?.apparent_temperature}
            />
            <Metric
              label={t.humidity}
              value={currentValues.relative_humidity_2m}
              unit={currentUnits?.relative_humidity_2m}
            />
            <Metric
              label={t.wind}
              value={currentValues.wind_speed_10m}
              unit={currentUnits?.wind_speed_10m}
            />
            <Metric
              label={t.precipitation}
              value={currentValues.precipitation}
              unit={currentUnits?.precipitation}
            />
            {uvMax !== undefined && uvMax !== null && (
              <Metric label={t.uvIndex} value={uvMax} unit="" />
            )}
            {sunrise && <Metric label={t.sunrise} value={sunrise} unit="" />}
            {sunset && <Metric label={t.sunset} value={sunset} unit="" />}
          </div>

          {hourly.length > 0 && (
            <div className="hourly-strip">
              <div className="daily-heading">{t.next24Hours}</div>
              <div className="hourly-scroll">
                {hourly.map((record) => (
                  <HourlyCell key={record.time} record={record} />
                ))}
              </div>
            </div>
          )}

          {daily.length > 0 && (
            <div className="daily-preview">
              <div className="daily-heading">{t.next7Days}</div>
              {daily.map((record) => (
                <DailyRow key={record.time} record={record} />
              ))}
            </div>
          )}
          <p className="forecast-note">{t.forecastNote}</p>
        </>
      ) : (
        <div className="forecast-empty">
          <div className="empty-cloud" aria-hidden="true">
            <WeatherConditionIcon code={2} />
          </div>
          <strong>
            {selectedLocation ? t.readyForForecast : t.forecastYourWay}
          </strong>
          <p>
            {selectedLocation ? t.askFirstForecast : t.chooseLocationPrompt}
          </p>
        </div>
      )}
    </section>
  );
}

function formatClock(raw: number | string | null | undefined): string | null {
  if (typeof raw !== "string" || !raw.includes("T")) return null;
  return raw.split("T")[1]?.slice(0, 5) ?? null;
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

function HourlyCell({ record }: { record: WeatherRecord }) {
  const hourLabel = record.time.includes("T")
    ? record.time.split("T")[1].slice(0, 5)
    : record.time;
  const temp = record.values.temperature_2m;
  const code = record.values.weather_code;
  return (
    <div className="hourly-cell">
      <span className="hourly-time">{hourLabel}</span>
      <span className="hourly-icon" aria-hidden="true">
        <WeatherConditionIcon code={typeof code === "number" ? code : 1} />
      </span>
      <strong className="hourly-temp">{temp ?? "—"}°</strong>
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
      <span className="daily-condition">
        <span className="daily-icon" aria-hidden="true">
          <WeatherConditionIcon code={typeof code === "number" ? code : 1} />
        </span>
        {condition}
      </span>
      <span className="daily-temperatures">
        {low ?? "—"}° <b>{high ?? "—"}°</b>
      </span>
    </div>
  );
}

export function WeatherConditionIcon({ code }: { code: number }) {
  if (code === 0 || code === 1) {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M12 2.5v2M12 19.5v2M4.5 12h-2M21.5 12h-2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.8"
        />
      </svg>
    );
  }
  if (code >= 51) {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M6.5 15h11a3.5 3.5 0 0 0 .3-7A5.2 5.2 0 0 0 7.6 9.5 2.8 2.8 0 0 0 6.5 15Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M9 18l-1 2.5M13 18l-1 2.5M17 18l-1 2.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.8"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 17h11a3.5 3.5 0 0 0 .3-7A5.2 5.2 0 0 0 7.6 11.5 2.8 2.8 0 0 0 6.5 17Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
