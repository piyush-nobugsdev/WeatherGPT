export type LanguageCode = "en" | "hi" | "kn" | "te";

export type LocationCandidate = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  timezone: string | null;
  country_code: string | null;
  country: string | null;
  admin1: string | null;
  admin2: string | null;
};

export type SelectedLocation = {
  latitude: number;
  longitude: number;
  place_name: string | null;
  timezone: string | null;
  country: string | null;
  admin1: string | null;
  admin2: string | null;
};

export type WeatherRecord = {
  time: string;
  values: Record<string, number | string | null>;
  units: Record<string, string>;
};

export type ChatResponse = {
  request_id: string;
  answer: string;
  language?: LanguageCode;
  resolved_location: SelectedLocation & { name: string };
  intent:
    | "current_weather"
    | "weather_forecast"
    | "precipitation_forecast"
    | "general_weather_summary";
  period: {
    start: string;
    end: string;
    label: string;
  };
  weather: {
    current: WeatherRecord | null;
    hourly: WeatherRecord[];
    daily: WeatherRecord[];
  };
  sources: Array<{
    name: string;
    url: string;
    retrieved_at: string;
  }>;
  limitations: string[];
};

type ErrorResponse = {
  request_id: string;
  error: {
    code: string;
    message: string;
    candidates?: LocationCandidate[] | null;
  };
};

export class WeatherApiError extends Error {
  code: string;
  candidates: LocationCandidate[];

  constructor(code: string, message: string, candidates: LocationCandidate[] = []) {
    super(message);
    this.name = "WeatherApiError";
    this.code = code;
    this.candidates = candidates;
  }
}

const apiRoot =
  process.env.NEXT_PUBLIC_WEATHER_API_URL ?? "http://localhost:8000/api/v1";

export async function searchLocations(
  name: string,
  signal?: AbortSignal,
): Promise<LocationCandidate[]> {
  const params = new URLSearchParams({ name, count: "8" });
  const response = await fetch(`${apiRoot}/locations/search?${params}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  const body: unknown = await response.json();
  if (!response.ok) {
    throw readApiError(body, response.status);
  }
  if (
    typeof body !== "object" ||
    body === null ||
    !("results" in body) ||
    !Array.isArray(body.results)
  ) {
    throw new WeatherApiError(
      "INVALID_RESPONSE",
      "The location service returned an unexpected response.",
    );
  }
  return body.results as LocationCandidate[];
}

export async function sendChat(
  message: string,
  location: SelectedLocation | null,
  conversationContext: Array<{ role: "user" | "assistant"; content: string }>,
  language: LanguageCode = "en",
): Promise<ChatResponse> {
  const response = await fetch(`${apiRoot}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      message,
      location,
      language,
      conversation_context: conversationContext,
    }),
  });
  const body: unknown = await response.json();
  if (!response.ok) {
    throw readApiError(body, response.status);
  }
  return body as ChatResponse;
}

export async function transcribeAudio(
  audio: Blob,
  language: LanguageCode,
): Promise<{ text: string; language: LanguageCode }> {
  const formData = new FormData();
  formData.append("audio", audio, "recording.webm");
  formData.append("language", language);

  const response = await fetch(`${apiRoot}/speech/stt`, {
    method: "POST",
    headers: { Accept: "application/json" },
    body: formData,
  });
  const body: unknown = await response.json();
  if (!response.ok) {
    throw readApiError(body, response.status);
  }
  return body as { text: string; language: LanguageCode };
}

export async function synthesizeSpeech(
  text: string,
  language: LanguageCode,
): Promise<Blob> {
  const response = await fetch(`${apiRoot}/speech/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
  });
  if (!response.ok) {
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      // Non-JSON error body
    }
    throw readApiError(body, response.status);
  }
  return response.blob();
}

function readApiError(body: unknown, status: number): WeatherApiError {
  if (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof body.error === "object" &&
    body.error !== null &&
    "message" in body.error
  ) {
    const error = body.error as ErrorResponse["error"];
    return new WeatherApiError(
      error.code,
      error.message,
      error.candidates ?? [],
    );
  }
  return new WeatherApiError(
    "REQUEST_FAILED",
    `The weather service returned an unexpected error (${status}).`,
  );
}
