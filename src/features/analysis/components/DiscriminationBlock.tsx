import { Activity } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DiscriminationView } from "@/types/analysis";

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-lg border border-border bg-background p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-lg font-semibold">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

export function DiscriminationBlock({ data }: { data: DiscriminationView }) {
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Activity size={17} className="text-primary" /> Различительная способность
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Metric
            label="CV (вариация)"
            value={data.cv.toFixed(3)}
            hint={`${data.cvInterpretation} дифференциация`}
          />
          <Metric
            label="H_norm (энтропия)"
            value={data.hNorm.toFixed(3)}
            hint="1.0 — веса не различаются"
          />
          <Metric
            label="n_eff"
            value={data.nEff.toFixed(2)}
            hint="эффективное число объектов"
          />
          <Metric
            label="Максимальный вес"
            value={data.maxWeight.toFixed(4)}
            hint="концентрация на объекте"
          />
        </div>
        {data.flags.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {data.flags.map((flag) => (
              <Badge key={flag} className="bg-warning-bg text-warning">
                {flag}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Отклонений не обнаружено: эксперт различает объекты по важности.
          </p>
        )}
      </CardContent>
    </Card>
  );
}