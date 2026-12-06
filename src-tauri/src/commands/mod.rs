pub mod analysis;
pub mod drafts;
pub mod export;
pub mod import;
pub mod methods;
pub mod offline;
pub mod publish;
pub mod responses;
pub mod surveys;

use crate::error::AppError;
use crate::state::AppState;
use tauri::State;

#[tauri::command]
pub fn ping() -> Result<String, AppError> {
    Ok("pong".to_string())
}

/// Версия и пути приложения (читает dirs).
#[tauri::command]
pub fn app_info(state: State<'_, AppState>) -> Result<serde_json::Value, AppError> {
    Ok(serde_json::json!({
        "version": env!("CARGO_PKG_VERSION"),
        "db_path": state.dirs.db_path.to_string_lossy(),
        "logs_dir": state.dirs.logs_dir.to_string_lossy(),
    }))
}

/// Проверка настроек пула: journal_mode и foreign_keys (П0.12).
#[tauri::command]
pub async fn db_health(state: State<'_, AppState>) -> Result<serde_json::Value, AppError> {
    let journal_mode: String = sqlx::query_scalar::<_, String>("PRAGMA journal_mode")
        .fetch_one(&state.db)
        .await?;
    let foreign_keys: i64 = sqlx::query_scalar::<_, i64>("PRAGMA foreign_keys")
        .fetch_one(&state.db)
        .await?;
    Ok(serde_json::json!({
        "journal_mode": journal_mode,
        "foreign_keys": foreign_keys,
    }))
}

/// Тестовая ошибка заданного вида — для проверки тоста на фронтенде (П0.14).
/// Конструирует все варианты AppError, чтобы ни один не был «мёртвым».
#[tauri::command]
pub fn force_error(kind: String) -> Result<String, AppError> {
    Err(match kind.as_str() {
        "SurveyNotFound" => AppError::SurveyNotFound("test-id".into()),
        "UnknownMethod" => AppError::UnknownMethod("test-method".into()),
        "InvalidResponse" => AppError::InvalidResponse("тестовая ошибка валидации".into()),
        "Computation" => AppError::Computation("тестовая ошибка расчёта".into()),
        "ServerAlreadyRunning" => AppError::ServerAlreadyRunning,
        "NoFreePort" => AppError::NoFreePort,
        "Io" => AppError::Io("тестовая ошибка файла".into()),
        "Internal" => AppError::Internal("тестовая внутренняя ошибка".into()),
        "Validation" => AppError::Validation(vec![crate::error::FieldError::new(
            "name",
            "REQUIRED",
            "тестовая ошибка поля",
        )]),
        _ => AppError::Db("тестовая ошибка БД".into()),
    })
}
