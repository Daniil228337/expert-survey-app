mod analysis;
mod commands;
mod db;
mod domain;
mod error;
mod export;
mod logging;
mod methods;
mod metrics;
mod pipeline;
mod publish;
mod server;
mod state;
mod validation;

use methods::fishburne::FishburneMethod;
use methods::registry::MethodRegistry;
use std::sync::Arc;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let dirs = state::resolve_dirs().expect("Не удалось определить папку данных");
    std::fs::create_dir_all(&dirs.data_dir).expect("Не удалось создать папку данных");
    std::fs::create_dir_all(&dirs.logs_dir).expect("Не удалось создать папку логов");
    let _log_guard = logging::init(&dirs.logs_dir);
    tracing::info!(version = env!("CARGO_PKG_VERSION"), "Запуск приложения");

    let registry = {
        let mut registry = MethodRegistry::new();
        registry.register(Box::new(FishburneMethod::new()));
        Arc::new(registry)
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .setup(move |app| {
            let db = tauri::async_runtime::block_on(db::init_db(&dirs))?;
            app.manage(state::AppState {
                db,
                dirs,
                registry,
                server: Arc::new(tokio::sync::Mutex::new(None)),
            });
            tracing::info!("Состояние приложения инициализировано");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::ping,
            commands::app_info,
            commands::db_health,
            commands::force_error,
            commands::surveys::save_survey,
            commands::surveys::get_survey,
            commands::surveys::list_surveys,
            commands::surveys::delete_survey,
            commands::surveys::duplicate_survey,
            commands::drafts::save_draft,
            commands::drafts::load_draft,
            commands::drafts::delete_draft,
            commands::methods::list_methods,
            commands::offline::generate_offline_html,
            commands::import::import_responses,
            commands::responses::list_responses,
            commands::responses::get_response,
            commands::responses::delete_response,
            commands::analysis::analyze_response,
            commands::export::get_pdf_fonts,
            commands::export::save_pdf_file,
            commands::publish::publish_to_server,
            commands::publish::unpublish,
            commands::publish::get_server_status
        ])
        .build(tauri::generate_context!())
        .expect("Ошибка запуска приложения")
        .run(|app, event| {
            // Graceful shutdown при выходе: порт не должен остаться занятым.
            if let tauri::RunEvent::Exit = event {
                let server = app.state::<state::AppState>().server.clone();
                tauri::async_runtime::block_on(async move {
                    if let Some(handle) = server.lock().await.take() {
                        handle.stop().await;
                    }
                });
            }
        });
}
