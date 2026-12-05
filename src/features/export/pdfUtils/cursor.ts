import type { jsPDF } from "jspdf";
import { FONT_FAMILY } from "./fonts";
import { PDF_COLORS, hexToRgb } from "@/lib/pdfColors";

/** A4, поля по Б7 §6.1 (мм). */
export const PAGE = {
  width: 210,
  height: 297,
  left: 20,
  right: 15,
  top: 20,
  bottom: 20,
} as const;

const PT_TO_MM = 0.352778;

export class PdfCursor {
  readonly doc: jsPDF;
  y: number = PAGE.top;

  constructor(doc: jsPDF) {
    this.doc = doc;
  }

  get contentWidth(): number {
    return PAGE.width - PAGE.left - PAGE.right;
  }

  get limit(): number {
    return PAGE.height - PAGE.bottom;
  }

  ensureSpace(needed: number): void {
    if (this.y + needed > this.limit) this.newPage();
  }

  advance(delta: number): void {
    this.y += delta;
  }

  newPage(): void {
    this.doc.addPage();
    this.y = PAGE.top;
  }
}

export interface TextOptions {
  size?: number;
  bold?: boolean;
  color?: string;
  gapAfter?: number;
}

/** Пишет абзац с переносами и контролем пагинации. */
export function drawText(c: PdfCursor, text: string, opts: TextOptions = {}): void {
  const size = opts.size ?? 10.5;
  const lineHeight = size * PT_TO_MM * 1.35;
  const [r, g, b] = hexToRgb(opts.color ?? PDF_COLORS.text);

  c.doc.setFont(FONT_FAMILY, opts.bold ? "bold" : "normal");
  c.doc.setFontSize(size);
  c.doc.setTextColor(r, g, b);

  const lines = c.doc.splitTextToSize(text, c.contentWidth) as string[];
  for (const line of lines) {
    c.ensureSpace(lineHeight);
    c.doc.text(line, PAGE.left, c.y, { baseline: "top" });
    c.advance(lineHeight);
  }
  c.advance(opts.gapAfter ?? 2);
}

function truncate(doc: jsPDF, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && doc.getTextWidth(`${result}…`) > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
}

/** Колонтитулы и нумерация проставляются после сборки всех страниц. */
export function drawHeadersFooters(
  doc: jsPDF,
  surveyName: string,
  reportKind: string
): void {
  const pages = doc.getNumberOfPages();
  const generated = new Date().toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const [r, g, b] = hexToRgb(PDF_COLORS.muted);

  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFont(FONT_FAMILY, "normal");
    doc.setFontSize(8);
    doc.setTextColor(r, g, b);

    if (page > 1) {
      doc.text(truncate(doc, surveyName, 110), PAGE.left, 12, { baseline: "top" });
      doc.text(reportKind, PAGE.width - PAGE.right, 12, {
        align: "right",
        baseline: "top",
      });
    }

    doc.text(generated, PAGE.left, PAGE.height - 12, { baseline: "top" });
    doc.text(`- ${page} -`, PAGE.width / 2, PAGE.height - 12, {
      align: "center",
      baseline: "top",
    });
    doc.text("Экспертные системы оценивания", PAGE.width - PAGE.right, PAGE.height - 12, {
      align: "right",
      baseline: "top",
    });
  }
}