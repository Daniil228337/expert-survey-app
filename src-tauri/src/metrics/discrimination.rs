#![allow(dead_code)]
use crate::methods::base::{DiscriminationFlag, DiscriminationMetrics};

/// Вычисление метрик различительности по весам (Б3 §13).
pub fn compute_discrimination(weights: &[f64]) -> DiscriminationMetrics {
    let n = weights.len();
    if n == 0 {
        return DiscriminationMetrics {
            cv: 0.0,
            h_norm: 0.0,
            n_eff: 0.0,
            max_weight: 0.0,
            flags: vec![],
        };
    }

    let n_f = n as f64;
    let mean = 1.0 / n_f;

    // Стандартное отклонение
    let variance: f64 = weights.iter().map(|w| (w - mean).powi(2)).sum::<f64>() / n_f;
    let std_dev = variance.sqrt();

    // CV (коэффициент вариации)
    let cv = if mean > 1e-12 { std_dev / mean } else { 0.0 };

    // Энтропия
    let entropy: f64 = weights
        .iter()
        .filter(|w| **w > 1e-12)
        .map(|w| -w * w.ln())
        .sum();
    let max_entropy = n_f.ln();
    let h_norm = if max_entropy > 1e-12 {
        entropy / max_entropy
    } else {
        0.0
    };

    // Эффективное число объектов
    let n_eff = entropy.exp();

    // Концентрация
    let max_weight = weights.iter().cloned().fold(0.0_f64, f64::max);

    // Флаги
    let mut flags = Vec::new();
    if cv < 0.10 || h_norm > 0.98 {
        flags.push(DiscriminationFlag::FlatResponse);
    }
    if max_weight > 0.85 {
        flags.push(DiscriminationFlag::HighConcentration);
    }
    if h_norm > 0.95 && cv < 0.15 {
        flags.push(DiscriminationFlag::LowDifferentiation);
    }

    DiscriminationMetrics {
        cv,
        h_norm,
        n_eff,
        max_weight,
        flags,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn uniform_weights_have_zero_cv() {
        let weights = vec![0.25, 0.25, 0.25, 0.25];
        let disc = compute_discrimination(&weights);
        assert!(disc.cv < 1e-9, "CV должен быть 0 для равномерных весов");
        assert!(disc.h_norm > 0.99, "H_norm должна быть ~1");
        assert!(disc.flags.contains(&DiscriminationFlag::FlatResponse));
    }

    #[test]
    fn concentrated_weights_flag() {
        let weights = vec![0.9, 0.05, 0.03, 0.02];
        let disc = compute_discrimination(&weights);
        assert!(disc.max_weight > 0.85);
        assert!(disc.flags.contains(&DiscriminationFlag::HighConcentration));
    }

    #[test]
    fn n_eff_interpretation() {
        // Для равномерных весов n_eff = n
        let uniform = vec![0.25, 0.25, 0.25, 0.25];
        let disc = compute_discrimination(&uniform);
        assert!((disc.n_eff - 4.0).abs() < 0.01);

        // Для сконцентрированных n_eff близко к 1
        let concentrated = vec![0.97, 0.01, 0.01, 0.01];
        let disc = compute_discrimination(&concentrated);
        assert!(disc.n_eff < 1.5);
    }
}
