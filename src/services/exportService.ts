import { call } from "@/services/tauri";

export interface PdfFonts {
  regularBase64: string;
  boldBase64: string;
}

export const getPdfFonts = () => call<PdfFonts>("get_pdf_fonts");

export const savePdfFile = (bytes: number[], suggestedName: string) =>
  call<string | null>("save_pdf_file", { bytes, suggestedName });