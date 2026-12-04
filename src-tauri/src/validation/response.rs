use crate::domain::survey::Survey;
use crate::methods::base::Judgments;
use serde::Deserialize;
use std::collections::HashSet;

/// Поддерживаемая версия формата ответа (Б2 §6.4).
pub const SUPPORTED_SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Clone, Deserialize)]
pub struct ExpertInfoWire {
    pub name: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ResponseMetadataWire {
    pub mode: String,
    #[serde(default)]
    pub duration_seconds: Option<u32>,
}

/// Проводной формат ответа (Б2 §6.1, ключи snake_case).
#[derive(Debug, Clone, Deserialize)]
pub struct ExpertResponseWire {
    pub schema_version: u32,
    pub survey_uuid: String,
    pub method_id: String,
    pub config_version: u32,
    pub expert: ExpertInfoWire,
    pub submitted_at: String,
    pub judgments: serde_json::Value,
    #[serde(default)]
    pub metadata: Option<ResponseMetadataWire>,
}

/// Успешно проверенный ответ, готовый к записи.
#[derive(Debug)]
pub struct ValidatedResponse {
    pub file_name: String,
    pub raw: String,
    pub wire: ExpertResponseWire,
    pub expert_name: String,
    pub warnings: Vec<String>,
}

/// Проверки импорта по Б2 §8.2. Возвращает человекочитаемую причину ошибки.
pub fn parse_and_validate(
    file_name: &str,
    raw: &str,
    survey: &Survey,
) -> Result<ValidatedResponse, String> {
    // BOM иногда добавляют редакторы на Windows
    let raw = raw.strip_prefix('\u{feff}').unwrap_or(raw);

    let wire: ExpertResponseWire =
        serde_json::from_str(raw).map_err(|e| format!("Не удалось разобрать JSON: {e}"))?;

    if wire.schema_version > SUPPORTED_SCHEMA_VERSION {
        return Err(format!(
            "Формат ответа версии {} новее поддерживаемой ({}). Обновите приложение.",
            wire.schema_version, SUPPORTED_SCHEMA_VERSION
        ));
    }

    if wire.survey_uuid != survey.id {
        return Err("Файл принадлежит другому опросу (survey_uuid не совпадает)".into());
    }

    if wire.method_id != survey.method_id {
        return Err(format!(
            "Методика «{}» не совпадает с методикой опроса «{}»",
            wire.method_id, survey.method_id
        ));
    }

    let expert_name = wire.expert.name.trim().to_string();
    if expert_name.is_empty() {
        return Err("Имя эксперта пустое".into());
    }
    if expert_name.chars().count() > 200 {
        return Err("Имя эксперта длиннее 200 символов".into());
    }

    // Пересборка суждений по методике проверяет полноту и существование ID
    parse_judgments(&survey.method_id, &wire.judgments, survey)?;

    let mode = wire
        .metadata
        .as_ref()
        .map(|m| m.mode.as_str())
        .unwrap_or("offline");
    if mode != "offline" && mode != "server" {
        return Err(format!("Неизвестный режим получения ответа: «{mode}»"));
    }

    let mut warnings = Vec::new();
    if wire.config_version < survey.config_version {
        warnings.push(format!(
            "Ответ привязан к версии конфигурации {}, текущая версия опроса — {}",
            wire.config_version, survey.config_version
        ));
    } else if wire.config_version > survey.config_version {
        warnings.push(format!(
            "Версия конфигурации в ответе ({}) выше текущей версии опроса ({})",
            wire.config_version, survey.config_version
        ));
    }

    Ok(ValidatedResponse {
        file_name: file_name.to_string(),
        raw: raw.to_string(),
        wire,
        expert_name,
        warnings,
    })
}

/// Преобразование проводного формата суждений во внутренний тип.
/// Единая точка для импорта и пайплайна расчёта.
pub fn parse_judgments(
    method_id: &str,
    value: &serde_json::Value,
    survey: &Survey,
) -> Result<Judgments, String> {
    match method_id {
        "fishburne" => {
            #[derive(Deserialize)]
            struct RankingWire {
                ranking: Vec<String>,
            }
            let wire: RankingWire = serde_json::from_value(value.clone())
                .map_err(|_| "Ожидается объект с полем \"ranking\"".to_string())?;
            check_ranking(&wire.ranking, survey)?;
            Ok(Judgments::Ranking {
                ranking: wire.ranking,
            })
        }
        other => Err(format!("Методика «{other}» пока не поддерживается")),
    }
}

fn check_ranking(ranking: &[String], survey: &Survey) -> Result<(), String> {
    let config_ids: HashSet<&str> = survey
        .config
        .objects
        .iter()
        .map(|o| o.id.as_str())
        .collect();

    if ranking.len() != survey.config.objects.len() {
        return Err(format!(
            "В ранжировании {} объектов, ожидалось {}",
            ranking.len(),
            survey.config.objects.len()
        ));
    }

    let mut seen = HashSet::new();
    for id in ranking {
        if !config_ids.contains(id.as_str()) {
            return Err(format!("Объект {id} отсутствует в конфигурации опроса"));
        }
        if !seen.insert(id.as_str()) {
            return Err(format!("Объект {id} встречается в ранжировании дважды"));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::survey::{SurveyConfig, SurveyObject, SurveyStatus};

    fn test_survey() -> Survey {
        Survey {
            id: "survey-1".into(),
            name: "Тест".into(),
            description: None,
            method_id: "fishburne".into(),
            config: SurveyConfig {
                name: "Тест".into(),
                description: None,
                method: "fishburne".into(),
                objects: vec![
                    SurveyObject {
                        id: "obj-a".into(),
                        name: "А".into(),
                        description: String::new(),
                        order: 0,
                    },
                    SurveyObject {
                        id: "obj-b".into(),
                        name: "Б".into(),
                        description: String::new(),
                        order: 1,
                    },
                    SurveyObject {
                        id: "obj-c".into(),
                        name: "В".into(),
                        description: String::new(),
                        order: 2,
                    },
                ],
                instruction_text: String::new(),
                scale: None,
                method_specific: serde_json::json!({}),
            },
            config_version: 1,
            status: SurveyStatus::Draft,
            created_at: String::new(),
            updated_at: String::new(),
            published_at: None,
        }
    }

    fn valid_json() -> String {
        serde_json::json!({
            "schema_version": 1,
            "survey_uuid": "survey-1",
            "method_id": "fishburne",
            "config_version": 1,
            "expert": { "name": "Тестов Т.Т." },
            "submitted_at": "2026-12-04T14:00:00Z",
            "judgments": { "ranking": ["obj-a", "obj-b", "obj-c"] },
            "metadata": { "mode": "offline", "duration_seconds": 30 }
        })
        .to_string()
    }

    #[test]
    fn accepts_valid_response() {
        let validated = parse_and_validate("r.json", &valid_json(), &test_survey())
            .expect("валидный файл проходит");
        assert_eq!(validated.expert_name, "Тестов Т.Т.");
        assert!(validated.warnings.is_empty());
    }

    #[test]
    fn rejects_foreign_survey() {
        let mut json: serde_json::Value = serde_json::from_str(&valid_json()).unwrap();
        json["survey_uuid"] = serde_json::json!("other-survey");
        let err = parse_and_validate("r.json", &json.to_string(), &test_survey())
            .expect_err("чужой опрос отклоняется");
        assert!(err.contains("другому опросу"));
    }

    #[test]
    fn rejects_wrong_method() {
        let mut json: serde_json::Value = serde_json::from_str(&valid_json()).unwrap();
        json["method_id"] = serde_json::json!("saaty");
        let err = parse_and_validate("r.json", &json.to_string(), &test_survey())
            .expect_err("чужая методика отклоняется");
        assert!(err.contains("не совпадает с методикой"));
    }

    #[test]
    fn rejects_unknown_object_in_ranking() {
        let mut json: serde_json::Value = serde_json::from_str(&valid_json()).unwrap();
        json["judgments"]["ranking"] = serde_json::json!(["obj-a", "obj-b", "obj-x"]);
        let err = parse_and_validate("r.json", &json.to_string(), &test_survey())
            .expect_err("неизвестный объект отклоняется");
        assert!(err.contains("отсутствует в конфигурации"));
    }

    #[test]
    fn rejects_duplicate_object_in_ranking() {
        let mut json: serde_json::Value = serde_json::from_str(&valid_json()).unwrap();
        json["judgments"]["ranking"] = serde_json::json!(["obj-a", "obj-a", "obj-b"]);
        assert!(parse_and_validate("r.json", &json.to_string(), &test_survey()).is_err());
    }

    #[test]
    fn rejects_future_schema_version() {
        let mut json: serde_json::Value = serde_json::from_str(&valid_json()).unwrap();
        json["schema_version"] = serde_json::json!(2);
        let err = parse_and_validate("r.json", &json.to_string(), &test_survey())
            .expect_err("будущая версия схемы отклоняется");
        assert!(err.contains("Обновите приложение"));
    }

    #[test]
    fn warns_on_config_version_mismatch() {
        let mut json: serde_json::Value = serde_json::from_str(&valid_json()).unwrap();
        json["config_version"] = serde_json::json!(99);
        let validated = parse_and_validate("r.json", &json.to_string(), &test_survey())
            .expect("файл с другой версией конфига принимается с предупреждением");
        assert_eq!(validated.warnings.len(), 1);
    }
}
