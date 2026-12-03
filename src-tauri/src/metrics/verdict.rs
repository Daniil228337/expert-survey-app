#![allow(dead_code)]
use crate::methods::base::{DiscriminationFlag, DiscriminationMetrics, Verdict, VerdictLevel};

/// Формирование вердикта для простых методов (Б3 §14.2).
/// Для простых методов согласованность не применима,
/// вердикт определяется только различительностью.
pub fn simple_verdict(discrimination: &DiscriminationMetrics) -> Verdict {
    let mut reasons = Vec::new();
    let mut recommendations = Vec::new();

    // Плоский ответ — всегда Unacceptable
    if discrimination
        .flags
        .contains(&DiscriminationFlag::FlatResponse)
    {
        reasons.push("Плоский ответ: эксперт не различает объекты".into());
        recommendations.push("Рекомендуется повторить опрос или исключить эксперта".into());
        return Verdict {
            level: VerdictLevel::Unacceptable,
            reasons,
            recommendations,
        };
    }

    // Высокая концентрация — NeedsReview
    if discrimination
        .flags
        .contains(&DiscriminationFlag::HighConcentration)
    {
        reasons.push(format!(
            "Высокая концентрация: {}% веса сосредоточено на одном объекте",
            (discrimination.max_weight * 100.0).round()
        ));
        recommendations.push("Проверьте, не является ли это результатом непонимания задачи".into());
        return Verdict {
            level: VerdictLevel::NeedsReview,
            reasons,
            recommendations,
        };
    }

    // Низкая различительность — NeedsReview
    if discrimination.cv < 0.20 {
        reasons.push(format!(
            "Низкая различительность: CV = {:.2}",
            discrimination.cv
        ));
        recommendations.push("Эксперт слабо различает объекты по важности".into());
        return Verdict {
            level: VerdictLevel::NeedsReview,
            reasons,
            recommendations,
        };
    }

    // Норма
    reasons.push(format!(
        "Хорошая различительность: CV = {:.2}, эффективное число объектов = {:.1}",
        discrimination.cv, discrimination.n_eff
    ));
    recommendations.push("Результаты пригодны для дальнейшего анализа".into());

    Verdict {
        level: VerdictLevel::Acceptable,
        reasons,
        recommendations,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::methods::base::DiscriminationMetrics;

    #[test]
    fn flat_response_is_unacceptable() {
        let disc = DiscriminationMetrics {
            cv: 0.05,
            h_norm: 0.99,
            n_eff: 3.9,
            max_weight: 0.26,
            flags: vec![DiscriminationFlag::FlatResponse],
        };
        let verdict = simple_verdict(&disc);
        assert_eq!(verdict.level, VerdictLevel::Unacceptable);
    }

    #[test]
    fn normal_discrimination_is_acceptable() {
        let disc = DiscriminationMetrics {
            cv: 0.45,
            h_norm: 0.75,
            n_eff: 2.8,
            max_weight: 0.40,
            flags: vec![],
        };
        let verdict = simple_verdict(&disc);
        assert_eq!(verdict.level, VerdictLevel::Acceptable);
    }
}
