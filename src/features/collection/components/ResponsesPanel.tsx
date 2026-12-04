import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Clock, FileDown, Import, Inbox, Trash2, Wifi, BarChart3 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/format";
import {
  deleteResponse,
  importResponses,
  listResponses,
  pickResponseFiles,
} from "@/services/responseService";
import { AppError } from "@/services/tauri";
import type { DuplicatePolicy, ImportResult, ResponseSummary } from "@/types/survey";
import { cn } from "@/lib/utils";

const STATUS_META: Record<string, { label: string; className: string }> = {
  valid: { label: "Валиден", className: "bg-success-bg text-success" },
  excluded: { label: "Исключён", className: "bg-warning-bg text-warning" },
  replaced: { label: "Заменён", className: "bg-muted text-muted-foreground" },
  invalid: { label: "Невалиден", className: "bg-danger-bg text-danger" },
};

function formatDuration(seconds: number | null): string {
  if (seconds === null) return "—";
  if (seconds < 60) return `${seconds} с`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest === 0 ? `${minutes} мин` : `${minutes} мин ${rest} с`;
}

export function ResponsesPanel({ surveyId }: { surveyId: string }) {
  const [responses, setResponses] = useState<ResponseSummary[] | null>(null);
  const [importing, setImporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [conflicts, setConflicts] = useState<{ result: ImportResult; paths: string[] } | null>(null);
  const [report, setReport] = useState<ImportResult | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResponseSummary | null>(null);

  const navigate = useNavigate();

  const refresh = useCallback(() => {
    listResponses(surveyId)
      .then(setResponses)
      .catch((e: unknown) => {
        toast.error(e instanceof AppError ? e.message : "Не удалось загрузить список ответов");
        setResponses([]);
      });
  }, [surveyId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const finishImport = (result: ImportResult) => {
    const parts = [`Импортировано: ${result.imported}`];
    if (result.replaced > 0) parts.push(`заменено: ${result.replaced}`);
    if (result.skipped > 0) parts.push(`пропущено: ${result.skipped}`);
    const summary = parts.join(", ");
    if (result.errors.length === 0 && result.warnings.length === 0) {
      toast.success(summary);
    } else {
      toast.warning(`${summary} — есть замечания, подробности в отчёте`);
      setReport(result);
    }
    refresh();
  };

  const runImport = useCallback(
    async (duplicates: DuplicatePolicy, paths?: string[]) => {
      let filePaths = paths;
      if (!filePaths) {
        try {
          const picked = await pickResponseFiles();
          if (!picked || picked.length === 0) return;
          filePaths = picked;
        } catch (e) {
          toast.error(e instanceof AppError ? e.message : "Не удалось открыть диалог выбора файлов");
          return;
        }
      }

      setImporting(true);
      try {
        const result = await importResponses(surveyId, filePaths, duplicates);
        if (duplicates === "ask" && result.conflicts.length > 0) {
          setConflicts({ result, paths: filePaths });
          return;
        }
        finishImport(result);
      } catch (e) {
        toast.error(e instanceof AppError ? e.message : "Импорт не выполнен");
      } finally {
        setImporting(false);
      }
    },
    [surveyId]
  );

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteResponse(deleteTarget.id);
      toast.success("Ответ удалён");
      setDeleteTarget(null);
      refresh();
    } catch (e) {
      toast.error(e instanceof AppError ? e.message : "Не удалось удалить ответ");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-3 text-base">
          <span className="flex items-center gap-2">
            <Inbox size={17} className="text-primary" /> Ответы экспертов
            {responses !== null && (
              <Badge variant="secondary" className="font-mono">{responses.length}</Badge>
            )}
          </span>
          <Button size="sm" onClick={() => void runImport("ask")} disabled={importing}>
            <Import size={14} /> {importing ? "Импорт…" : "Импортировать ответы"}
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {responses === null ? (
          <div className="space-y-2">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : responses.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Ответов пока нет. Импортируйте JSON-файлы из офлайн-анкет
            или дождитесь отправки через локальный сервер (Этап 2).
          </p>
        ) : (
          <div className="space-y-2">
            {responses.map((response) => {
              const status = STATUS_META[response.status] ?? STATUS_META.valid;
              return (
                <div
                  key={response.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-background p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium" title={response.expertName}>
                        {response.expertName}
                      </span>
                      <Badge variant="outline" className="gap-1 font-normal">
                        {response.mode === "server" ? <Wifi size={12} /> : <FileDown size={12} />}
                        {response.mode === "server" ? "сервер" : "офлайн"}
                      </Badge>
                      <Badge className={cn("font-normal", status.className)}>{status.label}</Badge>
                    </div>
                    <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock size={12} />
                      Отправлен {formatDateTime(response.submittedAt)}
                      {response.durationSeconds !== null && (
                        <span>· заполнял {formatDuration(response.durationSeconds)}</span>
                      )}
                      <span className="font-mono">· конфиг v{response.configVersion}</span>
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/analysis/${response.id}`)}
                  >
                    <BarChart3 size={14} /> Анализ
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-danger hover:bg-danger-bg hover:text-danger"
                    disabled={busy}
                    onClick={() => setDeleteTarget(response)}
                    title="Удалить ответ"
                  >
                    <Trash2 size={15} />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      {/* Диалог дубликатов (Б2 §4.4) */}
      <Dialog
        open={conflicts !== null}
        onOpenChange={(open) => {
          if (!open) setConflicts(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ответы уже существуют</DialogTitle>
            <DialogDescription>
              Для этих экспертов уже есть ответы на данный опрос. Заменить их?
              Старые ответы останутся в базе со статусом «Заменён».
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-48 space-y-1 overflow-auto rounded-md bg-muted p-3 text-sm">
            {conflicts?.result.conflicts.map((conflict) => (
              <li key={`${conflict.file}-${conflict.existingResponseId}`}>
                <span className="font-medium">{conflict.expertName}</span>
                <span className="text-muted-foreground">
                  {" "}— {conflict.file} (существующий от {formatDateTime(conflict.existingSubmittedAt)})
                </span>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                const state = conflicts;
                setConflicts(null);
                if (state) void runImport("skip", state.paths);
              }}
            >
              Пропустить дубликаты
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                const state = conflicts;
                setConflicts(null);
                if (state) void runImport("replace", state.paths);
              }}
            >
              Заменить
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Отчёт об импорте с ошибками и предупреждениями */}
      <Dialog
        open={report !== null}
        onOpenChange={(open) => {
          if (!open) setReport(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Результат импорта</DialogTitle>
            <DialogDescription>
              Импортировано: {report?.imported} · Заменено: {report?.replaced} ·
              Пропущено: {report?.skipped}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-72 space-y-3 overflow-auto text-sm">
            {report?.errors.map((error, index) => (
              <div key={`e-${index}`} className="rounded-md bg-danger-bg p-2.5">
                <p className="font-medium text-danger">{error.file}</p>
                <p className="text-foreground">{error.reason}</p>
              </div>
            ))}
            {report?.warnings.map((warning, index) => (
              <div key={`w-${index}`} className="rounded-md bg-warning-bg p-2.5">
                <p className="font-medium text-warning">{warning.file}</p>
                <p className="text-foreground">{warning.message}</p>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button onClick={() => setReport(null)}>Понятно</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Подтверждение удаления (правило X7) */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить ответ?</AlertDialogTitle>
            <AlertDialogDescription>
              Ответ эксперта «{deleteTarget?.expertName}» будет удалён безвозвратно.
              Если хотите временно не учитывать его в расчётах, позже можно будет
              использовать исключение.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Отмена</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={busy}
              onClick={() => void handleDelete()}
            >
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}