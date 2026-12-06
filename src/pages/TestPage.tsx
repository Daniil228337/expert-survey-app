import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Database,
  Info,
  RefreshCw,
  XCircle,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppError, appInfo, dbHealth, forceError, ping } from "@/services/tauri";
import type { AppInfo, DbHealth } from "@/services/tauri";
import { AVG_COLOR, EXPERT_COLORS } from "@/lib/palette";
import { VERDICT_META } from "@/lib/verdict";
import type { VerdictLevel } from "@/lib/verdict";
import { cn } from "@/lib/utils";
import { ServerProbe } from "@/features/collection/components/ServerProbe";

const VERDICT_ICONS = { CheckCircle2, AlertTriangle, XCircle } as const;

const ERROR_KINDS = [
  "InvalidResponse",
  "SurveyNotFound",
  "UnknownMethod",
  "Computation",
  "ServerAlreadyRunning",
  "NoFreePort",
  "Io",
  "Db",
  "Internal",
] as const;

function VerdictBadge({ level }: { level: VerdictLevel }) {
  const meta = VERDICT_META[level];
  const Icon = VERDICT_ICONS[meta.icon];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1 text-xs font-medium"
      style={{ color: meta.color, backgroundColor: meta.bg }}
    >
      <Icon size={14} />
      {meta.label}
    </span>
  );
}

function CopyBtn({ value }: { value: string }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-6 px-1.5 text-muted-foreground"
      onClick={() =>
        navigator.clipboard
          .writeText(value)
          .then(() => toast.success("Скопировано", { duration: 2000 }))
          .catch(() => toast.error("Не удалось скопировать"))
      }
    >
      <Copy size={13} />
    </Button>
  );
}

export function TestPage() {
  const [conn, setConn] = useState<{ ok: boolean; latency: number | null; error: string | null }>({
    ok: false,
    latency: null,
    error: null,
  });
  const [health, setHealth] = useState<DbHealth | null>(null);
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [checking, setChecking] = useState(true);
  const [errKind, setErrKind] = useState<string>("InvalidResponse");
  const [lastError, setLastError] = useState<{ kind: string; message: string } | null>(null);

  const handleError = (e: unknown) => {
    if (e instanceof AppError) {
      setLastError({ kind: e.kind, message: e.message });
      toast.error(e.message, { description: `Код: ${e.kind}`, duration: 6000 });
    } else {
      toast.error("Неизвестная ошибка");
    }
  };

  const runDiagnostics = async () => {
    setChecking(true);
    const t0 = performance.now();
    try {
      await ping();
      setConn({ ok: true, latency: performance.now() - t0, error: null });
    } catch (e) {
      setConn({ ok: false, latency: null, error: e instanceof Error ? e.message : String(e) });
    }
    try {
      setHealth(await dbHealth());
    } catch (e) {
      handleError(e);
    }
    try {
      setInfo(await appInfo());
    } catch (e) {
      handleError(e);
    }
    setChecking(false);
  };

  useEffect(() => {
    void runDiagnostics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const triggerError = async () => {
    try {
      await forceError(errKind);
    } catch (e) {
      handleError(e);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      {/* Шапка панели */}
      <div className="flex flex-wrap items-end justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Панель фундамента</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Этап 0 · связь с бэкендом, база данных, типизированные ошибки и дизайн-система.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium",
              checking
                ? "border-border bg-background text-muted-foreground"
                : conn.ok
                  ? "border-success/30 bg-success-bg text-success"
                  : "border-danger/30 bg-danger-bg text-danger"
            )}
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                checking ? "bg-input" : conn.ok ? "bg-success animate-dot-pulse" : "bg-danger"
              )}
            />
            {checking ? "Проверка…" : conn.ok ? "Бэкенд на связи" : "Нет связи"}
            {conn.latency !== null && (
              <span className="font-mono">{conn.latency.toFixed(1)} мс</span>
            )}
          </span>
          {info && <Badge variant="secondary" className="font-mono">v{info.version}</Badge>}
        </div>
      </div>

      {/* Статусы */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="animate-fade-up shadow-sm transition-shadow hover:shadow-md" style={{ animationDelay: "60ms" }}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity size={17} className="text-primary" /> Связь
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Команда <span className="font-mono">ping</span> через типизированную обёртку invoke.
            </p>
            <Button variant="outline" size="sm" onClick={() => void runDiagnostics()} disabled={checking}>
              <RefreshCw size={14} className={cn(checking && "animate-spin")} /> Перепроверить
            </Button>
            {conn.error && <p className="text-xs text-danger">{conn.error}</p>}
          </CardContent>
        </Card>

        <Card className="animate-fade-up shadow-sm transition-shadow hover:shadow-md" style={{ animationDelay: "120ms" }}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Database size={17} className="text-primary" /> База данных
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {health ? (
              <>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">journal_mode</span>
                  <Badge className={health.journal_mode === "wal" ? "bg-success-bg text-success" : "bg-warning-bg text-warning"}>
                    {health.journal_mode}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">foreign_keys</span>
                  <Badge className={health.foreign_keys === 1 ? "bg-success-bg text-success" : "bg-danger-bg text-danger"}>
                    {health.foreign_keys === 1 ? "ON" : "OFF"}
                  </Badge>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Нет данных</p>
            )}
          </CardContent>
        </Card>

        <Card className="animate-fade-up shadow-sm transition-shadow hover:shadow-md" style={{ animationDelay: "180ms" }}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Info size={17} className="text-primary" /> Приложение
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-muted-foreground">
            {info ? (
              <>
                <div className="flex items-center gap-1">
                  <span className="truncate font-mono" title={info.db_path}>{info.db_path}</span>
                  <CopyBtn value={info.db_path} />
                </div>
                <div className="flex items-center gap-1">
                  <span className="truncate font-mono" title={info.logs_dir}>{info.logs_dir}</span>
                  <CopyBtn value={info.logs_dir} />
                </div>
              </>
            ) : (
              <p>Нет данных</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Лаборатория ошибок */}
      <Card className="animate-fade-up shadow-sm" style={{ animationDelay: "240ms" }}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Zap size={17} className="text-warning" /> Типизированные ошибки
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={errKind}
              onChange={(e) => setErrKind(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 font-mono text-sm outline-none focus:ring-2 focus:ring-ring"
            >
              {ERROR_KINDS.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
            <Button variant="destructive" onClick={() => void triggerError()}>
              Вызвать ошибку
            </Button>
          </div>
          {lastError && (
            <div className="rounded-md border border-danger/30 bg-danger-bg p-3 text-sm">
              <span className="font-mono font-medium text-danger">{lastError.kind}</span>
              <span className="ml-2 text-foreground">{lastError.message}</span>
            </div>
          )}
        </CardContent>
      </Card>
      
      <ServerProbe />
      
      {/* Дизайн-система */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="animate-fade-up shadow-sm" style={{ animationDelay: "300ms" }}>
          <CardHeader><CardTitle className="text-base">Кнопки и вердикты</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm">default</Button>
              <Button size="sm" variant="secondary">secondary</Button>
              <Button size="sm" variant="outline">outline</Button>
              <Button size="sm" variant="ghost">ghost</Button>
              <Button size="sm" variant="destructive">destructive</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <VerdictBadge level="acceptable" />
              <VerdictBadge level="needs_review" />
              <VerdictBadge level="unacceptable" />
            </div>
          </CardContent>
        </Card>

        <Card className="animate-fade-up shadow-sm" style={{ animationDelay: "360ms" }}>
          <CardHeader><CardTitle className="text-base">Палитра экспертов</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {EXPERT_COLORS.map((c, i) => (
                <span
                  key={c}
                  title={`Эксперт ${i + 1}: ${c}`}
                  className="h-8 w-8 rounded-md border border-border transition-transform hover:scale-110"
                  style={{ backgroundColor: c }}
                />
              ))}
              <span
                title={`Средний профиль: ${AVG_COLOR}`}
                className="h-8 w-8 rounded-md border-2 border-foreground transition-transform hover:scale-110"
                style={{ backgroundColor: AVG_COLOR }}
              />
            </div>
            <div className="space-y-1">
              <p className="text-2xl font-bold">Display 30 / 700</p>
              <p className="text-sm">Основной текст 14 / 400</p>
              <p className="font-mono text-sm font-medium">0.5313 · ρ_c = 0.993 · W = 0.85</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}