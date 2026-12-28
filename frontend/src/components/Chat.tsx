"use client";

import { RefObject } from "react";
import { ChatEntry } from "@/hooks/useChat";
import { TranslationDict } from "@/i18n/translations";
import { LanguageCode } from "@/lib/weather-api";

export function Chat({
  t,
  messages,
  sending,
  autoSpeak,
  onToggleAutoSpeak,
  speakingId,
  onSpeak,
  language,
  onSuggestion,
  transcriptEnd,
}: {
  t: TranslationDict;
  messages: ChatEntry[];
  sending: boolean;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  speakingId: string | null;
  onSpeak: (id: string, text: string, language: LanguageCode) => void;
  language: LanguageCode;
  onSuggestion: (text: string) => void;
  transcriptEnd: RefObject<HTMLDivElement | null>;
}) {
  return (
    <>
      <div className="card-heading">
        <div>
          <div className="section-kicker">{t.chatKicker}</div>
          <h2 id="chat-heading">{t.chatHeading}</h2>
        </div>
        <div className="heading-actions">
          <button
            type="button"
            className={`autospeak-toggle${autoSpeak ? " is-active" : ""}`}
            aria-pressed={autoSpeak}
            onClick={onToggleAutoSpeak}
          >
            {autoSpeak ? t.autoSpeakOn : t.autoSpeakOff}
          </button>
          <span className="status-badge">
            <span className="status-dot" />
            {t.statusReady}
          </span>
        </div>
      </div>

      <div
        className="transcript"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Conversation transcript"
      >
        {messages.length === 0 ? (
          <div className="conversation-empty">
            <div className="welcome-icon" aria-hidden="true">
              <SunCloudIcon />
            </div>
            <div>
              <p className="welcome-title">{t.welcomeTitle}</p>
              <p className="welcome-copy">{t.welcomeCopy}</p>
            </div>
            <div className="suggestions">
              {t.suggestions.map((suggestion) => (
                <button
                  className="suggestion-chip"
                  key={suggestion}
                  onClick={() => onSuggestion(suggestion)}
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
                    {message.role === "assistant" ? t.assistantLabel : t.youLabel}
                  </div>
                  <p>{message.content}</p>
                  {message.role === "assistant" && (
                    <div className="message-source">
                      <span className="provider-dot" />
                      {message.response
                        ? `WeatherGPT · ${message.response.period.label}`
                        : "WeatherGPT"}
                      <button
                        type="button"
                        className="speaker-button"
                        onClick={() =>
                          onSpeak(
                            message.id,
                            message.content,
                            message.response?.language ?? language,
                          )
                        }
                        aria-label={
                          speakingId === message.id
                            ? "Stop speaking"
                            : "Listen to answer"
                        }
                      >
                        {speakingId === message.id ? t.stop : t.listen}
                      </button>
                      {message.response &&
                        message.response.limitations.length > 0 && (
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
              <div className="typing-indicator" aria-label={t.loadingForecast}>
                <span />
                <span />
                <span />
              </div>
            )}
            <div ref={transcriptEnd} />
          </div>
        )}
      </div>
    </>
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
