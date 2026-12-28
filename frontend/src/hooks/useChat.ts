"use client";

import { FormEvent, useCallback, useState } from "react";
import { TranslationDict } from "@/i18n/translations";
import {
  ChatResponse,
  LanguageCode,
  LocationCandidate,
  SelectedLocation,
  WeatherApiError,
  sendChat,
} from "@/lib/weather-api";

export type ChatEntry = {
  id: string;
  role: "user" | "assistant";
  content: string;
  response?: ChatResponse;
};

export function useChat({
  language,
  selectedLocation,
  t,
  onAmbiguousCandidates,
  onAfterSend,
  onAssistantResponse,
}: {
  language: LanguageCode;
  selectedLocation: SelectedLocation | null;
  t: TranslationDict;
  onAmbiguousCandidates: (candidates: LocationCandidate[]) => void;
  onAfterSend: () => void;
  onAssistantResponse: (response: ChatResponse) => void;
}) {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState("");

  const submitMessage = useCallback(
    async (event?: FormEvent<HTMLFormElement>) => {
      event?.preventDefault();
      const message = draft.trim();
      if (!message || sending) return;

      const hasPlaceInMessage =
        /\b(?:in|for|at)\s+[A-Za-z]{2,}/i.test(message) ||
        /[\u0900-\u097F\u0C80-\u0CFF\u0C00-\u0C7F]/.test(message);
      if (!selectedLocation && !hasPlaceInMessage) {
        setChatError(t.choosePlaceFirst);
        return;
      }

      const userEntry: ChatEntry = {
        id: crypto.randomUUID(),
        role: "user",
        content: message,
      };
      const context = messages
        .slice(-8)
        .map(({ role, content }) => ({ role, content }));

      setMessages((current) => [...current, userEntry]);
      setDraft("");
      setChatError("");
      setSending(true);

      try {
        const response = await sendChat(
          message,
          selectedLocation,
          context,
          language,
        );
        setMessages((current) => [
          ...current,
          {
            id: response.request_id,
            role: "assistant",
            content: response.answer,
            response,
          },
        ]);
        onAssistantResponse(response);
      } catch (error) {
        if (error instanceof WeatherApiError && error.candidates.length > 0) {
          onAmbiguousCandidates(error.candidates);
        }
        setChatError(
          error instanceof Error
            ? error.message
            : "The weather request couldn't be completed.",
        );
      } finally {
        setSending(false);
        onAfterSend();
      }
    },
    [
      draft,
      language,
      messages,
      onAfterSend,
      onAmbiguousCandidates,
      onAssistantResponse,
      selectedLocation,
      sending,
      t.choosePlaceFirst,
    ],
  );

  const sendSuggestion = useCallback(
    (text: string) => {
      setDraft(text);
      setChatError("");
      onAfterSend();
    },
    [onAfterSend],
  );

  const latestResponse = [...messages]
    .reverse()
    .find((message) => message.response)?.response;

  return {
    draft,
    setDraft,
    messages,
    sending,
    chatError,
    setChatError,
    submitMessage,
    sendSuggestion,
    latestResponse,
  };
}
