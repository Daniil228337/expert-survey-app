import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ClipboardList, Copy, Pencil, Plus, Search, Trash2, Share2 } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/format";
import { deleteSurvey, duplicateSurvey, listMethodsCached } from "@/services/surveyService";
import { AppError } from "@/services/tauri";
import { useSurveyListStore } from "@/stores/surveyListStore";
import type { MethodDescriptor, SurveySummary } from "@/types/survey";
import { cn } from "@/lib/utils";

const STATUS_META: Record<string, { label: string; className: string }> = {
  draft: { label: "Черновик", className: "bg-secondary text-secondary-foreground" },
  published: { label: "Опубликован", className: "bg-success-bg text-success" },
  archived: { label: "Архив", className: "bg-muted text-muted-foreground" },
};

export function SurveyListPage() {
  const navigate = useNavigate();

  const surveys = useSurveyListStore((s) => s.surveys);
  const loading = useSurveyListStore((s) => s.loading);
  const filter = useSurveyListStore((s) => s.filter);
  const setFilter = useSurveyListStore((s) => s.setFilter);
  const load = useSurveyListStore((s) => s.load);

  const [methods, setMethods] = useState<MethodDescriptor[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<SurveySummary | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    load().catch((e: unknown) => {
      toast.error(e instanceof AppError ? e.message : "Не удалось загрузить список опросов");
    });
    listMethodsCached()
      .then(setMethods)
      .catch(() => setMethods([]));
  }, [load]);

  const methodName = useCallback(
    (methodId: string) => methods.find((m) => m.id === methodId)?.displayName ?? methodId,
    [methods]
  );

  const filtered = useMemo(() => {
    const search = filter.search.trim().toLowerCase();
    return surveys.filter((survey) => {
      if (filter.status !== "all" && survey.status !== filter.status) return false;
      if (filter.method !== "all" && survey.methodId !== filter.method) return false;
      if (search !== "" && !survey.name.toLowerCase().includes(search)) return false;
      return true;
    });
  }, [surveys, filter]);

  const handleDuplicate = async (survey: SurveySummary) => {
    setBusy(true);
    try {
      await duplicateSurvey(survey.id);
      toast.success("Создана копия опроса");
      await load();
    } catch (e) {
      toast.error(e instanceof AppError ? e.message : "Не удалось дублировать опрос");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteSurvey(deleteTarget.id);
      toast.success("Опрос удалён");
      setDeleteTarget(null);
      await load();
    } catch (e) {
      toast.error(e instanceof AppError ? e.message : "Не удалось удалить опрос");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Опросы</h1>
          <p className="text-sm text-muted-foreground">
            Создание, редактирование и управление экспертными опросами
          </p>
        </div>
        <Button onClick={() => navigate("/surveys/new")}>
          <Plus size={16} /> Новый опрос
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filter.search}
            onChange={(e) => setFilter({ search: e.target.value })}
            placeholder="Поиск по названию"
            className="w-64 pl-8"
          />
        </div>
        <select
          value={filter.status}
          onChange={(e) => setFilter({ status: e.target.value })}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          title="Фильтр по статусу"
        >
          <option value="all">Все статусы</option>
          <option value="draft">Черновики</option>
          <option value="published">Опубликованные</option>
          <option value="archived">Архив</option>
        </select>
        <select
          value={filter.method}
          onChange={(e) => setFilter({ method: e.target.value })}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          title="Фильтр по методике"
        >
          <option value="all">Все методики</option>
          {methods.map((m) => (
            <option key={m.id} value={m.id}>
              {m.displayName}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <ClipboardList size={48} strokeWidth={1.75} className="text-input" />
          <div>
            <p className="font-medium">
              {surveys.length === 0 ? "Опросов пока нет" : "Ничего не найдено"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {surveys.length === 0
                ? "Создайте первый опрос, чтобы начать сбор экспертных оценок."
                : "Измените фильтры или поисковый запрос."}
            </p>
          </div>
          {surveys.length === 0 && (
            <Button onClick={() => navigate("/surveys/new")}>
              <Plus size={16} /> Создать первый опрос
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((survey) => {
            const status = STATUS_META[survey.status] ?? STATUS_META.draft;
            return (
              <div
                key={survey.id}
                className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold" title={survey.name}>
                      {survey.name}
                    </span>
                    <Badge className={cn(status.className)}>{status.label}</Badge>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {methodName(survey.methodId)} · объектов:{" "}
                    <span className="font-mono">{survey.objectsCount}</span> · ответов:{" "}
                    <span className="font-mono">{survey.responsesCount}</span> · обновлён{" "}
                    {formatDateTime(survey.updatedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/surveys/${survey.id}/publish`)}
                    >
                      <Share2 size={14} /> Публикация
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/surveys/${survey.id}/edit`)}
                  >
                    <Pencil size={14} /> Редактировать
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => void handleDuplicate(survey)}
                    title="Дублировать"
                  >
                    <Copy size={14} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    className="text-danger hover:bg-danger-bg hover:text-danger"
                    onClick={() => setDeleteTarget(survey)}
                    title="Удалить"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить опрос?</AlertDialogTitle>
            <AlertDialogDescription>
              Опрос «{deleteTarget?.name}» и связанные данные (версии конфигурации, черновики)
              будут удалены безвозвратно.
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
    </div>
  );
}