import { CheckCircle2, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CompletionStep({
  objectsCount,
  rankingPreview,
  submitting,
  done,
  error,
  onSubmit,
}: {
  objectsCount: number;
  rankingPreview: string[];
  submitting: boolean;
  done: boolean;
  error: string | null;
  onSubmit: () => void;
}) {
  if (done) {
    return (
      <div className="space-y-4 text-center">
        <CheckCircle2 size={48} strokeWidth={1.75} className="mx-auto text-success" />
        <div>
          <h2 className="text-lg font-semibold">Файл ответа сохранён</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Отправьте скачанный JSON-файл организатору опроса любым удобным способом:
            мессенджер, почта или флешка.
          </p>
        </div>
        <p className="rounded-md bg-success-bg p-3 text-xs text-success">
          Если файл не скачался, проверьте настройки браузера и нажмите кнопку ещё раз.
        </p>
        <Button variant="outline" onClick={onSubmit}>
          <Download size={16} /> Скачать ещё раз
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold">Проверьте и отправьте</h2>
        <p className="text-xs text-muted-foreground">
          Вы оценили объектов: <span className="font-mono">{objectsCount}</span>
        </p>
      </div>

      <ol className="space-y-1 rounded-lg border border-border bg-muted p-3 text-sm">
        {rankingPreview.map((name, index) => (
          <li key={`${name}-${index}`} className="flex gap-2">
            <span className="font-mono text-muted-foreground">{index + 1}.</span>
            <span className="truncate">{name}</span>
          </li>
        ))}
      </ol>

      {error && (
        <p className="rounded-md bg-danger-bg p-3 text-sm text-danger">{error}</p>
      )}

      <Button className="w-full sm:w-auto" size="lg" onClick={onSubmit} disabled={submitting}>
        {submitting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
        Отправить ответ
      </Button>
    </div>
  );
}