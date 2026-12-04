use crate::methods::base::MethodResult;
use serde::Serialize;

/// Краткая сводка ответа для списков (Б2 §10).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResponseSummary {
    pub id: String,
    pub expert_name: String,
    pub mode: String,
    pub status: String,
    pub submitted_at: String,
    pub config_version: u32,
    pub duration_seconds: Option<u32>,
}

/// Полная строка таблицы responses (внутренний тип).
#[derive(Debug, Clone)]
pub struct ResponseRecord {
    pub id: String,
    pub survey_id: String,
    pub expert_name: String,
    pub mode: String,
    pub config_version: u32,
    pub schema_version: u32,
    pub raw_json: String,
    pub computed_json: Option<String>,
    pub method_version: Option<String>,
    pub status: String,
    pub submitted_at: String,
    pub duration_seconds: Option<u32>,
    pub created_at: String,
}

/// Полный ответ для индивидуального анализа: сырьё + вычисленный результат.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResponseFull {
    #[serde(flatten)]
    pub summary: ResponseSummary,
    pub survey_id: String,
    pub raw_json: String,
    pub computed: Option<MethodResult>,
    pub created_at: String,
}
