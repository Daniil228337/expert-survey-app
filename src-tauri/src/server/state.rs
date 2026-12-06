use crate::methods::registry::MethodRegistry;
use sqlx::SqlitePool;
use std::sync::Arc;
use tauri::AppHandle;

/// Состояние Axum-сервера (Б2 §11). Пул БД общий с командами организатора (П2.6).
/// db, registry и app начнут читаться обработчиками партии 2 (config/session/submit) —
/// тогда снять #[allow(dead_code)] (паттерн как в methods/base.rs).
#[derive(Clone)]
#[allow(dead_code)]
pub struct ServerState {
    pub db: SqlitePool,
    pub registry: Arc<MethodRegistry>,
    /// Для события response-submitted (партия 2). None — только в тестах.
    pub app: Option<AppHandle>,
    pub survey_id: String,
    /// Токен публикации опроса (surveys.publish_token), НЕ токен сессии эксперта.
    pub token: String,
}
