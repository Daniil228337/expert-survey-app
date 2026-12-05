import autoTable from "jspdf-autotable";
import { PAGE } from "@/features/export/pdfUtils/cursor";
import type { PdfCursor } from "@/features/export/pdfUtils/cursor";
import { FONT_FAMILY } from "@/features/export/pdfUtils/fonts";
import { PDF_COLORS, hexToRgb } from "@/lib/pdfColors";
import type { WeightRow } from "@/types/analysis";

export function rankingTable(c: PdfCursor, rows: WeightRow[]): void {
  c.ensureSpace(40);

  autoTable(c.doc, {
    startY: c.y,
    head: [["Ранг", "Объект", "Вес", "Доля, %"]],
    body: rows.map((row) => [
      String(row.rank),
      row.objectName,
      row.weight.toFixed(4),
      row.weightPercent.toFixed(1),
    ]),
    margin: { left: PAGE.left, right: PAGE.right, top: PAGE.top, bottom: PAGE.bottom },
    styles: {
      font: FONT_FAMILY,
      fontSize: 9,
      cellPadding: 2,
      textColor: hexToRgb(PDF_COLORS.text),
      lineColor: hexToRgb(PDF_COLORS.border),
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: hexToRgb(PDF_COLORS.tableHeadBg),
      textColor: hexToRgb(PDF_COLORS.white),
      fontStyle: "bold",
    },
    columnStyles: {
      0: { cellWidth: 16, halign: "center" },
      1: { cellWidth: "auto" },
      2: { cellWidth: 26, halign: "right" },
      3: { cellWidth: 24, halign: "right" },
    },
    didParseCell: (data) => {
      if (data.section !== "body") return;
      const row = rows[data.row.index];
      if (!row) return;
      if (row.isLeader) {
        data.cell.styles.fillColor = hexToRgb(PDF_COLORS.leaderBg);
        data.cell.styles.fontStyle = "bold";
      } else if (row.isOutsider) {
        data.cell.styles.fillColor = hexToRgb(PDF_COLORS.outsiderBg);
      }
    },
  });

  const last = (c.doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
  c.y = (last?.finalY ?? c.y) + 4;

  c.ensureSpace(10);
  c.doc.setFont(FONT_FAMILY, "normal");
  c.doc.setFontSize(8);
  const [r, g, b] = hexToRgb(PDF_COLORS.muted);
  c.doc.setTextColor(r, g, b);
  c.doc.text(
    "Лидер выделен жирным и зелёным фоном, аутсайдер — серым. Сумма весов равна 1.",
    PAGE.left,
    c.y,
    { baseline: "top" }
  );
  c.advance(8);
}