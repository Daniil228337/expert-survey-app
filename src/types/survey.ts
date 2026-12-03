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