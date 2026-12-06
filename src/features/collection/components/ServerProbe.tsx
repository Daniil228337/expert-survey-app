import { useState } from "react";
import { toast } from "sonner";
import { Copy, Play, Server, Square } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getServerStatus, publishToServer, unpublish } from "@/services/serverService";
import { AppError } from "@/services/tauri";
import type { PublishInfo, ServerStatus } from "@/types/survey";

const TEST_SURVEY_ID = "6aa41bd5-1bf3-4253-b060-734ff6b74ed0";

/** Диагностика партии 1. Продуктовый ServerPanel появится в партии 4. */
export function ServerProbe() {
  const [surveyId, setSurveyId] = useState(TEST_SURVEY_ID);
  const [info, setInfo] = useState<PublishInfo | null>(null);
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(e instanceof AppError ? e.message : "Сбой операции");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="animate-fade-up shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Server size={17} className="text-primary" /> Этап 2 · сервер (диагностика)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Input
          value={surveyId}
          onChange={(e) => setSurveyId(e.target.value)}
          placeholder="survey_id"
          className="font-mono text-xs"
        />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const i = await publishToServer(surveyId.trim());
                setInfo(i);
                setStatus(await getServerStatus());
                toast.success("Сервер запущен", { description: i.url });
              })
            }
          >
            <Play size={14} /> Опубликовать
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void run(async () => setStatus(await getServerStatus()))}
          >
            Статус
          </Button>
          <Button size="sm" variant="destructive" disabled={busy} onClick={() => setConfirmStop(true)}>
            <Square size={14} /> Остановить
          </Button>
        </div>
        {info && (
          <div className="flex items-center gap-1 rounded-md bg-muted p-2 text-xs">
            <span className="truncate font-mono" title={info.url}>{info.url}</span>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-1.5"
              onClick={() =>
                navigator.clipboard.writeText(info.url)
                  .then(() => toast.success("Скопировано"))
                  .catch(() => toast.error("Не удалось скопировать"))
              }
            >
              <Copy size={13} />
            </Button>
          </div>
        )}
        {status && (
          <p className="text-xs text-muted-foreground">
            {status.active
              ? `Активен · опрос ${status.surveyId} · порт ${status.port}`
              : "Остановлен"}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Если телефон не открывает ссылку — разрешите приложению входящие подключения
          в брандмауэре Windows (частные сети). Телефон и ПК должны быть в одной сети.
        </p>
      </CardContent>

      <AlertDialog open={confirmStop} onOpenChange={setConfirmStop}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Остановить сервер?</AlertDialogTitle>
            <AlertDialogDescription>
              Эксперты, заполняющие анкету по ссылке, потеряют соединение.
              Собранные ответы сохранятся.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() =>
                void run(async () => {
                  await unpublish(surveyId.trim());
                  setInfo(null);
                  setStatus(await getServerStatus());
                  toast.success("Сервер остановлен");
                })
              }
            >
              Остановить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}