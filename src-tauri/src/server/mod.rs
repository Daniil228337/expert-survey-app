pub mod net;
pub mod routes;
pub mod state;

use crate::error::AppError;
use std::time::Duration;
use tokio::sync::oneshot;
use tokio::task::JoinHandle;

/// Запущенный HTTP-сервер анкет (Б8 §6.2).
pub struct ServerHandle {
    pub survey_id: String,
    pub token: String,
    pub port: u16,
    pub url: String,
    shutdown: Option<oneshot::Sender<()>>,
    join: Option<JoinHandle<()>>,
}

impl ServerHandle {
    /// Graceful shutdown с запасным таймаутом: порт обязан освободиться.
    pub async fn stop(mut self) {
        if let Some(tx) = self.shutdown.take() {
            let _ = tx.send(());
        }
        if let Some(mut join) = self.join.take() {
            if tokio::time::timeout(Duration::from_secs(5), &mut join)
                .await
                .is_err()
            {
                tracing::warn!("Сервер не остановился за 5 с — принудительное завершение");
                join.abort();
                let _ = join.await;
            }
        }
        tracing::info!(survey_id = %self.survey_id, "Сервер анкет остановлен");
    }
}

/// Поднимает сервер на свободном порту (Б2 §3.1–3.2).
pub async fn start(state: state::ServerState, primary_ip: &str) -> Result<ServerHandle, AppError> {
    let (listener, port) = net::bind_listener().await?;
    let survey_id = state.survey_id.clone();
    let token = state.token.clone();
    let url = format!("http://{primary_ip}:{port}/s/{token}");
    let router = routes::router(state);

    let (tx, rx) = oneshot::channel::<()>();
    let join = tokio::spawn(async move {
        let served = axum::serve(listener, router)
            .with_graceful_shutdown(async move {
                let _ = rx.await;
            })
            .await;
        if let Err(e) = served {
            tracing::error!(error = %e, "HTTP-сервер анкет завершился с ошибкой");
        }
    });

    tracing::info!(port, survey_id = %survey_id, token = %token, "HTTP-сервер анкет запущен");
    Ok(ServerHandle {
        survey_id,
        token,
        port,
        url,
        shutdown: Some(tx),
        join: Some(join),
    })
}

const TOKEN_ALPHABET: [char; 62] = [
    'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's',
    't', 'u', 'v', 'w', 'x', 'y', 'z', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L',
    'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', '0', '1', '2', '3', '4',
    '5', '6', '7', '8', '9',
];

/// Токен публикации: 8 символов base62 (Б2 §3.4).
pub fn generate_token() -> String {
    nanoid::nanoid!(8, &TOKEN_ALPHABET)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn token_is_8_base62_chars() {
        let t = generate_token();
        assert_eq!(t.len(), 8);
        assert!(t.chars().all(|c| c.is_ascii_alphanumeric()));
        assert_ne!(t, generate_token());
    }

    /// Один последовательный сценарий, чтобы тесты не дрались за порты.
    #[tokio::test]
    async fn port_scan_health_and_shutdown() {
        // 1. Занятый 8080 пропускается
        let blocker = tokio::net::TcpListener::bind("0.0.0.0:8080").await.ok();
        let handle = start(test_state().await, "127.0.0.1")
            .await
            .expect("сервер стартует");
        assert!((8080..=8100).contains(&handle.port));
        if blocker.is_some() {
            assert_ne!(handle.port, 8080);
        }

        // 2. health: 200 со своим токеном, 404 с чужим
        let ok = http_get(handle.port, &format!("/api/s/{}/health", handle.token)).await;
        assert!(ok.starts_with("HTTP/1.1 200"), "ответ: {ok}");
        assert!(ok.contains("\"status\":\"ok\""));
        let bad = http_get(handle.port, "/api/s/zzzzzzzz/health").await;
        assert!(bad.starts_with("HTTP/1.1 404"), "ответ: {bad}");

        // 3. Остановка освобождает порт
        let port = handle.port;
        handle.stop().await;
        assert!(tokio::net::TcpListener::bind(("0.0.0.0", port))
            .await
            .is_ok());

        // 4. Все порты заняты → NoFreePort
        drop(blocker);
        let mut blockers = Vec::new();
        for p in 8080..=8100 {
            if let Ok(l) = tokio::net::TcpListener::bind(("0.0.0.0", p)).await {
                blockers.push(l);
            }
        }
        assert!(matches!(
            start(test_state().await, "127.0.0.1").await,
            Err(AppError::NoFreePort)
        ));
    }

    async fn test_state() -> state::ServerState {
        let pool = sqlx::sqlite::SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .expect("тестовая БД");
        state::ServerState {
            db: pool,
            registry: std::sync::Arc::new(crate::methods::registry::MethodRegistry::new()),
            app: None,
            survey_id: "survey-test".into(),
            token: "abcd1234".into(),
        }
    }

    async fn http_get(port: u16, path: &str) -> String {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let mut stream = tokio::net::TcpStream::connect(("127.0.0.1", port))
            .await
            .expect("connect");
        let req = format!("GET {path} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n");
        stream.write_all(req.as_bytes()).await.expect("write");
        let mut buf = String::new();
        stream.read_to_string(&mut buf).await.expect("read");
        buf
    }
}
