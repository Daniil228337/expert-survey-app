import { create } from "zustand";
import type { DraftData, ScaleConfig, SurveyConfig, SurveyObject } from "@/types/survey";

const DEFAULT_INSTRUCTIONS: Record<string, string> = {
  fishburne:
    "Ранжируйте объекты по важности: самый важный — на первом месте, далее по убыванию.",
};

const newObject = (order: number): SurveyObject => ({
  id: crypto.randomUUID(), // UUID на фронтенде при создании (Б1 §6.2, правило X3)
  name: "",
  description: "",
  order,
});

const reorder = (objects: SurveyObject[]): SurveyObject[] =>
  objects.map((object, index) => ({ ...object, order: index }));

type Step = 1 | 2 | 3;

interface WizardState {
  surveyId: string | null;
  draftId: string | null;
  currentStep: Step;
  isDirty: boolean;
  method: string | null;
  methodLocked: boolean;
  name: string;
  description: string;
  instructionText: string;
  objects: SurveyObject[];
  scale: ScaleConfig | null;
  methodSpecific: Record<string, unknown>;

  setMethod: (method: string) => void;
  setName: (name: string) => void;
  setDescription: (description: string) => void;
  setInstructionText: (instructionText: string) => void;
  addObject: () => void;
  addObjectsBulk: (names: string[]) => void;
  removeObject: (id: string) => void;
  updateObject: (id: string, patch: Partial<Pick<SurveyObject, "name" | "description">>) => void;
  moveObject: (from: number, to: number) => void;
  setScale: (scale: ScaleConfig | null) => void;
  setMethodSpecific: (methodSpecific: Record<string, unknown>) => void;
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (step: Step) => void;
  loadSurvey: (surveyId: string, config: SurveyConfig) => void;
  restoreDraft: (draft: DraftData) => void;
  setDraftId: (draftId: string | null) => void;
  markSaved: () => void;
  reset: () => void;
}

export const useWizardStore = create<WizardState>()((set, get) => ({
  surveyId: null,
  draftId: null,
  currentStep: 1,
  isDirty: false,
  method: null,
  methodLocked: false,
  name: "",
  description: "",
  instructionText: "",
  objects: [],
  scale: null,
  methodSpecific: {},

  setMethod: (method) => {
    if (get().methodLocked) return;
    set((state) => ({
      method,
      isDirty: true,
      instructionText:
        state.instructionText.trim() === ""
          ? (DEFAULT_INSTRUCTIONS[method] ?? "")
          : state.instructionText,
    }));
  },

  setName: (name) => set({ name, isDirty: true }),
  setDescription: (description) => set({ description, isDirty: true }),
  setInstructionText: (instructionText) => set({ instructionText, isDirty: true }),

  addObject: () =>
    set((state) => ({
      objects: reorder([...state.objects, newObject(state.objects.length)]),
      isDirty: true,
    })),

  addObjectsBulk: (names) =>
    set((state) => ({
      objects: reorder([
        ...state.objects,
        ...names.map((name, i) => ({ ...newObject(state.objects.length + i), name })),
      ]),
      isDirty: true,
    })),

  removeObject: (id) =>
    set((state) => {
      if (state.objects.length <= 2) return state; // минимум 2 объекта
      return {
        objects: reorder(state.objects.filter((o) => o.id !== id)),
        isDirty: true,
      };
    }),

  updateObject: (id, patch) =>
    set((state) => ({
      objects: state.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)),
      isDirty: true,
    })),

  moveObject: (from, to) =>
    set((state) => {
      if (from === to || from < 0 || to < 0 || from >= state.objects.length || to >= state.objects.length) {
        return state;
      }
      const next = [...state.objects];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return { objects: reorder(next), isDirty: true };
    }),

  setScale: (scale) => set({ scale, isDirty: true }),
  setMethodSpecific: (methodSpecific) => set({ methodSpecific, isDirty: true }),

  nextStep: () => set((state) => ({ currentStep: Math.min(3, state.currentStep + 1) as Step })),
  prevStep: () => set((state) => ({ currentStep: Math.max(1, state.currentStep - 1) as Step })),
  goToStep: (step) => set({ currentStep: step }),

  /* Редактирование: методика заблокирована, шаг 1 пропускается (Б1, сценарий 2). */
  loadSurvey: (surveyId, config) =>
    set({
      surveyId,
      currentStep: 2,
      method: config.method,
      methodLocked: true,
      name: config.name,
      description: config.description ?? "",
      instructionText: config.instructionText,
      objects: config.objects.map((o) => ({ ...o })),
      scale: config.scale,
      methodSpecific: (config.methodSpecific ?? {}) as Record<string, unknown>,
      isDirty: false,
    }),

  restoreDraft: (draft) =>
    set({
      surveyId: draft.surveyId,
      currentStep: Math.min(3, Math.max(1, draft.currentStep)) as Step,
      method: draft.method === "" ? null : draft.method,
      methodLocked: draft.surveyId !== null,
      name: draft.name,
      description: draft.description,
      instructionText: draft.instructionText,
      objects: draft.objects,
      scale: draft.scale,
      methodSpecific: (draft.methodSpecific ?? {}) as Record<string, unknown>,
      isDirty: false,
    }),

  setDraftId: (draftId) => set({ draftId }),
  markSaved: () => set({ isDirty: false }),

  reset: () =>
    set({
      surveyId: null,
      draftId: null,
      currentStep: 1,
      isDirty: false,
      method: null,
      methodLocked: false,
      name: "",
      description: "",
      instructionText: "",
      objects: [],
      scale: null,
      methodSpecific: {},
    }),
}));

/** Собирает SurveyConfig из состояния визарда. */
export function buildSurveyConfig(
  state: Pick<
    WizardState,
    "name" | "description" | "method" | "objects" | "instructionText" | "scale" | "methodSpecific"
  >
): SurveyConfig {
  return {
    name: state.name.trim(),
    description: state.description.trim() === "" ? null : state.description.trim(),
    method: state.method ?? "",
    objects: reorder(state.objects).map((o) => ({
      ...o,
      name: o.name.trim(),
      description: o.description.trim(),
    })),
    instructionText: state.instructionText.trim(),
    scale: state.scale,
    methodSpecific: state.methodSpecific,
  };
}