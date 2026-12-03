use crate::error::AppError;
use crate::methods::registry::MethodRegistry;
use sqlx::SqlitePool;
use std::path::PathBuf;
use std::sync::Arc;

#[derive(Clone)]
pub struct AppDirs {
    pub data_dir: PathBuf,
    pub db_path: PathBuf,
    pub logs_dir: PathBuf,
}

/// Состояние приложения (Б8 §6.2).
/// Поле server появится в Этапе 2.
pub struct AppState {
    pub db: SqlitePool,
    pub dirs: AppDirs,
    pub registry: Arc<MethodRegistry>,
}

/// Папка данных приложения: %APPDATA%/expert-survey-app
/// (решение от 2026-12-02, см. Журнал решений).
pub fn resolve_dirs() -> Result<AppDirs, AppError> {
    let appdata = std::env::var("APPDATA")
        .map_err(|_| AppError::Internal("Не удалось определить переменную APPDATA".into()))?;
    let data_dir = PathBuf::from(appdata).join("expert-survey-app");
    Ok(AppDirs {
        db_path: data_dir.join("app_data.db"),
        logs_dir: data_dir.join("logs"),
        data_dir,
    })
}
