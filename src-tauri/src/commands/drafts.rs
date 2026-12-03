use crate::db::repositories::drafts as repo;
use crate::domain::draft::{DraftData, DraftRecord};
use crate::error::AppError;
use crate::state::AppState;
use tauri::State;
///
/// Сохраняет/обновляет черновик (Б1 §11). Возвращает ID черновика.
#[tauri::command]
pub async fn save_draft(
    state: State<'_, AppState>,
    draft: DraftData,
) -> Result<String, AppError> {
    let id = repo::save(&state.db, &draft).await?;
    tracing::debug!(draft_id = %id, survey_id = ?draft.survey_id, "Черновик сохранён");
    Ok(id)
}

/// Загружает черновик: survey_id = null — черновик нового опроса.
#[tauri::command]
pub async fn load_draft(
    state: State<'_, AppState>,
    survey_id: Option<String>,
) -> Result<Option<DraftRecord>, AppError> {
    repo::load(&state.db, survey_id.as_deref()).await
}

/// Удаляет черновик по ID.
#[tauri::command]
pub async fn delete_draft(
    state: State<'_, AppState>,
    draft_id: String,
) -> Result<(), AppError> {
    repo::delete(&state.db, &draft_id).await?;
    tracing::debug!(draft_id = %draft_id, "Черновик удалён");
    Ok(())
}   