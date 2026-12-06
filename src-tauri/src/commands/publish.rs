use crate::db::repositories::{responses, surveys};
use crate::error::{AppError, FieldError};
use crate::server::{self, net, state::ServerState};
use crate::state::AppState;
use serde::Serialize;
use tauri::{AppHandle, State};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublishInfo {
    pub url: String,
    pub port: u16,
    pub token: String,
    pub local_ips: Vec<String>,
    pub qr_svg: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerStatus {
    pub active: bool,
    pub survey_id: Option<String>,
    pub url: Option<String>,
    pub port: Option<u16>,
}

/// QR-код ссылки (Б2 §3.8). Цвета — токены ДС (правило X4).
fn qr_svg(url: &str) -> Result<String, AppError> {
    let code = qrcode::QrCode::new(url.as_bytes())
        .map_err(|e| AppError::Internal(format!("Не удалось построить QR-код: {e}")))?;
    Ok(code
        .render::<qrcode::render::svg::Color>()
        .min_dimensions(220, 220)
        .dark_color(qrcode::render::svg::Color("#1E293B"))
        .light_color(qrcode::render::svg::Color("#FFFFFF"))
        .build())
}

/// Поднимает сервер и публикует опрос (Б2 §3.1).
#[tauri::command]
pub async fn publish_to_server(
    app: AppHandle,
    state: State<'_, AppState>,
    survey_id: String,
) -> Result<PublishInfo, AppError> {
    let survey = surveys::get(&state.db, &survey_id)
        .await?
        .ok_or_else(|| AppError::SurveyNotFound(survey_id.clone()))?;
    if survey.status.as_str() == "archived" {
        return Err(AppError::Validation(vec![FieldError::new(
            "status",
            "ARCHIVED",
            "Архивный опрос нельзя опубликовать",
        )]));
    }

    let mut guard = state.server.lock().await;
    if let Some(handle) = guard.as_ref() {
        if handle.survey_id != survey_id {
            return Err(AppError::ServerAlreadyRunning);
        }
        // Повторная публикация того же опроса идемпотентна: тот же сервер и токен.
        return Ok(PublishInfo {
            url: handle.url.clone(),
            port: handle.port,
            token: handle.token.clone(),
            local_ips: net::local_ipv4s(),
            qr_svg: qr_svg(&handle.url)?,
        });
    }

    // Токен стабилен: генерируется один раз и хранится в БД (П2.3).
    let token = match surveys::get_publish_token(&state.db, &survey_id).await? {
        Some(t) if !t.is_empty() => t,
        _ => {
            let t = server::generate_token();
            surveys::set_publish_token(&state.db, &survey_id, &t).await?;
            t
        }
    };

    let ips = net::local_ipv4s();
    let primary = ips.first().cloned().unwrap_or_else(|| {
        tracing::warn!("Локальный IPv4 не найден — ссылка на 127.0.0.1 (доступна только этому ПК)");
        "127.0.0.1".to_string()
    });

    let server_state = ServerState {
        db: state.db.clone(),
        registry: state.registry.clone(),
        app: Some(app.clone()),
        survey_id: survey_id.clone(),
        token: token.clone(),
    };
    let handle = server::start(server_state, &primary).await?;
    surveys::set_published(&state.db, &survey_id, handle.port).await?;

    let info = PublishInfo {
        url: handle.url.clone(),
        port: handle.port,
        token: handle.token.clone(),
        local_ips: ips,
        qr_svg: qr_svg(&handle.url)?,
    };
    *guard = Some(handle);
    tracing::info!(survey_id = %survey_id, url = %info.url, "Опрос опубликован");
    Ok(info)
}

/// Останавливает сервер. Статус → draft только если ответов не было (Б2 §3.1).
#[tauri::command]
pub async fn unpublish(state: State<'_, AppState>, survey_id: String) -> Result<(), AppError> {
    let survey = surveys::get(&state.db, &survey_id)
        .await?
        .ok_or_else(|| AppError::SurveyNotFound(survey_id.clone()))?;

    let handle = {
        let mut guard = state.server.lock().await;
        match guard.as_ref() {
            Some(h) if h.survey_id == survey_id => guard.take(),
            _ => None,
        }
    };
    if let Some(h) = handle {
        h.stop().await;
    }

    let count = responses::count_by_survey(&state.db, &survey_id).await?;
    let to_draft = survey.status.as_str() == "published" && count == 0;
    surveys::mark_stopped(&state.db, &survey_id, to_draft).await?;
    tracing::info!(survey_id = %survey_id, responses = count, to_draft, "Публикация снята");
    Ok(())
}

/// Активность сервера — отдельный индикатор, не статус опроса (Журнал 2026-12-06).
#[tauri::command]
pub async fn get_server_status(state: State<'_, AppState>) -> Result<ServerStatus, AppError> {
    let guard = state.server.lock().await;
    Ok(match guard.as_ref() {
        Some(h) => ServerStatus {
            active: true,
            survey_id: Some(h.survey_id.clone()),
            url: Some(h.url.clone()),
            port: Some(h.port),
        },
        None => ServerStatus {
            active: false,
            survey_id: None,
            url: None,
            port: None,
        },
    })
}
