import { drawText } from "@/features/export/pdfUtils/cursor";
import type { PdfCursor } from "@/features/export/pdfUtils/cursor";
import { PDF_COLORS } from "@/lib/pdfColors";
import { formatDateTime } from "@/lib/format";
import type { AnalysisView } from "@/types/analysis";

export function titleBlock(c: PdfCursor, analysis: AnalysisView): void {
  drawText(c, "Заключение", { size: 18, bold: true, gapAfter: 2 });
  drawText(c, "Индивидуальный анализ экспертного ответа", {
    size: 10.5,
    color: PDF_COLORS.muted,
    gapAfter: 6,
  });

  const rows: Array<[string, string]> = [
    ["Опрос", analysis.surveyName],
    ["Эксперт", analysis.expertName],
    ["Методика", analysis.methodDisplayName],
    ["Дата ответа", formatDateTime(analysis.completedAt)],
    ["Режим получения", analysis.mode === "server" ? "сервер" : "офлайн"],
    ["Объектов оценки", String(analysis.weightsTable.length)],
    ["Версия конфигурации", String(analysis.configVersion)],
  ];

  for (const [label, value] of rows) {
    drawText(c, `${label}: ${value}`, { size: 10.5, gapAfter: 1 });
  }
  c.advance(4);
}