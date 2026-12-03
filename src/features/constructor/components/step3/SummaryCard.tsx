import { Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useWizardStore } from "@/stores/wizardStore";
import type { MethodDescriptor } from "@/types/survey";

export function SummaryCard({ methodDescriptor }: { methodDescriptor: MethodDescriptor | null }) {
  const name = useWizardStore((s) => s.name);
  const objects = useWizardStore((s) => s.objects);
  const scale = useWizardStore((s) => s.scale);

  // Оценка времени: ранжирование ≈ 15 сек на объект, сравнения ≈ 30 сек каждое (Б1 §7.1)
  const comparisons = methodDescriptor?.comparisonsFormula ?? "—";
  const estimateSeconds =
    methodDescriptor?.inputType === "ranking"
      ? objects.length * 15
      : objects.length * 30;
  const estimateMinutes = Math.max(1, Math.ceil(estimateSeconds / 60));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Info size={17} className="text-primary" /> Итоговая сводка
        </CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <div className="flex items-baseline justify-between gap-3 sm:block">
            <dt className="text-muted-foreground">Методика</dt>
            <dd className="font-medium sm:mt-0.5">{methodDescriptor?.displayName ?? "—"}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3 sm:block">
            <dt className="text-muted-foreground">Название</dt>
            <dd className="truncate font-medium sm:mt-0.5" title={name}>
              {name || "—"}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3 sm:block">
            <dt className="text-muted-foreground">Объектов</dt>
            <dd className="font-mono sm:mt-0.5">{objects.length}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3 sm:block">
            <dt className="text-muted-foreground">Число сравнений на эксперта</dt>
            <dd className="font-mono sm:mt-0.5">{comparisons}</dd>
          </div>
          {scale && (
            <div className="flex items-baseline justify-between gap-3 sm:block">
              <dt className="text-muted-foreground">Шкала</dt>
              <dd className="font-mono sm:mt-0.5">
                {scale.min}–{scale.max}, шаг {scale.step}
              </dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-3 sm:block">
            <dt className="text-muted-foreground">Оценка времени прохождения</dt>
            <dd className="sm:mt-0.5">≈ {estimateMinutes} мин</dd>
          </div>
        </dl>

        <p className="mt-5 rounded-md bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
          После сохранения опрос появится в списке. На следующем шаге разработки здесь появится
          публикация: локальный сервер для экспертов в сети и офлайн-файл для тех, у кого нет
          доступа.
        </p>
      </CardContent>
    </Card>
  );
}