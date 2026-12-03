import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DraftRecoveryDialog } from "@/features/constructor/components/drafts/DraftRecoveryDialog";
import { MethodGrid } from "@/features/constructor/components/step1/MethodGrid";
import { GeneralSection } from "@/features/constructor/components/step2/GeneralSection";
import { ObjectsSection } from "@/features/constructor/components/step2/ObjectsSection";
import { SummaryCard } from "@/features/constructor/components/step3/SummaryCard";
import { WizardStepper } from "@/features/constructor/components/WizardStepper";
import { validateStep2 } from "@/features/constructor/validation";
import {
  deleteDraft,
  getSurvey,
  listMethodsCached,
  loadDraft,
  saveDraft,
  saveSurvey,
} from "@/services/surveyService";
import { AppError } from "@/services/tauri";
import { buildSurveyConfig, useWizardStore } from "@/stores/wizardStore";
import type { DraftData, DraftRecord, MethodDescriptor } from "@/types/survey";

export function WizardPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const surveyId = useWizardStore((s) => s.surveyId);
  const draftId = useWizardStore((s) => s.draftId);
  const currentStep = useWizardStore((s) => s.currentStep);
  const method = useWizardStore((s) => s.method);
  const name = useWizardStore((s) => s.name);
  const description = useWizardStore((s) => s.description);
  const instructionText = useWizardStore((s) => s.instructionText);
  const objects = useWizardStore((s) => s.objects);
  const scale = useWizardStore((s) => s.scale);
  const methodSpecific = useWizardStore((s) => s.methodSpecific);
  const isDirty = useWizardStore((s) => s.isDirty);
  const prevStep = useWizardStore((s) => s.prevStep);

  const [initializing, setInitializing] = useState(true);
  const [pendingDraft, setPendingDraft] = useState<DraftRecord | null>(null);
  const [draftBusy, setDraftBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showStep2Errors, setShowStep2Errors] = useState(false);
  const [methods, setMethods] = useState<MethodDescriptor[]>([]);
  const autosaveFailed = useRef(false);

  /* Методики из реестра (кэш) */
  useEffect(() => {
    listMethodsCached()
      .then(setMethods)
      .catch(() => setMethods([]));
  }, []);

  /* Инициализация: новый опрос / редактирование + проверка черновика (Б1 §8.2) */
  useEffect(() => {
    let cancelled = false;
    setInitializing(true);
    setPendingDraft(null);
    setShowStep2Errors(false);

    if (!id) {
      useWizardStore.getState().reset();
      loadDraft(null)
        .then((record) => {
          if (cancelled) return;
          if (record) setPendingDraft(record);
          else setInitializing(false);
        })
        .catch(() => {
          if (!cancelled) setInitializing(false);
        });
      return () => {
        cancelled = true;
      };
    }

    Promise.all([getSurvey(id), loadDraft(id)])
      .then(([survey, record]) => {
        if (cancelled) return;
        if (record) {
          // Есть несохранённые изменения — сначала спрашиваем пользователя
          setPendingDraft(record);
        } else {
          useWizardStore.getState().loadSurvey(survey.id, survey.config);
          setInitializing(false);
        }
      })
      .catch((e: unknown) => {
        toast.error(e instanceof AppError ? e.message : "Не удалось загрузить опрос");
        navigate("/surveys");
      });

    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  /* Автосохранение черновика: debounce 1 с (Б1 §8.1) */
  useEffect(() => {
    if (initializing || pendingDraft !== null || saving || !isDirty) return;
    const timer = setTimeout(() => {
      const state = useWizardStore.getState();
      const draft: DraftData = {
        method: state.method ?? "",
        name: state.name,
        description: state.description,
        objects: state.objects,
        instructionText: state.instructionText,
        scale: state.scale,
        methodSpecific: state.methodSpecific,
        currentStep: state.currentStep,
        surveyId: state.surveyId,
      };
      saveDraft(draft)
        .then((newDraftId) => {
          useWizardStore.getState().setDraftId(newDraftId);
          useWizardStore.getState().markSaved();
          autosaveFailed.current = false;
        })
        .catch(() => {
          // Автосохранение не должно мешать работе: тост один раз до успеха
          if (!autosaveFailed.current) {
            autosaveFailed.current = true;
            toast.error("Не удалось автосохранить черновик");
          }
        });
    }, 1000);
    return () => clearTimeout(timer);
  }, [
    initializing,
    pendingDraft,
    saving,
    isDirty,
    method,
    name,
    description,
    instructionText,
    objects,
    scale,
    methodSpecific,
    currentStep,
  ]);

  const handleRestoreDraft = useCallback(() => {
    if (!pendingDraft) return;
    useWizardStore.getState().restoreDraft(pendingDraft.draft);
    useWizardStore.getState().setDraftId(pendingDraft.id);
    setPendingDraft(null);
    setInitializing(false);
    toast.success("Черновик восстановлен");
  }, [pendingDraft]);

  const handleDiscardDraft = useCallback(async () => {
    if (!pendingDraft) return;
    setDraftBusy(true);
    try {
      await deleteDraft(pendingDraft.id);
      if (id) {
        // При редактировании после удаления черновика грузим сохранённую версию
        const survey = await getSurvey(id);
        useWizardStore.getState().loadSurvey(survey.id, survey.config);
      }
      setPendingDraft(null);
      setInitializing(false);
      toast.success("Черновик удалён");
    } catch (e) {
      toast.error(e instanceof AppError ? e.message : "Не удалось удалить черновик");
    } finally {
      setDraftBusy(false);
    }
  }, [pendingDraft, id]);

  useEffect(() => {
    setShowStep2Errors(false);
  }, [currentStep]);

  const step2Errors = useMemo(
    () => validateStep2({ name, objects, instructionText }),
    [name, objects, instructionText]
  );
  const visibleErrors = showStep2Errors ? step2Errors : [];

  const selectedDescriptor = methods.find((m) => m.id === method) ?? null;

  const handleNext = useCallback(() => {
    if (currentStep === 1 && !method) {
      toast.error("Выберите методику, чтобы продолжить");
      return;
    }
    if (currentStep === 2 && step2Errors.length > 0) {
      setShowStep2Errors(true);
      toast.error("Исправьте ошибки в форме");
      return;
    }
    useWizardStore.getState().nextStep();
  }, [currentStep, method, step2Errors.length]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const state = useWizardStore.getState();
      const config = buildSurveyConfig(state);
      await saveSurvey(state.surveyId, config);
      // Черновик удаляется при сохранении опроса (Б1 §8.4)
      if (draftId) {
        await deleteDraft(draftId).catch(() => undefined);
        useWizardStore.getState().setDraftId(null);
      }
      state.markSaved();
      toast.success(state.surveyId ? "Опрос обновлён" : "Опрос сохранён");
      navigate("/surveys");
    } catch (e) {
      if (e instanceof AppError && e.kind === "Validation") {
        toast.error(e.message, { description: "Проверьте заполнение полей" });
      } else {
        toast.error(e instanceof AppError ? e.message : "Не удалось сохранить опрос");
      }
    } finally {
      setSaving(false);
    }
  }, [draftId, navigate]);

  const subtitle =
    currentStep === 1
      ? "Выберите методику расчёта весов. После сохранения опроса её нельзя изменить."
      : currentStep === 2
        ? "Заполните параметры опроса и список объектов."
        : "Проверьте данные и сохраните опрос.";

  const ready = !initializing && pendingDraft === null;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">
          {surveyId ? "Редактирование опроса" : "Новый опрос"}
        </h1>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </header>

      <WizardStepper current={currentStep} />

      {!ready ? (
        <Card>
          <CardContent className="space-y-3 p-6">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-24" />
            <Skeleton className="h-8 w-1/3" />
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="animate-fade-up">
            <CardContent className="p-6">
              {currentStep === 1 && <MethodGrid />}
              {currentStep === 2 && (
                <div className="space-y-8">
                  <GeneralSection errors={visibleErrors} />
                  <ObjectsSection errors={visibleErrors} />
                </div>
              )}
              {currentStep === 3 && <SummaryCard methodDescriptor={selectedDescriptor} />}
            </CardContent>
          </Card>

          <div className="flex items-center justify-between">
            <Button
              variant="secondary"
              onClick={prevStep}
              disabled={currentStep === 1 || saving}
            >
              <ChevronLeft size={16} /> Назад
            </Button>

            {currentStep < 3 ? (
              <Button onClick={handleNext}>
                Далее <ChevronRight size={16} />
              </Button>
            ) : (
              <Button onClick={() => void handleSave()} disabled={saving}>
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                {surveyId ? "Сохранить изменения" : "Сохранить опрос"}
              </Button>
            )}
          </div>
        </>
      )}

      {pendingDraft && (
        <DraftRecoveryDialog
          draft={pendingDraft}
          busy={draftBusy}
          onRestore={handleRestoreDraft}
          onDiscard={() => void handleDiscardDraft()}
        />
      )}
    </div>
  );
}