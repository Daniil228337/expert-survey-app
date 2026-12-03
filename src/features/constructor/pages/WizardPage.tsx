import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { MethodGrid } from "@/features/constructor/components/step1/MethodGrid";
import { GeneralSection } from "@/features/constructor/components/step2/GeneralSection";
import { ObjectsSection } from "@/features/constructor/components/step2/ObjectsSection";
import { SummaryCard } from "@/features/constructor/components/step3/SummaryCard";
import { WizardStepper } from "@/features/constructor/components/WizardStepper";
import { validateStep2 } from "@/features/constructor/validation";
import { deleteDraft, getSurvey, listMethodsCached, saveSurvey } from "@/services/surveyService";
import { AppError } from "@/services/tauri";
import { buildSurveyConfig, useWizardStore } from "@/stores/wizardStore";
import type { MethodDescriptor } from "@/types/survey";

export function WizardPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const surveyId = useWizardStore((s) => s.surveyId);
  const draftId = useWizardStore((s) => s.draftId);
  const currentStep = useWizardStore((s) => s.currentStep);
  const method = useWizardStore((s) => s.method);
  const name = useWizardStore((s) => s.name);
  const objects = useWizardStore((s) => s.objects);
  const instructionText = useWizardStore((s) => s.instructionText);
  const prevStep = useWizardStore((s) => s.prevStep);

  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [showStep2Errors, setShowStep2Errors] = useState(false);
  const [methods, setMethods] = useState<MethodDescriptor[]>([]);

  /* Реестр методик (кэш) */
  useEffect(() => {
    listMethodsCached()
      .then(setMethods)
      .catch(() => setMethods([]));
  }, []);

  /* Новый опрос — сброс; редактирование — загрузка конфига */
  useEffect(() => {
    if (!id) {
      useWizardStore.getState().reset();
      return;
    }
    let cancelled = false;
    setLoading(true);
    getSurvey(id)
      .then((survey) => {
        if (!cancelled) useWizardStore.getState().loadSurvey(survey.id, survey.config);
      })
      .catch((e: unknown) => {
        toast.error(e instanceof AppError ? e.message : "Не удалось загрузить опрос");
        navigate("/surveys");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  /* Ошибки шага 2 показываются после первой попытки пройти дальше */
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
      if (draftId) {
        await deleteDraft(draftId).catch(() => undefined);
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

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">
          {surveyId ? "Редактирование опроса" : "Новый опрос"}
        </h1>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </header>

      <WizardStepper current={currentStep} />

      {loading ? (
        <Card>
          <CardContent className="space-y-3 p-6">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-24" />
            <Skeleton className="h-8 w-1/3" />
          </CardContent>
        </Card>
      ) : (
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
      )}

      <div className="flex items-center justify-between">
        <Button
          variant="secondary"
          onClick={prevStep}
          disabled={currentStep === 1 || loading || saving}
        >
          <ChevronLeft size={16} /> Назад
        </Button>

        {currentStep < 3 ? (
          <Button onClick={handleNext} disabled={loading}>
            Далее <ChevronRight size={16} />
          </Button>
        ) : (
          <Button onClick={() => void handleSave()} disabled={saving || loading}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {surveyId ? "Сохранить изменения" : "Сохранить опрос"}
          </Button>
        )}
      </div>
    </div>
  );
}