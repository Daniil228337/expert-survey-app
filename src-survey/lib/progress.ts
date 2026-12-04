import type { ProgressState } from "../types";

const keyFor = (surveyId: string) => `survey_progress_${surveyId}`;

export function loadProgress(surveyId: string): ProgressState | null {
  try {
    const raw = localStorage.getItem(keyFor(surveyId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ProgressState;
    if (typeof parsed?.expertName !== "string" || !Array.isArray(parsed.ranking)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveProgress(surveyId: string, state: ProgressState): void {
  try {
    localStorage.setItem(keyFor(surveyId), JSON.stringify(state));
  } catch {
    // Приватный режим или file:// с запретом хранилища — прогресс не сохраняем
  }
}

export function clearProgress(surveyId: string): void {
  try {
    localStorage.removeItem(keyFor(surveyId));
  } catch {
    // ignore
  }
}