use crate::error::AppError;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Объект сравнения. Идентифицируется UUID, а НЕ позицией в списке (сквозное правило X3).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SurveyObject {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub description: String,
    pub order: u32,
}

/// Шкала оценок (для методик со шкалой).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScaleConfig {
    pub min: f64,
    pub max: f64,
    pub step: f64,
    #[serde(default)]
    pub labels: HashMap<String, String>,
}

/// Полная конфигурация опроса (хранится в surveys.config_json).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SurveyConfig {
    pub name: String,
    #[serde(default)]
    pub description: Option<String>,
    pub method: String,
    pub objects: Vec<SurveyObject>,
    #[serde(default)]
    pub instruction_text: String,
    #[serde(default)]
    pub scale: Option<ScaleConfig>,
    #[serde(default)]
    pub method_specific: serde_json::Value,
}

/// Статус опроса. В БД хранится строкой (проверено CHECK-ограничением).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SurveyStatus {
    Draft,
    Published,
    Archived,
}

impl SurveyStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Draft => "draft",
            Self::Published => "published",
            Self::Archived => "archived",
        }
    }

    pub fn parse(value: &str) -> Result<Self, AppError> {
        match value {
            "draft" => Ok(Self::Draft),
            "published" => Ok(Self::Published),
            "archived" => Ok(Self::Archived),
            other => Err(AppError::Db(format!("Неизвестный статус опроса: {other}"))),
        }
    }
}

/// Полный опрос (для открытия и редактирования).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Survey {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub method_id: String,
    pub config: SurveyConfig,
    pub config_version: u32,
    pub status: SurveyStatus,
    pub created_at: String,
    pub updated_at: String,
    pub published_at: Option<String>,
}

/// Сводка для списка опросов (без полного конфига).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SurveySummary {
    pub id: String,
    pub name: String,
    pub method_id: String,
    pub status: SurveyStatus,
    pub objects_count: u32,
    pub responses_count: u32,
    pub created_at: String,
    pub updated_at: String,
}
