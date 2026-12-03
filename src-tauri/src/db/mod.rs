pub mod pool;
pub mod repositories;

use crate::error::AppError;
use crate::state::{AppDirs, AppState};
use std::path::Path;

pub async fn init_db(dirs: &AppDirs) -> Result<AppState, AppError> {
    // Бэкап ПЕРЕД миграциями (Б8 §8.3)
    if dirs.db_path.exists() {
        backup_db(&dirs.db_path, &dirs.data_dir)?;
    }

    let pool = pool::create_pool(&dirs.db_path).await?;
    sqlx::migrate!("./migrations").run(&pool).await?;
    tracing::info!(db = %dirs.db_path.display(), "БД готова, миграции применены");

    Ok(AppState {
        db: pool,
        dirs: dirs.clone(),
    })
}

fn backup_db(db_path: &Path, data_dir: &Path) -> Result<(), AppError> {
    let stamp = chrono::Local::now().format("%Y%m%d-%H%M%S");
    let backup_path = data_dir.join(format!("app_data.db.backup-{}", stamp));
    std::fs::copy(db_path, &backup_path)?;
    tracing::info!(backup = %backup_path.display(), "Создана резервная копия БД");

    // Храним максимум 3 последние копии
    let mut backups: Vec<_> = std::fs::read_dir(data_dir)?
        .filter_map(|e| e.ok())
        .filter(|e| {
            e.file_name()
                .to_string_lossy()
                .starts_with("app_data.db.backup-")
        })
        .collect();
    backups.sort_by_key(|e| e.file_name());
    while backups.len() > 3 {
        let oldest = backups.remove(0);
        let _ = std::fs::remove_file(oldest.path());
    }
    Ok(())
}
