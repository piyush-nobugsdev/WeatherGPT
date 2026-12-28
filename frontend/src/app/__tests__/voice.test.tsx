import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";

describe("WeatherGPT Voice UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a clear message when microphone permission is denied and typing still works", async () => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValue(
          Object.assign(new Error("Permission denied"), { name: "NotAllowedError" }),
        ),
      },
    });
    Object.defineProperty(globalThis, "MediaRecorder", {
      configurable: true,
      value: vi.fn(),
    });

    render(<Home />);
    fireEvent.click(screen.getByRole("button", { name: "Record voice question" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Microphone permission was denied. Allow mic access or type your question.",
    );

    const input = screen.getByLabelText("Ask a weather question");
    fireEvent.change(input, { target: { value: "Weather in Mysuru?" } });
    expect(input).toHaveValue("Weather in Mysuru?");
  });

  it("records audio, auto-stops at 25s limit, and handles Sarvam STT success and failure", async () => {
    vi.useFakeTimers();
    let recorderStarted = false;

    class MockMediaRecorder {
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;

      start() {
        this.state = "recording";
        recorderStarted = true;
      }

      stop() {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob(["audio"], { type: "audio/webm" }) });
        void this.onstop?.();
      }
    }

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: vi.fn() }],
        }),
      },
    });
    Object.defineProperty(globalThis, "MediaRecorder", {
      configurable: true,
      value: MockMediaRecorder,
    });

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ text: "Will it rain in Mysuru?", language: "en" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(<Home />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Record voice question" }));
    });
    expect(recorderStarted).toBe(true);

    // Advance 25 seconds to trigger auto-stop
    await act(async () => {
      vi.advanceTimersByTime(25_000);
    });
    vi.useRealTimers();

    await waitFor(() => {
      expect(screen.getByLabelText("Ask a weather question")).toHaveValue(
        "Will it rain in Mysuru?",
      );
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Recording stopped at the 25-second limit.",
    );

    // Now test Sarvam STT failure without Web Speech API
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          request_id: "req-stt-fail",
          error: { code: "SPEECH_UNAVAILABLE", message: "No key" },
        }),
        { status: 503, headers: { "Content-Type": "application/json" } },
      ),
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Record voice question" }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Stop recording" }));
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Voice transcription is unavailable right now. You can still type your question.",
    );
  });

  it("toggles auto-speak and handles speaker button TTS playback and failure", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            request_id: "req-1",
            answer: "Mysuru is 24°C.",
            language: "en",
            resolved_location: {
              name: "Mysuru",
              latitude: 12.3,
              longitude: 76.6,
              timezone: "Asia/Kolkata",
            },
            intent: "current_weather",
            period: { start: "2026-12-28", end: "2026-12-28", label: "Current" },
            weather: { current: null, hourly: [], daily: [] },
            sources: [{ name: "Open-Meteo", url: "https://open-meteo.com/", retrieved_at: "2026-12-28T00:00:00Z" }],
            limitations: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            request_id: "req-tts-fail",
            error: { code: "SPEECH_UNAVAILABLE", message: "No key" },
          }),
          { status: 503, headers: { "Content-Type": "application/json" } },
        ),
      );

    render(<Home />);
    const autoSpeakBtn = screen.getByRole("button", { name: "Auto-speak: Off" });
    expect(autoSpeakBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(autoSpeakBtn);
    expect(autoSpeakBtn).toHaveTextContent("Auto-speak: On");
    fireEvent.click(autoSpeakBtn);

    fireEvent.change(screen.getByLabelText("Ask a weather question"), {
      target: { value: "Weather in Mysuru?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    expect(await screen.findByText("Mysuru is 24°C.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Listen to answer" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Voice playback is unavailable right now.",
    );
  });
});
