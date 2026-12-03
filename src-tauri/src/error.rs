use serde::ser::SerializeStruct;

/// Ошибка валидации конкретного поля (Б1 §10.3).
#[derive(Debug, Clone, serde::Serialize)]
pub struct FieldError {
    pub field: String,
    pub code: String,
    pub message: String,
}

impl FieldError {
    pub fn new(
        field: impl Into<String>,
        code: impl Into<String>,
        message: impl Into<String>,
    ) -> Self {
        Self {
            field: field.into(),
            code: code.into(),
            message: message.into(),
        }
    }
}

/// Единый тип ошибки приложения (Б8 §7.1).
/// Сериализуется на фронтенд как { kind, message [, errors] }.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("Ошибка базы данных: {0}")]
    Db(String),
    #[error("Опрос не найден: {0}")]
    SurveyNotFound(String),
    #[error("Неизвестная методика: {0}")]
    UnknownMethod(String),
    #[error("Некорректный ответ эксперта: {0}")]
    InvalidResponse(String),
    #[error("Математическая ошибка: {0}")]
    Computation(String),
    #[error("Сервер уже запущен")]
    ServerAlreadyRunning,
    #[error("Нет свободного порта в диапазоне 8080–8100")]
    NoFreePort,
    #[error("Ошибка файла: {0}")]
    Io(String),
    #[error("Внутренняя ошибка: {0}")]
    Internal(String),
    #[error("Проверьте правильность заполнения полей")]
    Validation(Vec<FieldError>),
}

impl AppError {
    pub fn kind(&self) -> &'static str {
        match self {
            Self::Db(_) => "Db",
            Self::SurveyNotFound(_) => "SurveyNotFound",
            Self::UnknownMethod(_) => "UnknownMethod",
            Self::InvalidResponse(_) => "InvalidResponse",
            Self::Computation(_) => "Computation",
            Self::ServerAlreadyRunning => "ServerAlreadyRunning",
            Self::NoFreePort => "NoFreePort",
            Self::Io(_) => "Io",
            Self::Internal(_) => "Internal",
            Self::Validation(_) => "Validation",
        }
    }
}

impl serde::Serialize for AppError {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut s = serializer.serialize_struct("AppError", 3)?;
        s.serialize_field("kind", self.kind())?;
        s.serialize_field("message", &self.to_string())?;
        if let Self::Validation(errors) = self {
            s.serialize_field("errors", errors)?;
        }
        s.end()
    }
}

impl From<sqlx::Error> for AppError {
    fn from(e: sqlx::Error) -> Self {
        Self::Db(e.to_string())
    }
}

impl From<sqlx::migrate::MigrateError> for AppError {
    fn from(e: sqlx::migrate::MigrateError) -> Self {
        Self::Db(format!("Ошибка миграции: {e}"))
    }
}

impl From<std::io::Error> for AppError {
    fn from(e: std::io::Error) -> Self {
        Self::Io(e.to_string())
    }
}

impl From<serde_json::Error> for AppError {
    fn from(e: serde_json::Error) -> Self {
        Self::Internal(format!("Ошибка JSON: {e}"))
    }
}
