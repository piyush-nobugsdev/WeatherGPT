"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LanguageCode, synthesizeSpeech } from "@/lib/weather-api";

const BCP47_MAP: Record<LanguageCode, string> = {
  en: "en-IN",
  hi: "hi-IN",
  kn: "kn-IN",
  te: "te-IN",
};

export function useSpeech() {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }, []);

  useEffect(() => stop, [stop]);

  const speak = useCallback(
    async (id: string, text: string, language: LanguageCode) => {
      if (speakingId === id) {
        stop();
        return;
      }

      stop();
      setSpeechError("");
      setSpeakingId(id);

      try {
        const blob = await synthesizeSpeech(text, language);
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => stop();
        audio.onerror = () => {
          stop();
          setSpeechError("Could not play audio.");
        };
        await audio.play();
        return;
      } catch {
        // Fallback to browser Web Speech synthesis if available
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          try {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = BCP47_MAP[language];
            utterance.onend = () => setSpeakingId(null);
            utterance.onerror = () => {
              setSpeakingId(null);
              setSpeechError("Voice playback is unavailable right now.");
            };
            window.speechSynthesis.speak(utterance);
            return;
          } catch {
            // Fall through to error message
          }
        }
        setSpeakingId(null);
        setSpeechError("Voice playback is unavailable right now.");
      }
    },
    [speakingId, stop],
  );

  return { speakingId, speechError, speak, stop };
}
