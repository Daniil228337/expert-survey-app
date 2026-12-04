import { call } from "@/services/tauri";
import type { AnalysisView } from "@/types/analysis";

export const analyzeResponse = (responseId: string) =>
  call<AnalysisView>("analyze_response", { responseId });