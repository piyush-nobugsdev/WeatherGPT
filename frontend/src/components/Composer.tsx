"use client";

import { FormEvent, RefObject } from "react";
import { MicButton } from "@/components/MicButton";
import { TranslationDict } from "@/i18n/translations";

export function Composer({
  t,
  draft,
  onDraftChange,
  onSubmit,
  sending,
  recording,
  transcribing,
  onToggleRecording,
  messageInput,
}: {
  t: TranslationDict;
  draft: string;
  onDraftChange: (value: string) => void;
  onSubmit: (event?: FormEvent<HTMLFormElement>) => void;
  sending: boolean;
  recording: boolean;
  transcribing: boolean;
  onToggleRecording: () => void;
  messageInput: RefObject<HTMLTextAreaElement | null>;
}) {
  return (
    <form className="composer" onSubmit={onSubmit} aria-busy={sending}>
      <label className="sr-only" htmlFor="weather-question">
        {t.askLabel}
      </label>
      <textarea
        id="weather-question"
        ref={messageInput}
        value={draft}
        onChange={(event) => onDraftChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            onSubmit();
          }
        }}
        placeholder={t.askPlaceholder}
        rows={1}
        maxLength={1000}
      />
      <MicButton
        recording={recording}
        transcribing={transcribing}
        onClick={onToggleRecording}
        label={
          recording
            ? t.stopRecording
            : transcribing
              ? t.transcribingVoice
              : t.recordVoice
        }
      />
      <button
        className="send-button"
        type="submit"
        disabled={sending || !draft.trim()}
        aria-label={t.sendQuestion}
      >
        {sending ? <SpinnerIcon /> : <ArrowIcon />}
      </button>
      <div className="composer-hint">
        <span>{t.enterToSend}</span>
        <span>·</span>
        <span>{t.shiftEnterHint}</span>
      </div>
    </form>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 19V5m0 0-6 6m6-6 6 6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function SpinnerIcon() {
  return <span className="button-spinner" aria-hidden="true" />;
}
