use crate::db::repositories::{responses, surveys};
use crate::domain::response::ResponseRecord;
use crate::domain::survey::Survey;
use crate::error::AppError;
use crate::methods::base::MethodResult;
use crate::methods::registry::MethodRegistry;
use crate::validation::response as response_validation;
use sqlx::SqlitePool;

/// Расчёт с кэшированием (Б3 §12, §17).
/// Кэш используется только при совпадении версии методики (Б3 §15.2).
pub async fn get_or_compute(
    pool: &SqlitePool,
    registry: &MethodRegistry,
    response_id: &str,
) -> Result<MethodResult, AppError> {
    let record = responses::get(pool, response_id)
        .await?
        .ok_or_else(|| AppError::Db(format!("Ответ {response_id} не найден")))?;
    let survey = surveys::get(pool, &record.survey_id)
        .await?
        .ok_or_else(|| AppError::SurveyNotFound(record.survey_id.clone()))?;

    let method = registry
        .get(&survey.method_id)
        .ok_or_else(|| AppError::UnknownMethod(survey.method_id.clone()))?;

    if let (Some(json), Some(version)) = (&record.computed_json, &record.method_version) {
        if version == method.version() {
            if let Ok(cached) = serde_json::from_str::<MethodResult>(json) {
                return Ok(cached);
            }
        }
    }

    compute_and_cache(pool, registry, &record, &survey).await
}

/// Полный цикл: суждения → методика → контроль нормировки → кэш.
pub async fn compute_and_cache(
    pool: &SqlitePool,
    registry: &MethodRegistry,
    record: &ResponseRecord,
    survey: &Survey,
) -> Result<MethodResult, AppError> {
    let method = registry
        .get(&survey.method_id)
        .ok_or_else(|| AppError::UnknownMethod(survey.method_id.clone()))?;

    // Проводной формат → внутренние суждения
    let wire: serde_json::Value = serde_json::from_str(&record.raw_json)
        .map_err(|e| AppError::InvalidResponse(format!("JSON ответа повреждён: {e}")))?;
    let judgments_value = wire
        .get("judgments")
        .cloned()
        .ok_or_else(|| AppError::InvalidResponse("В ответе нет поля \"judgments\"".into()))?;
    let judgments =
        response_validation::parse_judgments(&survey.method_id, &judgments_value, survey)
            .map_err(AppError::InvalidResponse)?;

    // Расчёт методики
    let result = method
        .compute(&judgments, &survey.config.objects, &survey.config)
        .map_err(|e| AppError::Computation(e.to_string()))?;

    // Контроль нормировки
    let sum: f64 = result.weights.iter().sum();
    if (sum - 1.0).abs() > 1e-9 {
        return Err(AppError::Computation(format!(
            "Сумма весов после расчёта = {sum} ≠ 1"
        )));
    }

    // Кэш (Б3 §17): результат + версия методики
    let computed_json = serde_json::to_string(&result)?;
    responses::update_computed(pool, &record.id, &computed_json, method.version()).await?;
    tracing::info!(
        response_id = %record.id,
        method_version = method.version(),
        "Результат рассчитан и закэширован"
    );

    Ok(result)
}
