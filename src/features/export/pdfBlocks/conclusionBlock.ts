import { drawText } from "@/features/export/pdfUtils/cursor";
import type { PdfCursor } from "@/features/export/pdfUtils/cursor";
import { PDF_COLORS } from "@/lib/pdfColors";
import type { Paragraph } from "@/types/analysis";

export function conclusionBlock(c: PdfCursor, paragraphs: Paragraph[]): void {
  c.ensureSpace(28);
  drawText(c, "Автоматическое заключение", { size: 14, bold: true, gapAfter: 3 });

  for (const paragraph of paragraphs) {
    const color =
      paragraph.level === "critical"
        ? PDF_COLORS.danger
        : paragraph.level === "warning"
          ? PDF_COLORS.warning
          : PDF_COLORS.text;
    drawText(c, paragraph.text, { size: 10.5, color, gapAfter: 3 });
  }
}