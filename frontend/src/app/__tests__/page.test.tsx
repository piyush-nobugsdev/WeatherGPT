import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";

const bengaluruCandidate = {
  id: 1277333,
  name: "Bengaluru",
  latitude: 12.97194,
  longitude: 77.59369,
  timezone: "Asia/Kolkata",
  country_code: "IN",
  country: "India",
  admin1: "Karnataka",
  admin2: "Bengaluru Urban",
};

const mysuruCandidate = {
  id: 1262321,
  name: "Mysuru",
  latitude: 12.29791,
  longitude: 76.63925,
  timezone: "Asia/Kolkata",
  country_code: "IN",
  country: "India",
  admin1: "Karnataka",
  admin2: "Mysuru",
};

function makeChatResponse(overrides: Record<string, unknown> = {}) {
  return {
    request_id: "req-123",
    answer: "Bengaluru is currently 21.6 °C with partly cloudy skies.",
    resolved_location: {
      name: "Bengaluru",
      country: "India",
      admin1: "Karnataka",
      admin2: "Bengaluru Urban",
      latitude: 12.97194,
      longitude: 77.59369,
      timezone: "Asia/Kolkata",
    },
    intent: "current_weather",
    period: {
      start: "2026-12-27T11:00:00+05:30",
      end: "2026-12-27T11:15:00+05:30",
      label: "Current conditions",
    },
    weather: {
      current: {
        time: "2026-12-27T11:00",
        values: {
          temperature_2m: 21.6,
          apparent_temperature: 21.2,
          relative_humidity_2m: 62,
          wind_speed_10m: 9.4,
          precipitation: 0,
          weather_code: 2,
        },
        units: {
          temperature_2m: "°C",
          apparent_temperature: "°C",
          relative_humidity_2m: "%",
          wind_speed_10m: "km/h",
          precipitation: "mm",
          weather_code: "wmo code",
        },
      },
      hourly: [],
      daily: [
        {
          time: "2026-12-27",
          values: {
            weather_code: 2,
            temperature_2m_min: 16.4,
            temperature_2m_max: 27.1,
          },
          units: {
            temperature_2m_min: "°C",
            temperature_2m_max: "°C",
          },
        },
      ],
    },
    sources: [
      {
        name: "Open-Meteo",
        url: "https://open-meteo.com/",
        retrieved_at: "2026-12-27T05:31:12Z",
      },
    ],
    limitations: [],
    ...overrides,
  };
}

function mockFetchSequence(
  handler: (url: string, init?: RequestInit) => Promise<Response>,
) {
  return vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    return handler(url, init);
  });
}

describe("WeatherGPT Home UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("searches for a place, supports keyboard navigation, selects and clears it", async () => {
    mockFetchSequence(async (url) => {
      if (url.includes("/locations/search")) {
        return new Response(JSON.stringify({ results: [bengaluruCandidate] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    render(<Home />);

    const searchInput = screen.getByLabelText("Search for a city, town, or place");
    fireEvent.change(searchInput, { target: { value: "Beng" } });

    const option = await screen.findByRole("button", { name: /Bengaluru/i });
    expect(option).toBeInTheDocument();

    fireEvent.keyDown(searchInput, { key: "ArrowDown" });
    expect(option).toHaveFocus();

    fireEvent.click(option);

    expect(
      screen.getByText(/Karnataka · India · Asia\/Kolkata/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("list", { name: "Matching locations" }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Clear selected location" }),
    );
    expect(searchInput).toHaveValue("");
    expect(searchInput).toHaveFocus();
  });

  it("shows empty state and error state during location search", async () => {
    const fetchMock = mockFetchSequence(async () => {
      return new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    render(<Home />);
    const searchInput = screen.getByLabelText("Search for a city, town, or place");
    fireEvent.change(searchInput, { target: { value: "Nowhereville" } });

    expect(
      await screen.findByText("No matching places. Try adding a region."),
    ).toBeInTheDocument();

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          request_id: "req-err",
          error: {
            code: "PROVIDER_UNAVAILABLE",
            message: "Location search is temporarily down.",
          },
        }),
        { status: 502, headers: { "Content-Type": "application/json" } },
      ),
    );

    fireEvent.change(searchInput, { target: { value: "London" } });
    expect(
      await screen.findByText("Location search is temporarily down."),
    ).toBeInTheDocument();
  });

  it("requires a location before sending chat, then sends chat and renders loading, answer, metrics, and precedence", async () => {
    let resolveChat!: (value: Response) => void;
    const chatBodies: Array<Record<string, unknown>> = [];

    mockFetchSequence(async (url, init) => {
      if (url.includes("/locations/search")) {
        return new Response(JSON.stringify({ results: [bengaluruCandidate] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/chat")) {
        chatBodies.push(JSON.parse(String(init?.body ?? "{}")));
        return new Promise<Response>((resolve) => {
          resolveChat = resolve;
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    render(<Home />);

    // Suggestion chip populates input
    fireEvent.click(
      screen.getByRole("button", { name: /What's the weather right now\?/i }),
    );
    const questionInput = screen.getByLabelText("Ask a weather question");
    expect(questionInput).toHaveValue("What's the weather right now?");

    // Submitting without location shows inline alert
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Choose a place or use your current location first.",
    );

    // Select Bengaluru
    fireEvent.change(
      screen.getByLabelText("Search for a city, town, or place"),
      { target: { value: "Beng" } },
    );
    fireEvent.click(await screen.findByRole("button", { name: /Bengaluru/i }));

    // Submit chat
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    expect(screen.getByLabelText("Loading forecast")).toBeInTheDocument();

    resolveChat(
      new Response(JSON.stringify(makeChatResponse()), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    expect(
      await screen.findByText(
        "Bengaluru is currently 21.6 °C with partly cloudy skies.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("21.6")).toBeInTheDocument();
    expect(screen.getAllByText("Partly cloudy").length).toBeGreaterThanOrEqual(1);

    // Explicit place in message takes precedence on backend; frontend sends selected location and renders backend resolved_location
    mockFetchSequence(async (url, init) => {
      if (url.includes("/chat")) {
        chatBodies.push(JSON.parse(String(init?.body ?? "{}")));
        return new Response(
          JSON.stringify(
            makeChatResponse({
              request_id: "req-456",
              answer: "Mysuru is currently 23.0 °C.",
              resolved_location: {
                name: "Mysuru",
                country: "India",
                admin1: "Karnataka",
                admin2: "Mysuru",
                latitude: 12.29791,
                longitude: 76.63925,
                timezone: "Asia/Kolkata",
              },
            }),
          ),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    fireEvent.change(questionInput, {
      target: { value: "What's the weather in Mysuru?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    expect(
      await screen.findByText("Mysuru is currently 23.0 °C."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Mysuru" }),
    ).toBeInTheDocument();
    expect(chatBodies[1].location).toMatchObject({ place_name: "Bengaluru" });
  });

  it("handles ambiguous location candidates and chat errors", async () => {
    mockFetchSequence(async (url) => {
      if (url.includes("/locations/search")) {
        return new Response(JSON.stringify({ results: [bengaluruCandidate] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({
          request_id: "req-ambig",
          error: {
            code: "LOCATION_AMBIGUOUS",
            message: "Multiple places match that name.",
            candidates: [bengaluruCandidate, mysuruCandidate],
          },
        }),
        { status: 409, headers: { "Content-Type": "application/json" } },
      );
    });

    render(<Home />);

    fireEvent.change(
      screen.getByLabelText("Search for a city, town, or place"),
      { target: { value: "Beng" } },
    );
    fireEvent.click(await screen.findByRole("button", { name: /Bengaluru/i }));

    fireEvent.change(screen.getByLabelText("Ask a weather question"), {
      target: { value: "Weather in Springfield?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Multiple places match that name.",
    );
    expect(
      screen.getByText("Choose which place you meant, then ask again."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Mysuru/i }),
    ).toBeInTheDocument();
  });

  it("handles geolocation success, denial, timeout, position error, and unavailable API", async () => {
    const originalGeo = navigator.geolocation;

    // 1. Unavailable geolocation API
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: undefined,
    });
    render(<Home />);
    fireEvent.click(screen.getByRole("button", { name: /Use my location/i }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Location isn't available in this browser. Search for a place instead.",
    );

    // 2. Permission denied
    const getCurrentPosition = vi.fn(
      (
        _success: PositionCallback,
        error?: PositionErrorCallback | null,
      ) => {
        error?.({
          code: 1,
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
          message: "Denied",
        } as GeolocationPositionError);
      },
    );
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition },
    });

    fireEvent.click(screen.getByRole("button", { name: /Use my location/i }));
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "Location permission was denied. Search for a city or town instead.",
      );
    });

    // 3. Timeout
    getCurrentPosition.mockImplementationOnce((_success, error) => {
      error?.({
        code: 3,
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
        message: "Timeout",
      } as GeolocationPositionError);
    });
    fireEvent.click(screen.getByRole("button", { name: /Use my location/i }));
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "Location lookup timed out. Try again or search for a place.",
      );
    });

    // 4. Generic / position unavailable
    getCurrentPosition.mockImplementationOnce((_success, error) => {
      error?.({
        code: 2,
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
        message: "Unavailable",
      } as GeolocationPositionError);
    });
    fireEvent.click(screen.getByRole("button", { name: /Use my location/i }));
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "We couldn't access your location. Search for a place instead.",
      );
    });

    // 5. Success
    getCurrentPosition.mockImplementationOnce((success) => {
      success({
        coords: {
          latitude: 12.97194,
          longitude: 77.59369,
          accuracy: 10,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      } as GeolocationPosition);
    });
    fireEvent.click(screen.getByRole("button", { name: /Use my location/i }));
    await waitFor(() => {
      expect(screen.getByText("Coordinates selected")).toBeInTheDocument();
    });

    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: originalGeo,
    });
  });
});
