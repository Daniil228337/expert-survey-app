use crate::domain::survey::{ScaleConfig, SurveyObject};
use serde::{Deserialize, Serialize};

/// Полное состояние визарда конструктора (Б1 §8.3).
/// Хранится в drafts.wizard_data как JSON.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DraftData {
    #[serde(default)]
    pub method: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub objects: Vec<SurveyObject>,
    #[serde(default)]
    pub instruction_text: String,
    #[serde(default)]
    pub scale: Option<ScaleConfig>,
    #[serde(default)]
    pub method_specific: serde_json::Value,
    #[serde(default = "default_step")]
    pub current_step: u32,
    #[serde(default)]
    pub survey_id: Option<String>,
}

fn default_step() -> u32 {
    1
}

/// Черновик вместе с метаданными из БД.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DraftRecord {
    pub id: String,
    pub draft: DraftData,
    pub updated_at: String,
}
