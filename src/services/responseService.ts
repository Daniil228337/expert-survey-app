import { open } from "@tauri-apps/plugin-dialog";
import { call } from "@/services/tauri";
import type { DuplicatePolicy, ImportResult, ResponseSummary } from "@/types/survey";

export const listResponses = (surveyId: string) =>
  call<ResponseSummary[]>("list_responses", { surveyId });

export const deleteResponse = (id: string) => call<void>("delete_response", { id });

export const importResponses = (
  surveyId: string,
  filePaths: string[],
  duplicates: DuplicatePolicy
) => call<ImportResult>("import_responses", { surveyId, filePaths, duplicates });

/** Нативный выбор нескольких .json-файлов. Отмена → null. */
export async function pickResponseFiles(): Promise<string[] | null> {
  const selected = await open({
    multiple: true,
    title: "Выберите файлы ответов экспертов",
    filters: [{ name: "Ответы экспертов (JSON)", extensions: ["json"] }],
  });
  if (selected === null) return null;
  return Array.isArray(selected) ? selected : [selected];
}