use super::state::ServerState;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::routing::get;
use axum::{Json, Router};
use serde_json::{json, Value};

/// Партия 1: только health. Остальные маршруты добавятся в партии 2.
/// CORS не нужен: HTML и API отдаёт один сервер с одного origin.
pub fn router(state: ServerState) -> Router {
    Router::new()
        .route("/api/s/{token}/health", get(health))
        .with_state(state)
}

/// GET /api/s/{token}/health (Б2 §3.5). Неверный токен → 404.
async fn health(
    State(state): State<ServerState>,
    Path(token): Path<String>,
) -> Result<Json<Value>, StatusCode> {
    if token != state.token {
        return Err(StatusCode::NOT_FOUND);
    }
    Ok(Json(json!({ "status": "ok" })))
}
