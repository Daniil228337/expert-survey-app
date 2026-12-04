import { BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { WeightRow } from "@/types/analysis";
import { cn } from "@/lib/utils";

export function RankingBlock({ rows }: { rows: WeightRow[] }) {
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 size={17} className="text-primary" /> Итоговое ранжирование
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted text-xs text-muted-foreground">
                <th className="w-12 px-2 py-2 text-left font-semibold">Ранг</th>
                <th className="px-2 py-2 text-left font-semibold">Объект</th>
                <th className="w-24 px-2 py-2 text-right font-semibold">Вес</th>
                <th className="w-20 px-2 py-2 text-right font-semibold">Доля</th>
                <th className="w-40 px-2 py-2 text-left font-semibold">Распределение</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.objectId}
                  className={cn(
                    "border-b border-border/60 transition-colors",
                    row.isLeader && "bg-success-bg",
                    row.isOutsider && !row.isLeader && "bg-muted"
                  )}
                >
                  <td className="px-2 py-2 font-mono text-muted-foreground">{row.rank}</td>
                  <td className="max-w-[240px] px-2 py-2">
                    <span className="block truncate" title={row.objectName}>
                      {row.objectName}
                    </span>
                  </td>
                  <td className="px-2 py-2 text-right font-mono font-medium">
                    {row.weight.toFixed(4)}
                  </td>
                  <td className="px-2 py-2 text-right font-mono text-muted-foreground">
                    {row.weightPercent.toFixed(1)}%
                  </td>
                  <td className="px-2 py-2">
                    <div className="h-2 overflow-hidden rounded-full bg-secondary">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          row.isLeader ? "bg-success" : "bg-primary"
                        )}
                        style={{ width: `${row.barPercent}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Лидер подсвечен зелёным, аутсайдер — серым. Сумма весов равна 1.
        </p>
      </CardContent>
    </Card>
  );
}