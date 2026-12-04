import type { SurveyConfig } from "@/types/survey";

export type SurveyMode = "offline" | "server";

/** Данные, внедрённые в бандл при генерации офлайн-файла. */
export interface SurveyPayload {
  mode: SurveyMode;
  surveyId: string;
  configVersion: number;
  config: SurveyConfig;
}

/** Проводной формат ответа (Б2 §6.1). Ключи — snake_case. */
export interface ExpertResponseWire {
  schema_version: number;
  survey_uuid: string;
  method_id: string;
  config_version: number;
  expert: { name: string };
  submitted_at: string;
  judgments: { ranking: string[] };
  metadata: {
    mode: SurveyMode;
    user_agent: string;
    duration_seconds: number;
  };
}

export interface ProgressState {
  expertName: string;
  ranking: string[];
  step: number;
  startedAt: string;
}