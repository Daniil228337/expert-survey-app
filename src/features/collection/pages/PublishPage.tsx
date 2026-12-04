import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Download, FileDown, Loader2, Server } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { generateOfflineHtml, getSurvey } from "@/services/surveyService";
import { AppError } from "@/services/tauri";
import type { Survey } from "@/types/survey";
import { ResponsesPanel } from "@/features/collection/components/ResponsesPanel";

export function PublishPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [survey, setSurvey] = useState<Survey | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getSurvey(id)
      .then(setSurvey)
      .catch((e: unknown) => {
        toast.error(e instanceof AppError ? e.message : "Не удалось загрузить опрос");
        navigate("/surveys");
      })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const handleDownload = useCallback(async () => {
    if (!id) return;
    setGenerating(true);
    try {
      const path = await generateOfflineHtml(id);
      if (path === null) {
        toast.info("Сохранение отменено");
      } else {
        toast.success("Офлайн-анкета сохранена", { description: path, duration: 8000 });
      }
    } catch (e) {
      toast.error(e instanceof AppError ? e.message : "Не удалось сгенерировать файл");
    } finally {
      setGenerating(false);
    }
  }, [id]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <Button variant="ghost" size="sm" onClick={() => navigate("/surveys")}>
        <ArrowLeft size={16} /> К списку опросов
      </Button>

      {loading || !survey ? (
        <div className="space-y-3">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-48" />
        </div>
      ) : (
        <>
          <header className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">Публикация опроса</h1>
            <p className="text-sm text-muted-foreground">
              {survey.name} · объектов:{" "}
              <span className="font-mono">{survey.config.objects.length}</span> · версия конфига:{" "}
              <span className="font-mono">{survey.configVersion}</span>
            </p>
          </header>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="opacity-70">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Server size={17} className="text-muted-foreground" /> Локальный сервер
                  <Badge variant="outline">Этап 2</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  Публикация ссылки в локальной сети с QR-кодом и мониторингом прохождения
                  появится на следующем этапе разработки.
                </p>
                <Button disabled className="w-full">
                  Опубликовать в сети
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileDown size={17} className="text-primary" /> Офлайн-файл
                  <Badge className="bg-success-bg text-success">Доступно</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-muted-foreground">
                  Автономный HTML-файл: открывается в любом браузере без интернета и без
                  установки программ. Эксперт заполняет анкету и скачивает JSON с ответом.
                </p>
                <Button
                  className="w-full"
                  onClick={() => void handleDownload()}
                  disabled={generating}
                >
                  {generating ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Download size={16} />
                  )}
                  Скачать офлайн-файл (.html)
                </Button>
                <ol className="space-y-1 rounded-md bg-muted p-3 text-xs text-muted-foreground">
                  <li>1. Отправьте файл эксперту (почта, мессенджер, флешка).</li>
                  <li>2. Эксперт открывает файл, заполняет и нажимает «Отправить ответ».</li>
                  <li>3. Браузер скачивает JSON — эксперт пересылает его вам.</li>
                  <li>4. Импортируйте JSON в приложении (появится в следующей партии).</li>
                </ol>
              </CardContent>
            </Card>
          </div>
          <ResponsesPanel surveyId={survey.id} />
        </>
      )}
    </div>
  );
}