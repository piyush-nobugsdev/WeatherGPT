"use client";

export function MicButton({
  recording,
  transcribing,
  onClick,
  label,
}: {
  recording: boolean;
  transcribing: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      className={`mic-button${recording ? " is-recording" : ""}`}
      onClick={onClick}
      disabled={transcribing}
      aria-pressed={recording}
      aria-label={label}
      title={label}
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect
          x="9"
          y="3"
          width="6"
          height="11"
          rx="3"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3m-3.5 0h7"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.8"
        />
      </svg>
    </button>
  );
}
