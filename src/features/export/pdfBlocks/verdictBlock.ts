import { drawText } from "@/features/export/pdfUtils/cursor";
import type { PdfCursor } from "@/features/export/pdfUtils/cursor";
import { PDF_COLORS } from "@/lib/pdfColors";
import { VERDICT_META } from "@/lib/verdict";
import type { VerdictView } from "@/types/analysis";

export function verdictBlock(c: PdfCursor, verdict: VerdictView): void {
  c.ensureSpace(36);
  drawText(c, "Вердикт", { size: 14, bold: true, gapAfter: 3 });

  const meta = VERDICT_META[verdict.level];
  drawText(c, meta.label, { size: 12, bold: true, color: meta.color, gapAfter: 3 });

  for (const reason of verdict.reasons) {
    drawText(c, `• ${reason}`, { size: 10.5, gapAfter: 1 });
  }

  if (verdict.recommendations.length > 0) {
    c.advance(2);
    drawText(c, "Рекомендации", { size: 10.5, bold: true, gapAfter: 2 });
    for (const item of verdict.recommendations) {
      drawText(c, `• ${item}`, { size: 10.5, color: PDF_COLORS.muted, gapAfter: 1 });
    }
  }
  c.advance(4);
}