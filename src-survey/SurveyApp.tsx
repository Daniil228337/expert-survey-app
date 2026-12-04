import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CompletionStep } from "./components/CompletionStep";
import { ProgressBar } from "./components/ProgressBar";
import { RankingStep } from "./components/RankingStep";
import { WelcomeStep } from "./components/WelcomeStep";
import { useSubmit } from "./hooks/useSubmit";
import { readPayload } from "./lib/payload";
import { clearProgress, loadProgress, saveProgress } from "./lib/progress";

const payload = readPayload();
const TOTAL_STEPS = 3;
const STEP_TITLES = ["Знакомство", "Ранжирование", "Отправка"];

export function SurveyApp() {
  const [step, setStep] = useState(0);
  const [expertName, setExpertName] = useState("");
  const [ranking, setRanking] = useState<string[]>([]);
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString());

  const config = payload?.config ?? null;
  const objectIds = useMemo(
    () => (config ? config.objects.map((o) => o.id) : []),
    [config]
  );

  const submitState = useSubmit(
    payload ?? { mode: "offline", surveyId: "", configVersion: 1, config: { name: "", description: null, method: "", objects: [], instructionText: "", scale: null, methodSpecific: {} } }
  );

  /* Восстановление прогресса и инициализация порядка */
  useEffect(() => {
    if (!payload || !config) return;
    const saved = loadProgress(payload.surveyId);
    const savedValid =
      saved &&
      saved.ranking.length === objectIds.length &&
      saved.ranking.every((id) => objectIds.includes(id));

    if (savedValid && saved) {
      setExpertName(saved.expertName);
      setRanking(saved.ranking);
      setStep(Math.min(2, Math.max(0, saved.step)));
      setStartedAt(saved.startedAt);
    } else {
      setRanking(objectIds);
    }
  }, [config, objectIds]);

  /* Автосохранение прогресса (Б2 §5.2) */
  useEffect(() => {
    if (!payload || ranking.length === 0) return;
    saveProgress(payload.surveyId, { expertName, ranking, step, startedAt });
  }, [expertName, ranking, step, startedAt]);

  if (!payload || !config) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <Card>
          <CardContent className="space-y-3 p-6 text-center">
            <AlertTriangle size={40} strokeWidth={1.75} className="mx-auto text-warning" />
            <h1 className="text-lg font-semibold">Анкета не настроена</h1>
            <p className="text-sm text-muted-foreground">
              Этот файл — универсальный шаблон анкеты. Организатор должен сгенерировать
              офлайн-файл конкретного опроса кнопкой «Скачать офлайн-файл».
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleSubmit = async () => {
    await submitState.submit(expertName, ranking, startedAt);
    clearProgress(payload.surveyId);
  };

  const rankingPreview = ranking
    .map((id) => config.objects.find((o) => o.id === id)?.name ?? "—")
    .slice(0, 10);

  return (
    <div className="min-h-screen bg-muted">
      <div className="mx-auto max-w-2xl space-y-4 p-3 sm:p-6">
        <ProgressBar current={step + 1} total={TOTAL_STEPS} title={STEP_TITLES[step]} />

        <Card>
          <CardContent className="p-4 sm:p-6">
            {step === 0 && (
              <WelcomeStep
                config={config}
                initialName={expertName}
                onStart={(name) => {
                  setExpertName(name);
                  setStartedAt(new Date().toISOString());
                  setStep(1);
                }}
              />
            )}

            {step === 1 && (
              <RankingStep objects={config.objects} ranking={ranking} onChange={setRanking} />
            )}

            {step === 2 && (
              <CompletionStep
                objectsCount={config.objects.length}
                rankingPreview={rankingPreview}
                submitting={submitState.submitting}
                done={submitState.done}
                error={submitState.error}
                onSubmit={() => void handleSubmit()}
              />
            )}
          </CardContent>
        </Card>

        {step > 0 && !submitState.done && (
          <div className="flex items-center justify-between">
            <Button variant="secondary" onClick={() => setStep(step - 1)}>
              <ArrowLeft size={16} /> Назад
            </Button>
            {step === 1 && (
              <Button onClick={() => setStep(2)}>
                Далее <ArrowRight size={16} />
              </Button>
            )}
          </div>
        )}

        <p className="pb-4 text-center text-xs text-muted-foreground">
          Эксперт: {expertName || "—"} · ответы сохраняются только в файл, ничего не отправляется в сеть
        </p>
      </div>
    </div>
  );
}