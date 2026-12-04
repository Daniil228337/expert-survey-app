import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VERDICT_META } from "@/lib/verdict";
import type { VerdictView } from "@/types/analysis";

const ICONS = { CheckCircle2, AlertTriangle, XCircle } as const;

export function VerdictCard({ verdict }: { verdict: VerdictView }) {
  const meta = VERDICT_META[verdict.level];
  const Icon = ICONS[meta.icon];

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-3 text-base">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-lg"
            style={{ backgroundColor: meta.bg, color: meta.color }}
          >
            <Icon size={20} />
          </span>
          <span>
            Вердикт:{" "}
            <span style={{ color: meta.color }}>{meta.label}</span>
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {verdict.reasons.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Основания
            </p>
            <ul className="space-y-1">
              {verdict.reasons.map((reason, index) => (
                <li key={index} className="flex gap-2">
                  <span className="text-muted-foreground">•</span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {verdict.recommendations.length > 0 && (
          <div className="rounded-md bg-muted p-3">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Рекомендации
            </p>
            <ul className="space-y-1">
              {verdict.recommendations.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}