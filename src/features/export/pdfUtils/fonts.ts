import type { jsPDF } from "jspdf";
import { getPdfFonts } from "@/services/exportService";
import type { PdfFonts } from "@/services/exportService";

export const FONT_FAMILY = "Inter";

let cache: PdfFonts | null = null;

export async function loadPdfFonts(): Promise<PdfFonts> {
  cache ??= await getPdfFonts();
  return cache;
}

/** Подключает кириллический шрифт. Без него PDF генерировать нельзя (Б7 §19.3). */
export function registerFonts(doc: jsPDF, fonts: PdfFonts): void {
  doc.addFileToVFS("Inter-Regular.ttf", fonts.regularBase64);
  doc.addFont("Inter-Regular.ttf", FONT_FAMILY, "normal");
  doc.addFileToVFS("Inter-Bold.ttf", fonts.boldBase64);
  doc.addFont("Inter-Bold.ttf", FONT_FAMILY, "bold");

  const list = doc.getFontList() as Record<string, string[]>;
  if (!list[FONT_FAMILY] || list[FONT_FAMILY].length === 0) {
    throw new Error("Не удалось подключить шрифт с кириллицей. Экспорт отменён.");
  }
  doc.setFont(FONT_FAMILY, "normal");
}