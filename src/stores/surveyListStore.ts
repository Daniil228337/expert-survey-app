import { create } from "zustand";
import { listSurveys } from "@/services/surveyService";
import type { SurveySummary } from "@/types/survey";

export interface SurveyFilter {
  status: string; // "all" | SurveyStatus
  method: string; // "all" | method id
  search: string;
}

interface SurveyListState {
  surveys: SurveySummary[];
  loading: boolean;
  filter: SurveyFilter;
  load: () => Promise<void>;
  setFilter: (patch: Partial<SurveyFilter>) => void;
}

export const useSurveyListStore = create<SurveyListState>()((set) => ({
  surveys: [],
  loading: false,
  filter: { status: "all", method: "all", search: "" },

  load: async () => {
    set({ loading: true });
    try {
      set({ surveys: await listSurveys() });
    } finally {
      set({ loading: false });
    }
  },

  setFilter: (patch) => set((state) => ({ filter: { ...state.filter, ...patch } })),
}));