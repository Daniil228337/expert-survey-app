use crate::db::repositories::surveys as repo;
use crate::error::AppError;
use crate::publish;
use crate::state::AppState;
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

/// Генерирует автономный HTML-файл анкеты и сохраняет через нативный диалог.
/// Возвращает путь, либо None, если пользователь отменил сохранение.
#[tauri::command]
pub async fn generate_offline_html(
    app: AppHandle,
    state: State<'_, AppState>,
    survey_id: String,
) -> Result<Option<String>, AppError> {
    let survey = repo::get(&state.db, &survey_id)
        .await?
        .ok_or_else(|| AppError::SurveyNotFound(survey_id.clone()))?;

    let html = publish::offline::render_offline_html(&survey)?;
    let file_name = publish::offline::suggested_file_name(&survey.name);

    let saved = app
        .dialog()
        .file()
        .set_title("Сохранить офлайн-анкету")
        .set_file_name(&file_name)
        .add_filter("HTML", &["html"])
        .blocking_save_file();

    let Some(file_path) = saved else {
        return Ok(None);
    };
    let path = file_path
        .into_path()
        .map_err(|e| AppError::Io(e.to_string()))?;

    std::fs::write(&path, html)?;
    tracing::info!(survey_id = %survey.id, path = %path.display(), "Офлайн-анкета сохранена");
    Ok(Some(path.to_string_lossy().to_string()))
}
