#![allow(dead_code)]
use crate::domain::survey::SurveyConfig;
use crate::error::AppError;
use crate::methods::base::{Judgments, MethodResult};
use crate::methods::registry::MethodRegistry;
use sqlx::SqlitePool;

/// Полный пайплайн расчёта: валидация → метод → вердикт.
pub async fn compute_response(
    pool: &SqlitePool,
    registry: &MethodRegistry,
    response_id: &str,
) -> Result<MethodResult, AppError> {
    // 1. Загрузить ответ
    let row = sqlx::query("SELECT raw_json, survey_id, config_version FROM responses WHERE id = ?")
        .bind(response_id)
        .fetch_optional(pool)
        .await?
        .ok_or_else(|| AppError::Db(format!("Ответ {} не найден", response_id)))?;

    let raw_json: String = sqlx::Row::try_get(&row, "raw_json")?;
    let survey_id: String = sqlx::Row::try_get(&row, "survey_id")?;
    let _config_version: i64 = sqlx::Row::try_get(&row, "config_version")?;

    // 2. Загрузить опрос
    let survey_row = sqlx::query("SELECT * FROM surveys WHERE id = ?")
        .bind(&survey_id)
        .fetch_optional(pool)
        .await?
        .ok_or_else(|| AppError::SurveyNotFound(survey_id.clone()))?;

    let config_json: String = sqlx::Row::try_get(&survey_row, "config_json")?;
    let config: SurveyConfig = serde_json::from_str(&config_json)
        .map_err(|e| AppError::Db(format!("Повреждённая конфигурация: {}", e)))?;

    // 3. Распарсить суждения
    let response: serde_json::Value = serde_json::from_str(&raw_json)
        .map_err(|e| AppError::InvalidResponse(format!("Невалидный JSON ответа: {}", e)))?;

    let method_id: String = response
        .get("method_id")
        .and_then(|v| v.as_str())
        .ok_or_else(|| AppError::InvalidResponse("Нет method_id в ответе".into()))?
        .to_string();

    let judgments: Judgments = serde_json::from_value(
        response
            .get("judgments")
            .cloned()
            .ok_or_else(|| AppError::InvalidResponse("Нет judgments в ответе".into()))?,
    )
    .map_err(|e| AppError::InvalidResponse(format!("Невалидные суждения: {}", e)))?;

    // 4. Получить методику из реестра
    let method = registry
        .get(&method_id)
        .ok_or_else(|| AppError::UnknownMethod(method_id.clone()))?;

    // 5. Вычислить
    let result = method
        .compute(&judgments, &config.objects, &config)
        .map_err(|e| AppError::Computation(e.to_string()))?;

    // 6. Сохранить результат в БД (кэш)
    let computed_json = serde_json::to_string(&result)
        .map_err(|e| AppError::Internal(format!("Ошибка сериализации: {}", e)))?;

    sqlx::query("UPDATE responses SET computed_json = ?, method_version = ? WHERE id = ?")
        .bind(&computed_json)
        .bind(&result.method_version)
        .bind(response_id)
        .execute(pool)
        .await?;

    Ok(result)
}
