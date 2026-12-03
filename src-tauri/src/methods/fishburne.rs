#![allow(dead_code)]
use crate::domain::survey::{SurveyConfig, SurveyObject};
use crate::methods::base::*;
use crate::metrics::{discrimination::compute_discrimination, verdict::simple_verdict};
use std::collections::HashMap;

/// Метод Фишберна: веса из рангов (Б3 §8).
pub struct FishburneMethod;

impl FishburneMethod {
    pub fn new() -> Self {
        Self
    }
}

impl WeightingMethod for FishburneMethod {
    fn id(&self) -> &str {
        "fishburne"
    }

    fn display_name(&self) -> &str {
        "Метод Фишберна"
    }

    fn description(&self) -> &str {
        "Эксперт ранжирует объекты по важности. Веса вычисляются по формуле: w_i = (n - r_i + 1) / (n(n+1)/2)."
    }

    fn input_type(&self) -> &str {
        "ranking"
    }

    fn survey_steps(&self) -> Vec<SurveyStep> {
        vec![SurveyStep {
            step_type: "ranking".to_string(),
            title: "Ранжирование объектов".to_string(),
        }]
    }

    fn comparisons_formula(&self, _n: usize) -> String {
        "0".to_string()
    }

    fn version(&self) -> &str {
        "1.0.0"
    }

    fn compute(
        &self,
        judgments: &Judgments,
        objects: &[SurveyObject],
        _config: &SurveyConfig,
    ) -> Result<MethodResult, MethodError> {
        // Извлечь ранжирование
        let ranking = match judgments {
            Judgments::Ranking { ranking } => ranking,
            _ => {
                return Err(MethodError::InvalidJudgments {
                    field: "ranking".into(),
                    message: "Ожидается ранжирование для метода Фишберна".into(),
                })
            }
        };

        let n = objects.len();
        if n < 2 {
            return Err(MethodError::InvalidResponse {
                reason: "Минимум 2 объекта для расчёта".into(),
            });
        }

        // Построить маппинг object_id -> rank (1-based)
        let mut rank_map: HashMap<&str, usize> = HashMap::new();
        for (i, obj_id) in ranking.iter().enumerate() {
            rank_map.insert(obj_id.as_str(), i + 1);
        }

        // Проверить, что все объекты из конфига есть в ранжировании
        for obj in objects {
            if !rank_map.contains_key(obj.id.as_str()) {
                return Err(MethodError::InvalidJudgments {
                    field: "ranking".into(),
                    message: format!("Объект {} отсутствует в ранжировании", obj.id),
                });
            }
        }

        // Вычислить веса по формуле Фишберна
        let sum_ranks = (n * (n + 1)) as f64 / 2.0;
        let mut weights = Vec::with_capacity(n);

        for obj in objects {
            let rank = *rank_map.get(obj.id.as_str()).unwrap();
            let weight = (n - rank + 1) as f64 / sum_ranks;
            weights.push(weight);
        }

        // Проверка нормировки
        let sum_weights: f64 = weights.iter().sum();
        if (sum_weights - 1.0).abs() > 1e-9 {
            return Err(MethodError::ComputationFailed {
                reason: format!("Сумма весов {} != 1", sum_weights),
            });
        }

        // Различительность
        let discrimination = compute_discrimination(&weights);

        // Вердикт
        let verdict = simple_verdict(&discrimination);

        // Согласованность не применима
        let agreement = AgreementKind::NotApplicable {
            reason: "Один источник данных (ранжирование)".into(),
        };

        // Детали
        let details = MethodDetails::Ranking {};

        Ok(MethodResult {
            weights,
            plan_weights: None,
            agreement,
            discrimination,
            verdict,
            details,
            method_version: self.version().to_string(),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_objects(ids: &[&str]) -> Vec<SurveyObject> {
        ids.iter()
            .enumerate()
            .map(|(i, id)| SurveyObject {
                id: id.to_string(),
                name: format!("Object {}", id),
                description: String::new(),
                order: i as u32,
            })
            .collect()
    }

    fn make_config(objects: &[SurveyObject]) -> SurveyConfig {
        SurveyConfig {
            name: "Test".into(),
            description: None,
            method: "fishburne".into(),
            objects: objects.to_vec(),
            instruction_text: String::new(),
            scale: None,
            method_specific: serde_json::json!({}),
        }
    }

    #[test]
    fn fishburne_fixture_1() {
        // ФТ §7.1: n=4, ranking=[A, B, C, D]
        // Ожидание: W = (0.4, 0.3, 0.2, 0.1)
        let objects = make_objects(&["A", "B", "C", "D"]);
        let config = make_config(&objects);

        let judgments = Judgments::Ranking {
            ranking: vec!["A".into(), "B".into(), "C".into(), "D".into()],
        };

        let method = FishburneMethod::new();
        let result = method.compute(&judgments, &objects, &config).unwrap();

        // Проверка весов (допуск 1e-12)
        assert!((result.weights[0] - 0.4).abs() < 1e-12, "w_A = 0.4");
        assert!((result.weights[1] - 0.3).abs() < 1e-12, "w_B = 0.3");
        assert!((result.weights[2] - 0.2).abs() < 1e-12, "w_C = 0.2");
        assert!((result.weights[3] - 0.1).abs() < 1e-12, "w_D = 0.1");

        // Сумма = 1
        let sum: f64 = result.weights.iter().sum();
        assert!((sum - 1.0).abs() < 1e-12);

        // Согласованность NotApplicable
        assert!(matches!(
            result.agreement,
            AgreementKind::NotApplicable { .. }
        ));

        // Вердикт Acceptable (нет FlatResponse)
        assert_eq!(result.verdict.level, VerdictLevel::Acceptable);
    }

    #[test]
    fn fishburne_fixture_2_min_objects() {
        // ФТ §7.2: n=2, ranking=[A, B]
        // Ожидание: W = (2/3, 1/3), CV = 1/3 ≈ 0.333
        let objects = make_objects(&["A", "B"]);
        let config = make_config(&objects);

        let judgments = Judgments::Ranking {
            ranking: vec!["A".into(), "B".into()],
        };

        let method = FishburneMethod::new();
        let result = method.compute(&judgments, &objects, &config).unwrap();

        assert!((result.weights[0] - 2.0 / 3.0).abs() < 1e-12);
        assert!((result.weights[1] - 1.0 / 3.0).abs() < 1e-12);

        // CV = std/mean = (1/6) / (1/2) = 1/3
        assert!(
            (result.discrimination.cv - 1.0 / 3.0).abs() < 1e-9,
            "CV должен быть 1/3 для весов (2/3, 1/3), получено {}",
            result.discrimination.cv
        );
    }

    #[test]
    fn fishburne_rejects_single_object() {
        let objects = make_objects(&["A"]);
        let config = make_config(&objects);

        let judgments = Judgments::Ranking {
            ranking: vec!["A".into()],
        };

        let method = FishburneMethod::new();
        let result = method.compute(&judgments, &objects, &config);

        assert!(result.is_err(), "Должна быть ошибка для n=1");
    }

    #[test]
    fn normalization_property_all_permutations() {
        // Свойство (ФТ §3.1): для ЛЮБОЙ перестановки 4 объектов
        // веса неотрицательны, дают сумму 1, и вес каждого объекта
        // точно определяется его рангом: w = (n - r + 1) / (n(n+1)/2).
        let objects = make_objects(&["A", "B", "C", "D"]);
        let config = make_config(&objects);
        let method = FishburneMethod::new();
        let ids: Vec<&str> = vec!["A", "B", "C", "D"];

        // Полный перебор всех 24 перестановок
        for perm in all_permutations(&ids) {
            let judgments = Judgments::Ranking {
                ranking: perm.iter().map(|s| (*s).to_string()).collect(),
            };
            let result = method
                .compute(&judgments, &objects, &config)
                .unwrap_or_else(|e| panic!("сбой вычисления для перестановки {perm:?}: {e}"));

            let sum: f64 = result.weights.iter().sum();
            assert!(
                (sum - 1.0).abs() < 1e-12,
                "сумма весов ≠ 1 для перестановки {perm:?}"
            );
            assert!(
                result.weights.iter().all(|w| *w >= 0.0),
                "отрицательный вес для перестановки {perm:?}"
            );

            for (rank, id) in perm.iter().enumerate() {
                let pos = objects
                    .iter()
                    .position(|o| o.id == *id)
                    .expect("объект есть");
                let expected = (4 - rank) as f64 / 10.0;
                assert!(
                    (result.weights[pos] - expected).abs() < 1e-12,
                    "вес объекта {id} в ранге {} = {}, ожидалось {expected}",
                    rank + 1,
                    result.weights[pos]
                );
            }
        }
    }

    fn all_permutations<'a>(items: &[&'a str]) -> Vec<Vec<&'a str>> {
        if items.len() <= 1 {
            return vec![items.to_vec()];
        }
        let mut result: Vec<Vec<&'a str>> = Vec::new();
        for i in 0..items.len() {
            let mut rest: Vec<&'a str> = items.to_vec();
            let item: &'a str = rest.remove(i);
            for mut tail in all_permutations(&rest) {
                tail.insert(0, item);
                result.push(tail);
            }
        }
        result
    }
}
