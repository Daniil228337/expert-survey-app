use crate::error::AppError;
use sqlx::SqlitePool;
use std::path::PathBuf;

#[derive(Clone)]
pub struct AppDirs {
    pub data_dir: PathBuf,
    pub db_path: PathBuf,
    pub logs_dir: PathBuf,
}

pub struct AppState {
    pub db: SqlitePool,
    pub dirs: AppDirs,
}

/// Папка данных приложения. Берём уникальный путь, чтобы не
/// пересекаться с другими проектами в %APPDATA% (см. Журнал решений).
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
