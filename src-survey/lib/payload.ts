import type { SurveyPayload } from "../types";

export function readPayload(): SurveyPayload | null {
  const el = document.getElementById("survey-config");
  if (!el) return null;
  const text = (el.textContent ?? "").trim();
  // Неинъецированный бандл содержит плейсхолдер — это серверный режим (Этап 2)
  if (text === "" || text.startsWith("__")) return null;
  try {
    const parsed = JSON.parse(text) as SurveyPayload;
    if (!parsed || typeof parsed !== "object" || !parsed.config) return null;
    return parsed;
  } catch {
    return null;
  }
}   