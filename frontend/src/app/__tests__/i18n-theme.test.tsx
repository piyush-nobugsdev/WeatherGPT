import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";

describe("WeatherGPT Multilingual, Theme, and Extended WeatherCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    document.documentElement.dataset.theme = "";
  });

  it("translates UI across EN, Hindi, Kannada, and Telugu and persists selection", () => {
    render(<Home />);

    fireEvent.click(screen.getByRole("button", { name: "हिन्दी" }));
    expect(
      screen.getByRole("heading", { name: "आप क्या जानना चाहते हैं?" }),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem("weathergpt-lang")).toBe("hi");

    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));
    expect(
      screen.getByRole("heading", { name: "ನೀವು ಏನು ತಿಳಿಯಲು ಬಯಸುತ್ತೀರಿ?" }),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem("weathergpt-lang")).toBe("kn");

    fireEvent.click(screen.getByRole("button", { name: "తెలుగు" }));
    expect(
      screen.getByRole("heading", { name: "మీరు ఏమి తెలుసుకోవాలనుకుంటున్నారు?" }),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem("weathergpt-lang")).toBe("te");

    fireEvent.click(screen.getByRole("button", { name: "EN" }));
    expect(
      screen.getByRole("heading", { name: "What would you like to know?" }),
    ).toBeInTheDocument();
  });

  it("toggles dark mode and persists theme", () => {
    render(<Home />);
    const toggle = screen.getByRole("button", { name: "Dark" });
    fireEvent.click(toggle);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem("weathergpt-theme")).toBe("dark");

    fireEvent.click(screen.getByRole("button", { name: "Light" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem("weathergpt-theme")).toBe("light");
  });

  it("renders 24-hour strip, 7-day forecast, UV, sunrise, and sunset", async () => {
    const daily = Array.from({ length: 7 }, (_, i) => ({
      time: `2026-12-${String(21 + i).padStart(2, "0")}`,
      values: {
        weather_code: 1,
        temperature_2m_min: 16 + i,
        temperature_2m_max: 27 + i,
        uv_index_max: 6.5,
        sunrise: "2026-12-28T06:40",
        sunset: "2026-12-28T18:02",
      },
      units: { temperature_2m_min: "°C", temperature_2m_max: "°C" },
    }));
    const hourly = Array.from({ length: 24 }, (_, i) => ({
      time: `2026-12-28T${String(i).padStart(2, "0")}:00`,
      values: { temperature_2m: 20 + (i % 5), weather_code: 0 },
      units: { temperature_2m: "°C" },
    }));

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          request_id: "req-full",
          answer: "Bengaluru is 22°C.",
          language: "en",
          resolved_location: {
            name: "Bengaluru",
            latitude: 12.97,
            longitude: 77.59,
            timezone: "Asia/Kolkata",
          },
          intent: "weather_forecast",
          period: { start: "2026-12-28", end: "2027-01-03", label: "This week" },
          weather: {
            current: {
              time: "2026-12-28T10:00",
              values: {
                temperature_2m: 22,
                apparent_temperature: 22,
                relative_humidity_2m: 55,
                wind_speed_10m: 10,
                precipitation: 0,
                weather_code: 1,
              },
              units: {
                temperature_2m: "°C",
                apparent_temperature: "°C",
                relative_humidity_2m: "%",
                wind_speed_10m: "km/h",
                precipitation: "mm",
              },
            },
            hourly,
            daily,
          },
          sources: [
            {
              name: "Open-Meteo",
              url: "https://open-meteo.com/",
              retrieved_at: "2026-12-28T00:00:00Z",
            },
          ],
          limitations: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<Home />);
    fireEvent.change(screen.getByLabelText("Ask a weather question"), {
      target: { value: "Weather in Bengaluru this week?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    expect(await screen.findByText("NEXT 24 HOURS")).toBeInTheDocument();
    expect(screen.getByText("7-DAY FORECAST")).toBeInTheDocument();
    expect(screen.getByText("06:40")).toBeInTheDocument();
    expect(screen.getByText("18:02")).toBeInTheDocument();
    expect(screen.getByText("6.5")).toBeInTheDocument();
  });
});
