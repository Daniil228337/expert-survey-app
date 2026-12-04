import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, FileDown, Info, Wifi } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ConclusionBlock } from "@/features/analysis/components/ConclusionBlock";
import { DiscriminationBlock } from "@/features/analysis/components/DiscriminationBlock";
import { RankingBlock } from "@/features/analysis/components/RankingBlock";
import { RawDataBlock } from "@/features/analysis/components/RawDataBlock";
import { VerdictCard } from "@/features/analysis/components/VerdictCard";
import { formatDateTime } from "@/lib/format";
import { analyzeResponse } from "@/services/analysisService";
import { AppError } from "@/services/tauri";
import type { AnalysisView } from "@/types/analysis";

export function IndividualAnalysisPage() {
  const { responseId } = useParams<{ responseId: string }>();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState<AnalysisView | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!responseId) return;
    setLoading(true);
    analyzeResponse(responseId)
      .then(setAnalysis)
      .catch((e: unknown) => {
        toast.error(e instanceof AppError ? e.message : "Не удалось построить анализ");
      })
      .finally(() => setLoading(false));
  }, [responseId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-6">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <Card>
          <CardContent className="space-y-3 p-6 text-center">
            <p className="font-medium">Анализ недоступен</p>
            <p className="text-sm text-muted-foreground">
              Ответ не найден или не может быть рассчитан.
            </p>
            <Button variant="outline" onClick={() => navigate(-1)}>
              <ArrowLeft size={16} /> Назад
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-6">
      <Button variant="ghost" size="sm" onClick={() => navigate(`/surveys/${analysis.surveyId}/publish`)}>
        <ArrowLeft size={16} /> К ответам опроса
      </Button>

      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">{analysis.expertName}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="truncate" title={analysis.surveyName}>{analysis.surveyName}</span>
          <span>·</span>
          <span>{analysis.methodDisplayName}</span>
          <Badge variant="outline" className="gap-1 font-normal">
            {analysis.mode === "server" ? <Wifi size={12} /> : <FileDown size={12} />}
            {analysis.mode === "server" ? "сервер" : "офлайн"}
          </Badge>
          <span>·</span>
          <span>{formatDateTime(analysis.completedAt)}</span>
          <span className="font-mono text-xs">· конфиг v{analysis.configVersion}</span>
        </div>
      </header>

      {analysis.agreementView.kind === "not_applicable" && (
        <div className="flex items-start gap-2 rounded-md border border-border bg-muted p-3 text-xs text-muted-foreground">
          <Info size={14} className="mt-0.5 shrink-0" />
          <span>Согласованность не оценивается: {analysis.agreementView.reason}</span>
        </div>
      )}

      <VerdictCard verdict={analysis.verdict} />
      <RankingBlock rows={analysis.weightsTable} />
      <DiscriminationBlock data={analysis.discriminationView} />
      <RawDataBlock data={analysis.rawDataView} />
      <ConclusionBlock paragraphs={analysis.autoConclusion} />
    </div>
  );
}