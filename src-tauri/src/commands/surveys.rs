use crate::db::repositories::surveys as repo;
use crate::domain::survey::{Survey, SurveyConfig, SurveyStatus, SurveySummary};
use crate::error::{AppError, FieldError};
use crate::state::AppState;
use crate::validation;
use tauri::State;

/// Создаёт новый опрос или обновляет существующий (Б1 §11).
#[tauri::command]
pub async fn save_survey(
    state: State<'_, AppState>,
    survey_id: Option<String>,
    config: SurveyConfig,
) -> Result<String, AppError> {
    let config = validation::survey::normalize(config);
    let errors = validation::survey::validate(&config);
    if !errors.is_empty() {
        return Err(AppError::Validation(errors));
    }

    match survey_id {
        None => {
            let id = uuid::Uuid::new_v4().to_string();
            let survey = Survey {
                name: config.name.clone(),
                description: config.description.clone(),
                method_id: config.method.clone(),
                config_version: 1,
                status: SurveyStatus::Draft,
                created_at: String::new(),
                updated_at: String::new(),
                published_at: None,
                id: id.clone(),
                config,
            };
            repo::insert(&state.db, &survey).await?;
            tracing::info!(survey_id = %id, name = %survey.name, "Опрос создан");
            Ok(id)
        }
        Some(id) => {
            let existing = repo::get(&state.db, &id)
                .await?
                .ok_or_else(|| AppError::SurveyNotFound(id.clone()))?;

            // Методика заблокирована после создания (Б1, сценарий 2)
            if config.method != existing.method_id {
                return Err(AppError::Validation(vec![FieldError::new(
                    "method",
                    "LOCKED",
                    "Методику существующего опроса изменить нельзя",
                )]));
            }

            let new_version = existing.config_version + 1;
            repo::update(&state.db, &id, &config, new_version).await?;
            tracing::info!(survey_id = %id, version = new_version, "Опрос обновлён");
            Ok(id)
        }
    }
}

#[tauri::command]
pub async fn get_survey(state: State<'_, AppState>, id: String) -> Result<Survey, AppError> {
    repo::get(&state.db, &id)
        .await?
        .ok_or(AppError::SurveyNotFound(id))
}

#[tauri::command]
pub async fn list_surveys(state: State<'_, AppState>) -> Result<Vec<SurveySummary>, AppError> {
    repo::list(&state.db).await
}

#[tauri::command]
pub async fn delete_survey(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    repo::delete(&state.db, &id).await?;
    tracing::info!(survey_id = %id, "Опрос удалён");
    Ok(())
}

/// Дублирует опрос: новый UUID, «Копия: …», статус draft, версии 1 (Б1 §9.2).
#[tauri::command]
pub async fn duplicate_survey(state: State<'_, AppState>, id: String) -> Result<String, AppError> {
    let source = repo::get(&state.db, &id)
        .await?
        .ok_or_else(|| AppError::SurveyNotFound(id.clone()))?;

    let new_id = uuid::Uuid::new_v4().to_string();
    let copy = Survey {
        name: format!("Копия: {}", source.name),
        description: source.description.clone(),
        method_id: source.method_id.clone(),
        config: source.config.clone(),
        config_version: 1,
        status: SurveyStatus::Draft,
        created_at: String::new(),
        updated_at: String::new(),
        published_at: None,
        id: new_id.clone(),
    };
    repo::insert(&state.db, &copy).await?;
    tracing::info!(from = %id, to = %new_id, "Опрос продублирован");
    Ok(new_id)
}
