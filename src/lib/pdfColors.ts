/** Печатная палитра. Значения совпадают с токенами globals.css (ДС §2–3),
 *  чтобы цвет в документе и на экране означал одно и то же (правило X4). */
export const PDF_COLORS = {
  text: "#1E293B",
  muted: "#64748B",
  border: "#E2E8F0",
  warning: "#D97706",
  danger: "#DC2626",
  leaderBg: "#F0FDF4",
  outsiderBg: "#F8FAFC",
  tableHeadBg: "#64748B",
  white: "#FFFFFF",
} as const;

export function hexToRgb(hex: string): [number, number, number] {
  const v = hex.replace("#", "");
  return [
    parseInt(v.slice(0, 2), 16),
    parseInt(v.slice(2, 4), 16),
    parseInt(v.slice(4, 6), 16),
  ];
}