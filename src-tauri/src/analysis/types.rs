use serde::Serialize;

/// Вердикт для отображения. Цвет и иконку НЕ передаём:
/// фронтенд берёт их из единого маппинга VERDICT_META (ДС §15.3).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VerdictView {
    pub level: String,
    pub reasons: Vec<String>,
    pub recommendations: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WeightRow {
    pub rank: u32,
    pub object_id: String,
    pub object_name: String,
    pub weight: f64,
    pub weight_percent: f64,
    pub bar_percent: f64,
    pub is_leader: bool,
    pub is_outsider: bool,
}

/// Согласованность. Варианты для парных и матричных методик
/// добавятся в Этапах 3–4.
#[derive(Debug, Clone, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum AgreementView {
    NotApplicable { reason: String },
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscriminationView {
    pub cv: f64,
    pub cv_interpretation: String,
    pub h_norm: f64,
    pub n_eff: f64,
    pub max_weight: f64,
    pub flags: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RawRankRow {
    pub object_id: String,
    pub object_name: String,
    pub rank: u32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum RawDataView {
    Ranking { ranking: Vec<RawRankRow> },
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Paragraph {
    pub kind: String,
    pub text: String,
    pub level: String,
}

/// Полный контракт индивидуального анализа (Б4 §3.2, §8.1).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalysisView {
    pub response_id: String,
    pub survey_id: String,
    pub expert_name: String,
    pub survey_name: String,
    pub method_id: String,
    pub method_display_name: String,
    pub completed_at: String,
    pub mode: String,
    pub config_version: u32,
    pub verdict: VerdictView,
    pub weights_table: Vec<WeightRow>,
    pub ranking_order: Vec<String>,
    pub agreement_view: AgreementView,
    pub discrimination_view: DiscriminationView,
    pub raw_data_view: RawDataView,
    pub auto_conclusion: Vec<Paragraph>,
    pub method_panels: Vec<String>,
}
