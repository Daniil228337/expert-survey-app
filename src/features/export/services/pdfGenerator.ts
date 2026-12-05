import { jsPDF } from "jspdf";
import { conclusionBlock } from "@/features/export/pdfBlocks/conclusionBlock";
import { rankingTable } from "@/features/export/pdfBlocks/rankingTable";
import { titleBlock } from "@/features/export/pdfBlocks/titleBlock";
import { verdictBlock } from "@/features/export/pdfBlocks/verdictBlock";
import { PdfCursor, drawHeadersFooters } from "@/features/export/pdfUtils/cursor";
import { loadPdfFonts, registerFonts } from "@/features/export/pdfUtils/fonts";
import type { AnalysisView } from "@/types/analysis";

/** Индивидуальный PDF: шапка → вердикт → таблица весов → заключение (Б7 §4.1). */
export async function generateIndividualPdf(analysis: AnalysisView): Promise<Uint8Array> {
  const fonts = await loadPdfFonts();

  const doc = new jsPDF({
    unit: "mm",
    format: "a4",
    orientation: "portrait",
    compress: true,
  });
  registerFonts(doc, fonts);

  const cursor = new PdfCursor(doc);
  titleBlock(cursor, analysis);
  verdictBlock(cursor, analysis.verdict);
  rankingTable(cursor, analysis.weightsTable);
  conclusionBlock(cursor, analysis.autoConclusion);

  drawHeadersFooters(doc, analysis.surveyName, "Индивидуальный отчёт");

  return new Uint8Array(doc.output("arraybuffer"));
}

/** Имя файла по Б7 §15.1: отчёт_{фамилия}_{дата}.pdf */
export function individualPdfFileName(analysis: AnalysisView): string {
  const surname = analysis.expertName.trim().split(/\s+/)[0] || "эксперт";
  const safe = surname.replace(/[\\/:*?"<>|]+/g, "_");
  const date = new Date().toISOString().slice(0, 10);
  return `отчёт_${safe}_${date}.pdf`;
}