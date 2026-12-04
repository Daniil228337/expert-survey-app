use crate::db::repositories::responses;
use crate::domain::response::{ResponseFull, ResponseSummary};
use crate::error::AppError;
use crate::pipeline;
use crate::state::AppState;
use tauri::State;

#[tauri::command]
pub async fn list_responses(
    state: State<'_, AppState>,
    survey_id: String,
) -> Result<Vec<ResponseSummary>, AppError> {
    responses::list_by_survey(&state.db, &survey_id).await
}

/// Полный ответ: сырьё + результат (из кэша или свежий расчёт).
#[tauri::command]
pub async fn get_response(
    state: State<'_, AppState>,
    id: String,
) -> Result<ResponseFull, AppError> {
    let record = responses::get(&state.db, &id)
        .await?
        .ok_or_else(|| AppError::Db(format!("Ответ {id} не найден")))?;

    let computed = pipeline::get_or_compute(&state.db, &state.registry, &record.id)
        .await
        .ok();

    Ok(ResponseFull {
        summary: ResponseSummary {
            id: record.id.clone(),
            expert_name: record.expert_name.clone(),
            mode: record.mode.clone(),
            status: record.status.clone(),
            submitted_at: record.submitted_at.clone(),
            config_version: record.config_version,
            duration_seconds: record.duration_seconds,
        },
        survey_id: record.survey_id,
        raw_json: record.raw_json,
        computed,
        created_at: record.created_at,
    })
}

#[tauri::command]
pub async fn delete_response(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    responses::delete(&state.db, &id).await?;
    tracing::info!(response_id = %id, "Ответ удалён");
    Ok(())
}
