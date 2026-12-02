export const VERDICT_META = {
  acceptable: {
    color: "#16A34A",
    bg: "#F0FDF4",
    icon: "CheckCircle2" as const,
    label: "Согласован",
  },
  needs_review: {
    color: "#D97706",
    bg: "#FFFBEB",
    icon: "AlertTriangle" as const,
    label: "Требует анализа",
  },
  unacceptable: {
    color: "#DC2626",
    bg: "#FEF2F2",
    icon: "XCircle" as const,
    label: "Непригоден",
  },
} as const;

export type VerdictLevel = keyof typeof VERDICT_META;