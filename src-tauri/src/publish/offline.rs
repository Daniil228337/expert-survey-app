use crate::domain::survey::{Survey, SurveyConfig};
use crate::error::AppError;
use serde::Serialize;

const PAYLOAD_TOKEN: &str = "__SURVEY_PAYLOAD__";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct OfflinePayload<'a> {
    mode: &'static str,
    survey_id: &'a str,
    config_version: u32,
    config: &'a SurveyConfig,
}

/// Бандл анкеты: в dev читаем с диска (свежая сборка без перекомпиляции),
/// в release — вшитый в бинарник (Б2 §3.6, вариант А).
fn bundle_template() -> String {
    #[cfg(debug_assertions)]
    {
        let dev_path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("resources")
            .join("survey_bundle.html");
        if let Ok(html) = std::fs::read_to_string(&dev_path) {
            return html;
        }
    }
    include_str!("../../resources/survey_bundle.html").to_string()
}

pub fn render_offline_html(survey: &Survey) -> Result<String, AppError> {
    let template = bundle_template();
    if !template.contains(PAYLOAD_TOKEN) {
        return Err(AppError::Internal(
            "Бандл анкеты устарел (нет плейсхолдера конфигурации). Выполните: npm run build:survey"
                .into(),
        ));
    }

    let payload = OfflinePayload {
        mode: "offline",
        survey_id: &survey.id,
        config_version: survey.config_version,
        config: &survey.config,
    };
    // Экранируем закрывающие теги, чтобы данные не разорвали <script>
    let json = serde_json::to_string(&payload)?.replace("</", "<\\/");
    Ok(template.replace(PAYLOAD_TOKEN, &json))
}

pub fn suggested_file_name(survey_name: &str) -> String {
    let cleaned: String = survey_name
        .chars()
        .map(|c| {
            if "\\/:*?\"<>|".contains(c) || c == ' ' {
                '_'
            } else {
                c
            }
        })
        .collect();
    let trimmed = cleaned.trim_matches('_');
    let base = if trimmed.is_empty() {
        "survey"
    } else {
        trimmed
    };
    format!("survey_{base}.html")
}
