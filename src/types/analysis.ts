export interface VerdictView {
  level: "acceptable" | "needs_review" | "unacceptable";
  reasons: string[];
  recommendations: string[];
}

export interface WeightRow {
  rank: number;
  objectId: string;
  objectName: string;
  weight: number;
  weightPercent: number;
  barPercent: number;
  isLeader: boolean;
  isOutsider: boolean;
}

export type AgreementView = { kind: "not_applicable"; reason: string };

export interface DiscriminationView {
  cv: number;
  cvInterpretation: string;
  hNorm: number;
  nEff: number;
  maxWeight: number;
  flags: string[];
}

export interface RawRankRow {
  objectId: string;
  objectName: string;
  rank: number;
}

export type RawDataView = { kind: "ranking"; ranking: RawRankRow[] };

export interface Paragraph {
  kind: string;
  text: string;
  level: "normal" | "warning" | "critical";
}

export interface AnalysisView {
  responseId: string;
  surveyId: string;
  expertName: string;
  surveyName: string;
  methodId: string;
  methodDisplayName: string;
  completedAt: string;
  mode: "server" | "offline";
  configVersion: number;
  verdict: VerdictView;
  weightsTable: WeightRow[];
  rankingOrder: string[];
  agreementView: AgreementView;
  discriminationView: DiscriminationView;
  rawDataView: RawDataView;
  autoConclusion: Paragraph[];
  methodPanels: string[];
}