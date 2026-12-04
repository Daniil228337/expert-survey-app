use crate::analysis;
use crate::analysis::types::AnalysisView;
use crate::db::repositories::{responses, surveys};
use crate::error::AppError;
use crate::pipeline;
use crate::state::AppState;
use tauri::State;

/// Полный индивидуальный анализ одного ответа (Б4 §10).
#[tauri::command]
pub async fn analyze_response(
    state: State<'_, AppState>,
    response_id: String,
) -> Result<AnalysisView, AppError> {
    let record = responses::get(&state.db, &response_id)
        .await?
        .ok_or_else(|| AppError::Db(format!("Ответ {response_id} не найден")))?;
    let survey = surveys::get(&state.db, &record.survey_id)
        .await?
        .ok_or_else(|| AppError::SurveyNotFound(record.survey_id.clone()))?;
    let result = pipeline::get_or_compute(&state.db, &state.registry, &response_id).await?;
    let method = state
        .registry
        .get(&survey.method_id)
        .ok_or_else(|| AppError::UnknownMethod(survey.method_id.clone()))?;

    analysis::view_builder::build(
        &survey,
        &record,
        &result,
        method.display_name(),
        method.description(),
    )
}
