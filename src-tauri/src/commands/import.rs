use crate::db::repositories::{responses, surveys};
use crate::domain::response::ResponseRecord;
use crate::domain::survey::Survey;
use crate::error::AppError;
use crate::pipeline;
use crate::state::AppState;
use crate::validation::response as rv;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::path::Path;
use tauri::State;

/// Политика обработки дубликатов эксперта.
#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DuplicatePolicy {
    /// Сканировать: вернуть конфликты, ничего не записывать.
    /// Если конфликтов нет — импортировать сразу.
    Ask,
    /// Заменить старые ответы (статус 'replaced').
    Replace,
    /// Пропустить дубликаты.
    Skip,
}

#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub imported: u32,
    pub replaced: u32,
    pub skipped: u32,
    pub errors: Vec<ImportFileError>,
    pub warnings: Vec<ImportFileWarning>,
    pub conflicts: Vec<ImportConflict>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportFileError {
    pub file: String,
    pub reason: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportFileWarning {
    pub file: String,
    pub message: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportConflict {
    pub file: String,
    pub expert_name: String,
    pub existing_response_id: String,
    pub existing_submitted_at: String,
}

/// Импорт офлайн-ответов (Б2 §4.3, §10).
#[tauri::command]
pub async fn import_responses(
    state: State<'_, AppState>,
    survey_id: String,
    file_paths: Vec<String>,
    duplicates: DuplicatePolicy,
) -> Result<ImportResult, AppError> {
    let survey = surveys::get(&state.db, &survey_id)
        .await?
        .ok_or_else(|| AppError::SurveyNotFound(survey_id.clone()))?;

    let mut result = ImportResult::default();

    // Фаза 1: чтение и валидация каждого файла независимо
    let mut candidates = Vec::new();
    for path_str in &file_paths {
        let file_name = Path::new(path_str)
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| path_str.clone());

        match read_and_validate(path_str, &file_name, &survey) {
            Ok(validated) => candidates.push(validated),
            Err(reason) => result.errors.push(ImportFileError {
                file: file_name,
                reason,
            }),
        }
    }

    // Фаза 2: одно имя внутри выбора — ошибка для всех, кроме первого
    let mut seen_names: HashSet<String> = HashSet::new();
    let mut unique_candidates = Vec::new();
    for candidate in candidates {
        let key = candidate.expert_name.to_lowercase();
        if seen_names.insert(key) {
            unique_candidates.push(candidate);
        } else {
            result.errors.push(ImportFileError {
                file: candidate.file_name,
                reason: format!(
                    "Эксперт «{}» встречается в выборе несколько раз",
                    candidate.expert_name
                ),
            });
        }
    }

    // Фаза 3: конфликты с уже имеющимися ответами
    let mut to_import = Vec::new();
    for candidate in unique_candidates {
        let existing =
            responses::find_active_by_expert(&state.db, &survey_id, &candidate.expert_name).await?;
        match &existing {
            Some(existing) if matches!(duplicates, DuplicatePolicy::Ask) => {
                result.conflicts.push(ImportConflict {
                    file: candidate.file_name,
                    expert_name: candidate.expert_name,
                    existing_response_id: existing.id.clone(),
                    existing_submitted_at: existing.submitted_at.clone(),
                });
            }
            _ => to_import.push((candidate, existing)),
        }
    }

    // Режим «спросить» с конфликтами: ничего не пишем, решение за пользователем
    if matches!(duplicates, DuplicatePolicy::Ask) && !result.conflicts.is_empty() {
        return Ok(result);
    }

    // Фаза 4: запись и расчёт
    for (candidate, existing) in to_import {
        if let Some(existing) = &existing {
            match duplicates {
                DuplicatePolicy::Skip => {
                    result.skipped += 1;
                    continue;
                }
                DuplicatePolicy::Replace | DuplicatePolicy::Ask => {
                    responses::set_status(&state.db, &existing.id, "replaced").await?;
                    result.replaced += 1;
                }
            }
        } else {
            result.imported += 1;
        }

        let metadata = candidate.wire.metadata.as_ref();
        let record = ResponseRecord {
            id: uuid::Uuid::new_v4().to_string(),
            survey_id: survey_id.clone(),
            expert_name: candidate.expert_name.clone(),
            mode: metadata
                .map(|m| m.mode.clone())
                .unwrap_or_else(|| "offline".to_string()),
            config_version: candidate.wire.config_version,
            schema_version: candidate.wire.schema_version,
            raw_json: candidate.raw,
            computed_json: None,
            method_version: None,
            status: "valid".to_string(),
            submitted_at: candidate.wire.submitted_at.clone(),
            duration_seconds: metadata.and_then(|m| m.duration_seconds),
            created_at: String::new(),
        };
        responses::insert(&state.db, &record).await?;

        for warning in &candidate.warnings {
            result.warnings.push(ImportFileWarning {
                file: candidate.file_name.clone(),
                message: warning.clone(),
            });
        }

        // Расчёт и кэш; сбой расчёта не теряет ответ — статус 'invalid' (Б3 §16.2)
        if let Err(e) =
            pipeline::compute_and_cache(&state.db, &state.registry, &record, &survey).await
        {
            responses::set_status(&state.db, &record.id, "invalid").await?;
            result.errors.push(ImportFileError {
                file: candidate.file_name,
                reason: format!("Ответ сохранён, но расчёт не выполнен: {e}"),
            });
        }
    }

    tracing::info!(
        survey_id = %survey_id,
        imported = result.imported,
        replaced = result.replaced,
        skipped = result.skipped,
        errors = result.errors.len(),
        "Импорт ответов завершён"
    );
    Ok(result)
}

fn read_and_validate(
    path_str: &str,
    file_name: &str,
    survey: &Survey,
) -> Result<rv::ValidatedResponse, String> {
    let path = Path::new(path_str);
    match path.extension().and_then(|e| e.to_str()) {
        Some(ext) if ext.eq_ignore_ascii_case("json") => {}
        _ => return Err("Файл не является .json".into()),
    }
    let raw =
        std::fs::read_to_string(path).map_err(|e| format!("Не удалось прочитать файл: {e}"))?;
    rv::parse_and_validate(file_name, &raw, survey)
}
