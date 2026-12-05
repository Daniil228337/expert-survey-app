use crate::error::AppError;
use crate::export::fonts;
use base64::Engine;
use serde::Serialize;
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

use crate::state::AppState;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfFonts {
    pub regular_base64: String,
    pub bold_base64: String,
}

/// Отдаёт шрифты с кириллицей для подключения в jsPDF.
#[tauri::command]
pub fn get_pdf_fonts(_state: State<'_, AppState>) -> Result<PdfFonts, AppError> {
    if !fonts::is_prepared() {
        return Err(AppError::Internal(
            "Шрифты для PDF не подготовлены. Выполните команду: npm run prepare:fonts".into(),
        ));
    }
    let engine = base64::engine::general_purpose::STANDARD;
    Ok(PdfFonts {
        regular_base64: engine.encode(fonts::regular()),
        bold_base64: engine.encode(fonts::bold()),
    })
}

/// Сохраняет байты PDF через нативный диалог. None — пользователь отменил.
#[tauri::command]
pub async fn save_pdf_file(
    app: AppHandle,
    bytes: Vec<u8>,
    suggested_name: String,
) -> Result<Option<String>, AppError> {
    if bytes.is_empty() {
        return Err(AppError::Internal("Пустой PDF-документ".into()));
    }

    let saved = app
        .dialog()
        .file()
        .set_title("Сохранить PDF-отчёт")
        .set_file_name(&suggested_name)
        .add_filter("PDF", &["pdf"])
        .blocking_save_file();

    let Some(file_path) = saved else {
        return Ok(None);
    };
    let path = file_path
        .into_path()
        .map_err(|e| AppError::Io(e.to_string()))?;

    std::fs::write(&path, &bytes)?;
    tracing::info!(path = %path.display(), size = bytes.len(), "PDF-отчёт сохранён");
    Ok(Some(path.to_string_lossy().to_string()))
}
