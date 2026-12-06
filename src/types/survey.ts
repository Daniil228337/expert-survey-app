/* Зеркало типов бэкенда (домен: Rust, serde camelCase). Правило X10. */

export interface SurveyObject {
  id: string; // UUID, НЕ позиция (X3)
  name: string;
  description: string;
  order: number;
}

export interface ScaleConfig {
  min: number;
  max: number;
  step: number;
  labels: Record<string, string>;
}

export interface SurveyConfig {
  name: string;
  description: string | null;
  method: string;
  objects: SurveyObject[];
  instructionText: string;
  scale: ScaleConfig | null;
  methodSpecific: Record<string, unknown>;
}

export type SurveyStatus = "draft" | "published" | "archived";

export interface Survey {
  id: string;
  name: string;
  description: string | null;
  methodId: string;
  config: SurveyConfig;
  configVersion: number;
  status: SurveyStatus;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface SurveySummary {
  id: string;
  name: string;
  methodId: string;
  status: SurveyStatus;
  objectsCount: number;
  responsesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DraftData {
  method: string;
  name: string;
  description: string;
  objects: SurveyObject[];
  instructionText: string;
  scale: ScaleConfig | null;
  methodSpecific: Record<string, unknown>;
  currentStep: number;
  surveyId: string | null;
}

export interface DraftRecord {
  id: string;
  draft: DraftData;
  updatedAt: string;
}

export interface SurveyStep {
  stepType: string;
  title: string;
}

export interface MethodDescriptor {
  id: string;
  displayName: string;
  description: string;
  inputType: string;
  complexity: string;
  comparisonsFormula: string;
  surveySteps: SurveyStep[];
  hasScale: boolean;
  hasHoldout: boolean;
}

export type ResponseStatus = "valid" | "excluded" | "replaced" | "invalid";
export type ResponseMode = "server" | "offline";
export type DuplicatePolicy = "ask" | "replace" | "skip";

export interface ResponseSummary {
  id: string;
  expertName: string;
  mode: ResponseMode;
  status: ResponseStatus;
  submittedAt: string;
  configVersion: number;
  durationSeconds: number | null;
}

export interface ImportFileError {
  file: string;
  reason: string;
}

export interface ImportFileWarning {
  file: string;
  message: string;
}

export interface ImportConflict {
  file: string;
  expertName: string;
  existingResponseId: string;
  existingSubmittedAt: string;
}

export interface ImportResult {
  imported: number;
  replaced: number;
  skipped: number;
  errors: ImportFileError[];
  warnings: ImportFileWarning[];
  conflicts: ImportConflict[];
}

/* ── Этап 2: локальный сервер (Б2 §10) ── */
export interface PublishInfo {
  url: string;
  port: number;
  token: string;
  localIps: string[];
  qrSvg: string;
}

export interface ServerStatus {
  active: boolean;
  surveyId: string | null;
  url: string | null;
  port: number | null;
}