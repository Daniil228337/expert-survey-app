use crate::domain::survey::{ScaleConfig, SurveyConfig};
use crate::error::FieldError;
use std::collections::HashSet;

/// Подготовка конфига перед валидацией и сохранением.
/// Объектам без идентификатора назначает UUID (задача 1.6).
pub fn normalize(mut config: SurveyConfig) -> SurveyConfig {
    for object in &mut config.objects {
        if object.id.trim().is_empty() {
            object.id = uuid::Uuid::new_v4().to_string();
        }
    }
    config
}

/// Правила из Б1 §10. Возвращает список ошибок полей (пустой = валидно).
pub fn validate(config: &SurveyConfig) -> Vec<FieldError> {
    let mut errors = Vec::new();

    // Название
    if config.name.trim().is_empty() {
        errors.push(FieldError::new("name", "REQUIRED", "Название обязательно"));
    } else if config.name.chars().count() > 200 {
        errors.push(FieldError::new(
            "name",
            "MAX_LENGTH",
            "Название — не более 200 символов",
        ));
    }

    // Объекты
    if config.objects.len() < 2 {
        errors.push(FieldError::new("objects", "MIN_2", "Минимум 2 объекта"));
    }
    let mut seen_ids = HashSet::new();
    for (i, object) in config.objects.iter().enumerate() {
        if object.name.trim().is_empty() {
            errors.push(FieldError::new(
                format!("objects[{i}].name"),
                "REQUIRED",
                "Название объекта не может быть пустым",
            ));
        } else if object.name.chars().count() > 100 {
            errors.push(FieldError::new(
                format!("objects[{i}].name"),
                "MAX_LENGTH",
                "Название объекта — не более 100 символов",
            ));
        }
        if object.description.chars().count() > 500 {
            errors.push(FieldError::new(
                format!("objects[{i}].description"),
                "MAX_LENGTH",
                "Описание объекта — не более 500 символов",
            ));
        }
        if !seen_ids.insert(object.id.as_str()) {
            errors.push(FieldError::new(
                format!("objects[{i}].id"),
                "DUPLICATE_ID",
                "Идентификаторы объектов должны быть уникальными",
            ));
        }
    }

    // Инструкция
    if config.instruction_text.chars().count() > 2000 {
        errors.push(FieldError::new(
            "instructionText",
            "MAX_LENGTH",
            "Инструкция — не более 2000 символов",
        ));
    }

    // Шкала (если есть)
    if let Some(scale) = &config.scale {
        validate_scale(scale, &mut errors);
    }

    // Ограничения по методикам
    let n = config.objects.len();
    match config.method.as_str() {
        "saaty" | "llsm" if n > 15 => {
            errors.push(FieldError::new(
                "objects",
                "MAX_OBJECTS",
                "Для матричных методик — не более 15 объектов",
            ));
        }
        "means" if config.scale.is_none() => {
            errors.push(FieldError::new(
                "scale",
                "REQUIRED",
                "Для метода прямых оценок шкала обязательна",
            ));
        }
        _ => {}
    }

    errors
}

fn validate_scale(scale: &ScaleConfig, errors: &mut Vec<FieldError>) {
    if scale.min >= scale.max {
        errors.push(FieldError::new(
            "scale",
            "MIN_MAX",
            "Минимум должен быть меньше максимума",
        ));
    }
    if scale.step <= 0.0 {
        errors.push(FieldError::new(
            "scale",
            "STEP",
            "Шаг должен быть положительным",
        ));
    }
    for key in scale.labels.keys() {
        match key.parse::<f64>() {
            Ok(value) if value < scale.min || value > scale.max => {
                errors.push(FieldError::new(
                    "scale.labels",
                    "LABEL_RANGE",
                    format!("Метка «{key}» вне диапазона шкалы"),
                ));
            }
            Err(_) => {
                errors.push(FieldError::new(
                    "scale.labels",
                    "LABEL_FORMAT",
                    format!("Значение метки «{key}» должно быть числом"),
                ));
            }
            _ => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::survey::SurveyObject;

    fn object(id: &str, name: &str) -> SurveyObject {
        SurveyObject {
            id: id.into(),
            name: name.into(),
            description: String::new(),
            order: 0,
        }
    }

    #[test]
    fn normalize_assigns_uuid_to_empty_ids() {
        let config = SurveyConfig {
            name: "Тест".into(),
            description: None,
            method: "fishburne".into(),
            objects: vec![object("", "А"), object("", "Б")],
            instruction_text: String::new(),
            scale: None,
            method_specific: serde_json::json!({}),
        };
        let normalized = normalize(config);
        assert!(normalized.objects.iter().all(|o| !o.id.is_empty()));
        let first = &normalized.objects[0].id;
        let second = &normalized.objects[1].id;
        assert_ne!(first, second);
    }

    #[test]
    fn validate_catches_empty_name_and_single_object() {
        let config = SurveyConfig {
            name: String::new(),
            description: None,
            method: "fishburne".into(),
            objects: vec![object("obj-a", "А")],
            instruction_text: String::new(),
            scale: None,
            method_specific: serde_json::json!({}),
        };
        let errors = validate(&config);
        assert!(errors
            .iter()
            .any(|e| e.code == "REQUIRED" && e.field == "name"));
        assert!(errors.iter().any(|e| e.code == "MIN_2"));
    }
}
