"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Chat } from "@/components/Chat";
import { Composer } from "@/components/Composer";
import { LanguageSelect } from "@/components/LanguageSelect";
import { LocationPicker } from "@/components/LocationPicker";
import { WeatherCard } from "@/components/WeatherCard";
import { useChat } from "@/hooks/useChat";
import { useRecorder } from "@/hooks/useRecorder";
import { useSpeech } from "@/hooks/useSpeech";
import { translations } from "@/i18n/translations";
import {
  ChatResponse,
  LanguageCode,
  LocationCandidate,
  SelectedLocation,
} from "@/lib/weather-api";

const LANG_STORAGE_KEY = "weathergpt-lang";
const THEME_STORAGE_KEY = "weathergpt-theme";
const PREFS_EVENT = "weathergpt-prefs-change";

function subscribePrefs(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(PREFS_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(PREFS_EVENT, callback);
  };
}

function getLangSnapshot(): LanguageCode {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === "en" || saved === "hi" || saved === "kn" || saved === "te") {
      return saved;
    }
  } catch {
    // Ignore storage failures
  }
  return "en";
}

function getThemeSnapshot(): "light" | "dark" {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") {
      return saved;
    }
  } catch {
    // Ignore storage failures
  }
  return "light";
}

export default function Home() {
  const language = useSyncExternalStore<LanguageCode>(
    subscribePrefs,
    getLangSnapshot,
    () => "en",
  );
  const theme = useSyncExternalStore<"light" | "dark">(
    subscribePrefs,
    getThemeSnapshot,
    () => "light",
  );
  const [places, setPlaces] = useState<LocationCandidate[]>([]);
  const [selectedLocation, setSelectedLocation] =
    useState<SelectedLocation | null>(null);
  const [locationMessage, setLocationMessage] = useState("");
  const [autoSpeak, setAutoSpeak] = useState(false);

  const transcriptEnd = useRef<HTMLDivElement>(null);
  const messageInput = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const handleLanguageChange = useCallback((nextLang: LanguageCode) => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, nextLang);
      window.dispatchEvent(new Event(PREFS_EVENT));
    } catch {
      // Ignore storage failures
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const next = theme === "light" ? "dark" : "light";
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
      window.dispatchEvent(new Event(PREFS_EVENT));
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  const t = translations[language];
  const { speakingId, speechError, speak } = useSpeech();

  const handleAmbiguousCandidates = useCallback(
    (candidates: LocationCandidate[]) => {
      setPlaces(candidates);
      setLocationMessage(t.ambiguousPrompt);
    },
    [t.ambiguousPrompt],
  );

  const focusInput = useCallback(() => {
    messageInput.current?.focus();
  }, []);

  const handleAssistantResponse = useCallback(
    (response: ChatResponse) => {
      if (autoSpeak) {
        void speak(response.request_id, response.answer, response.language ?? language);
      }
    },
    [autoSpeak, language, speak],
  );

  const {
    draft,
    setDraft,
    messages,
    sending,
    chatError,
    setChatError,
    submitMessage,
    sendSuggestion,
    latestResponse,
  } = useChat({
    language,
    selectedLocation,
    t,
    onAmbiguousCandidates: handleAmbiguousCandidates,
    onAfterSend: focusInput,
    onAssistantResponse: handleAssistantResponse,
  });

  const handleTranscript = useCallback(
    (text: string) => {
      setDraft((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
      setChatError("");
      messageInput.current?.focus();
    },
    [setChatError, setDraft],
  );

  const { recording, transcribing, micError, toggleRecording } = useRecorder(
    language,
    handleTranscript,
  );

  useEffect(() => {
    transcriptEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  return (
    <main className="app-shell">
      <a className="skip-link" href="#weather-chat">
        {t.skipToChat}
      </a>
      <header className="topbar">
        <Link className="brand" href="/" aria-label="WeatherGPT home">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <span className="brand-name">weathergpt</span>
        </Link>
        <div className="topbar-right">
          <LanguageSelect
            language={language}
            onChange={handleLanguageChange}
            label={t.languageLabel}
          />
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-pressed={theme === "dark"}
            aria-label={theme === "dark" ? t.themeLight : t.themeDark}
          >
            {theme === "dark" ? t.themeLight : t.themeDark}
          </button>
          <span className="provider-pill">
            <span className="provider-dot" />
            {t.forecastsBy} WeatherGPT
          </span>
        </div>
      </header>

      <section className="intro">
        <div className="eyebrow">
          <span className="eyebrow-line" />
          {t.eyebrow}
        </div>
        <h1>
          {t.heroTitleTop}
          <br />
          <span>{t.heroTitleBottom}</span>
        </h1>
        <p>{t.heroSubtitle}</p>
      </section>

      <section className="dashboard" aria-label="Weather chatbot">
        <section
          id="weather-chat"
          className="chat-card"
          aria-labelledby="chat-heading"
        >
          <Chat
            t={t}
            messages={messages}
            sending={sending}
            autoSpeak={autoSpeak}
            onToggleAutoSpeak={() => setAutoSpeak((prev) => !prev)}
            speakingId={speakingId}
            onSpeak={(id, text, lang) => void speak(id, text, lang)}
            language={language}
            onSuggestion={sendSuggestion}
            transcriptEnd={transcriptEnd}
          />

          {(chatError || micError || speechError) && (
            <div className="inline-error" role="alert">
              <span aria-hidden="true">!</span>
              {chatError || micError || speechError}
            </div>
          )}

          <Composer
            t={t}
            draft={draft}
            onDraftChange={setDraft}
            onSubmit={submitMessage}
            sending={sending}
            recording={recording}
            transcribing={transcribing}
            onToggleRecording={toggleRecording}
            messageInput={messageInput}
          />
        </section>

        <aside className="side-column" aria-label="Location and forecast">
          <LocationPicker
            t={t}
            selectedLocation={selectedLocation}
            onSelectLocation={setSelectedLocation}
            places={places}
            setPlaces={setPlaces}
            locationMessage={locationMessage}
            setLocationMessage={setLocationMessage}
          />

          <WeatherCard
            t={t}
            latestResponse={latestResponse}
            selectedLocation={selectedLocation}
          />

          <div className="privacy-note">
            <LockIcon />
            <span>{t.privacyNote}</span>
          </div>
        </aside>
      </section>

      <footer className="page-footer">
        <span>{t.footerLeft}</span>
        <span>{t.footerRight}</span>
      </footer>
    </main>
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
