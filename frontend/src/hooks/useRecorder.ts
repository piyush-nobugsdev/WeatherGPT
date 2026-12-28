"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LanguageCode, transcribeAudio } from "@/lib/weather-api";

export const MAX_RECORDING_MS = 25_000;

const BCP47_MAP: Record<LanguageCode, string> = {
  en: "en-IN",
  hi: "hi-IN",
  kn: "kn-IN",
  te: "te-IN",
};

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getWebSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function useRecorder(
  language: LanguageCode,
  onTranscript: (text: string) => void,
) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [micError, setMicError] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const timedOutRef = useRef(false);

  const cleanupStream = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
  }, []);

  useEffect(() => cleanupStream, [cleanupStream]);

  const tryWebSpeechFallback = useCallback((): boolean => {
    const Recognition = getWebSpeechRecognition();
    if (!Recognition) return false;
    try {
      const recognition = new Recognition();
      recognition.lang = BCP47_MAP[language];
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          onTranscript(transcript);
          setMicError("");
        }
        setRecording(false);
      };
      recognition.onerror = () => {
        setMicError(
          "Voice recognition failed. You can still type your question.",
        );
        setRecording(false);
      };
      recognition.onend = () => setRecording(false);
      setRecording(true);
      recognition.start();
      return true;
    } catch {
      return false;
    }
  }, [language, onTranscript]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setRecording(false);
  }, []);

  const startRecording = useCallback(async () => {
    setMicError("");
    timedOutRef.current = false;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      if (!tryWebSpeechFallback()) {
        setMicError(
          "Microphone recording isn't supported in this browser. Type your question instead.",
        );
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const wasTimedOut = timedOutRef.current;
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        cleanupStream();
        setRecording(false);

        if (blob.size === 0) {
          setMicError("No audio was captured. Please try again.");
          return;
        }

        setTranscribing(true);
        try {
          const result = await transcribeAudio(blob, language);
          if (result.text) {
            onTranscript(result.text);
          }
          if (wasTimedOut) {
            setMicError("Recording stopped at the 25-second limit.");
          }
        } catch {
          if (!tryWebSpeechFallback()) {
            setMicError(
              "Voice transcription is unavailable right now. You can still type your question.",
            );
          }
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setRecording(true);
      timerRef.current = window.setTimeout(() => {
        timedOutRef.current = true;
        if (recorder.state !== "inactive") {
          recorder.stop();
        }
      }, MAX_RECORDING_MS);
    } catch (error) {
      cleanupStream();
      const name = error instanceof Error ? error.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setMicError(
          "Microphone permission was denied. Allow mic access or type your question.",
        );
      } else {
        setMicError(
          "Could not access the microphone. Type your question instead.",
        );
      }
    }
  }, [cleanupStream, language, onTranscript, tryWebSpeechFallback]);

  const toggleRecording = useCallback(() => {
    if (recording) {
      stopRecording();
    } else {
      void startRecording();
    }
  }, [recording, startRecording, stopRecording]);

  return {
    recording,
    transcribing,
    micError,
    setMicError,
    toggleRecording,
    stopRecording,
  };
}
