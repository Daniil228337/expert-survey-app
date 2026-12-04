import { ListOrdered } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { RawDataView } from "@/types/analysis";

export function RawDataBlock({ data }: { data: RawDataView }) {
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ListOrdered size={17} className="text-primary" /> Исходные данные эксперта
        </CardTitle>
      </CardHeader>
      <CardContent>
        {data.kind === "ranking" ? (
          <ol className="space-y-1 text-sm">
            {data.ranking.map((row) => (
              <li key={row.objectId} className="flex items-center gap-3">
                <span className="w-6 text-right font-mono text-muted-foreground">
                  {row.rank}.
                </span>
                <span className="truncate" title={row.objectName}>
                  {row.objectName}
                </span>
                <span className="ml-auto truncate font-mono text-xs text-muted-foreground" title={row.objectId}>
                  {row.objectId.slice(0, 8)}…
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">Тип данных пока не поддерживается.</p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Сырые суждения неизменяемы: любой пересчёт выполняется из этих данных.
        </p>
      </CardContent>
    </Card>
  );
}