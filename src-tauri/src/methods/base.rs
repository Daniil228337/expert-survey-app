#![allow(dead_code)]
use crate::domain::survey::{SurveyConfig, SurveyObject};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Идентификатор объекта (UUID-строка).
pub type ObjectId = String;

/// Результат методики расчёта весов.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MethodResult {
    /// Веса объектов в порядке объектов конфига (сумма = 1).
    pub weights: Vec<f64>,
    /// Веса по планам (только для двухплановых методик).
    pub plan_weights: Option<PlanWeights>,
    /// Согласованность: метрика, специфичная для методики.
    pub agreement: AgreementKind,
    /// Различительность: общая для всех методик.
    pub discrimination: DiscriminationMetrics,
    /// Вердикт: итоговая оценка качества ответа.
    pub verdict: Verdict,
    /// Типизированные детали для отчётов.
    pub details: MethodDetails,
    /// Версия методики, использованная для расчёта.
    pub method_version: String,
}

/// Веса по планам (для двухплановых методик).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanWeights {
    pub u_a: Vec<f64>,
    pub u_b: Vec<f64>,
}

/// Метрика согласованности (зависит от методики).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum AgreementKind {
    /// Для парных методик (CCC Лина).
    PairwiseCCC { rho_c: f64, r: f64, c_b: f64 },
    /// Для Саати (CR).
    SaatyCR {
        lambda_max: f64,
        ci: f64,
        cr: f64,
        ri: f64,
        threshold: f64,
    },
    /// Для LLSM (GCI).
    LlsmGCI { gci: f64, threshold: f64 },
    /// Для простых методик (не применима).
    NotApplicable { reason: String },
}

/// Метрики различительности (общие для всех методик).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscriminationMetrics {
    pub cv: f64,
    pub h_norm: f64,
    pub n_eff: f64,
    pub max_weight: f64,
    pub flags: Vec<DiscriminationFlag>,
}

/// Флаги различительности.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum DiscriminationFlag {
    FlatResponse,
    HighConcentration,
    LowDifferentiation,
}

/// Вердикт качества ответа.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Verdict {
    pub level: VerdictLevel,
    pub reasons: Vec<String>,
    pub recommendations: Vec<String>,
}

/// Уровень вердикта.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum VerdictLevel {
    Acceptable,
    NeedsReview,
    Unacceptable,
}

/// Детали методики для отчётов.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum MethodDetails {
    PairwiseAB {
        theta: Vec<f64>,
        rss: f64,
        residuals: Vec<f64>,
    },
    Matrix {
        matrix: Vec<Vec<f64>>,
        cr_ok: bool,
        gci_ok: bool,
    },
    Ranking {},
    Ratings {
        ratings: Vec<f64>,
    },
}

/// Сырые суждения эксперта (по методикам).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Judgments {
    /// Парные сравнения (два плана + холдаут).
    PairwiseAB {
        ranking: Vec<ObjectId>,
        plan_a: HashMap<String, f64>,
        plan_b: HashMap<String, f64>,
        holdout: Vec<HoldoutJudgment>,
    },
    /// Матрица парных сравнений (Саати, LLSM).
    Matrix { comparisons: HashMap<String, f64> },
    /// Ранжирование (Фишберн, обратные ранги).
    Ranking { ranking: Vec<ObjectId> },
    /// Прямые оценки (средние).
    Ratings { ratings: HashMap<ObjectId, f64> },
}

/// Холдаут-суждение (контрольная пара).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HoldoutJudgment {
    pub pair: String,
    pub score: f64,
}

/// Ошибка методики.
#[derive(Debug, thiserror::Error)]
pub enum MethodError {
    #[error("Некорректный ответ: {reason}")]
    InvalidResponse { reason: String },
    #[error("Некорректные суждения: {field} — {message}")]
    InvalidJudgments { field: String, message: String },
    #[error("Вырожденные данные: {reason}")]
    DegenerateData { reason: String },
    #[error("Ошибка расчёта: {reason}")]
    ComputationFailed { reason: String },
}

/// Интерфейс методики расчёта весов (Б3 §4.2).
pub trait WeightingMethod: Send + Sync {
    /// Идентификатор методики (например, "fishburne").
    fn id(&self) -> &str;

    /// Отображаемое имя (например, "Метод Фишберна").
    fn display_name(&self) -> &str;

    /// Описание методики.
    fn description(&self) -> &str;

    /// Тип входных данных.
    fn input_type(&self) -> &str;

    /// Шаги анкеты для конструктора.
    fn survey_steps(&self) -> Vec<SurveyStep>;

    /// Формула числа сравнений.
    fn comparisons_formula(&self, n: usize) -> String;

    /// Версия методики (семантическая).
    fn version(&self) -> &str;

    /// Вычисление весов и метрик из ответа эксперта.
    fn compute(
        &self,
        judgments: &Judgments,
        objects: &[SurveyObject],
        config: &SurveyConfig,
    ) -> Result<MethodResult, MethodError>;
}

/// Шаг анкеты (для конструктора).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SurveyStep {
    pub step_type: String,
    pub title: String,
}

/// Дескриптор методики (для фронтенда).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MethodDescriptor {
    pub id: String,
    pub display_name: String,
    pub description: String,
    pub input_type: String,
    pub complexity: String,
    pub comparisons_formula: String,
    pub survey_steps: Vec<SurveyStep>,
    pub has_scale: bool,
    pub has_holdout: bool,
}
