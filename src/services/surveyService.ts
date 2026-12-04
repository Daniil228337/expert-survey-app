import { call } from "@/services/tauri";
import type {
  DraftData,
  DraftRecord,
  MethodDescriptor,
  Survey,
  SurveyConfig,
  SurveySummary,
} from "@/types/survey";

/* Фронтенд вызывает бэкенд ТОЛЬКО через этот слой (Б8 §10.1). */

export const saveSurvey = (surveyId: string | null, config: SurveyConfig) =>
  call<string>("save_survey", { surveyId, config });

export const getSurvey = (id: string) => call<Survey>("get_survey", { id });

export const listSurveys = () => call<SurveySummary[]>("list_surveys");

export const deleteSurvey = (id: string) => call<void>("delete_survey", { id });

export const duplicateSurvey = (id: string) => call<string>("duplicate_survey", { id });

export const listMethods = () => call<MethodDescriptor[]>("list_methods");

export const saveDraft = (draft: DraftData) => call<string>("save_draft", { draft });

export const loadDraft = (surveyId: string | null) =>
  call<DraftRecord | null>("load_draft", { surveyId });

export const deleteDraft = (draftId: string) => call<void>("delete_draft", { draftId });

/* Кэш реестра методик: список не меняется во время работы приложения. */
let methodsCache: Promise<MethodDescriptor[]> | null = null;

export const listMethodsCached = (): Promise<MethodDescriptor[]> => {
  methodsCache ??= listMethods();
  return methodsCache;
};

export const generateOfflineHtml = (surveyId: string) =>
  call<string | null>("generate_offline_html", { surveyId });