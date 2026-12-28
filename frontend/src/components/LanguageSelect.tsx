"use client";

import { LANGUAGE_OPTIONS } from "@/i18n/translations";
import { LanguageCode } from "@/lib/weather-api";

export function LanguageSelect({
  language,
  onChange,
  label,
}: {
  language: LanguageCode;
  onChange: (lang: LanguageCode) => void;
  label: string;
}) {
  return (
    <div className="language-select" role="group" aria-label={label}>
      {LANGUAGE_OPTIONS.map((option) => (
        <button
          key={option.code}
          type="button"
          className={`lang-pill${language === option.code ? " is-active" : ""}`}
          aria-pressed={language === option.code}
          onClick={() => onChange(option.code)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
