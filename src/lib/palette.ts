export const EXPERT_COLORS = [
  "#1890FF", "#52C41A", "#FAAD14", "#EB2F96",
  "#722ED1", "#13C2C2", "#FA8C16", "#2F54EB",
  "#A0D911", "#F5222D", "#597EF7", "#9254DE",
];

export const AVG_COLOR = "#FF4D4F";

export const expertColor = (i: number): string =>
  EXPERT_COLORS[i % EXPERT_COLORS.length];