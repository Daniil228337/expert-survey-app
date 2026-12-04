use crate::analysis::conclusion::simple::generate_simple_conclusion;
use crate::analysis::types::{
    AgreementView, AnalysisView, DiscriminationView, Paragraph, RawDataView, RawRankRow,
    VerdictView, WeightRow,
};
use crate::domain::response::ResponseRecord;
use crate::domain::survey::Survey;
use crate::error::AppError;
use crate::methods::base::{
    AgreementKind, DiscriminationFlag, Judgments, MethodResult, VerdictLevel,
};
use crate::validation::response as response_validation;

pub fn build(
    survey: &Survey,
    record: &ResponseRecord,
    result: &MethodResult,
    method_display_name: &str,
    method_description: &str,
) -> Result<AnalysisView, AppError> {
    let weights_table = build_weights_table(survey, result);
    let ranking_order = weights_table.iter().map(|r| r.object_id.clone()).collect();

    let verdict = VerdictView {
        level: verdict_level_str(result.verdict.level).to_string(),
        reasons: result.verdict.reasons.clone(),
        recommendations: result.verdict.recommendations.clone(),
    };

    let agreement_view = match &result.agreement {
        AgreementKind::NotApplicable { reason } => AgreementView::NotApplicable {
            reason: reason.clone(),
        },
        // Варианты парных и матричных методик появятся в Этапах 3–4
        _ => AgreementView::NotApplicable {
            reason: "Отображение этой метрики появится в следующих версиях".to_string(),
        },
    };

    let mut view = AnalysisView {
        response_id: record.id.clone(),
        survey_id: survey.id.clone(),
        expert_name: record.expert_name.clone(),
        survey_name: survey.name.clone(),
        method_id: survey.method_id.clone(),
        method_display_name: method_display_name.to_string(),
        completed_at: record.submitted_at.clone(),
        mode: record.mode.clone(),
        config_version: record.config_version,
        verdict,
        weights_table,
        ranking_order,
        agreement_view,
        discrimination_view: build_discrimination(result),
        raw_data_view: build_raw_data(survey, record)?,
        auto_conclusion: Vec::<Paragraph>::new(),
        method_panels: vec![
            "verdict".to_string(),
            "ranking".to_string(),
            "discrimination".to_string(),
            "raw_data".to_string(),
            "conclusion".to_string(),
        ],
    };

    view.auto_conclusion = generate_simple_conclusion(&view, method_description);
    Ok(view)
}

fn verdict_level_str(level: VerdictLevel) -> &'static str {
    match level {
        VerdictLevel::Acceptable => "acceptable",
        VerdictLevel::NeedsReview => "needs_review",
        VerdictLevel::Unacceptable => "unacceptable",
    }
}

fn build_weights_table(survey: &Survey, result: &MethodResult) -> Vec<WeightRow> {
    let mut rows: Vec<WeightRow> = survey
        .config
        .objects
        .iter()
        .enumerate()
        .map(|(index, object)| {
            let weight = result.weights.get(index).copied().unwrap_or(0.0);
            WeightRow {
                rank: 0,
                object_id: object.id.clone(),
                object_name: object.name.clone(),
                weight,
                weight_percent: weight * 100.0,
                bar_percent: 0.0,
                is_leader: false,
                is_outsider: false,
            }
        })
        .collect();

    rows.sort_by(|a, b| {
        b.weight
            .partial_cmp(&a.weight)
            .unwrap_or(std::cmp::Ordering::Equal)
    });

    let max_weight = rows.first().map(|r| r.weight).unwrap_or(0.0);
    let total = rows.len();
    for (index, row) in rows.iter_mut().enumerate() {
        row.rank = (index + 1) as u32;
        row.bar_percent = if max_weight > 0.0 {
            row.weight / max_weight * 100.0
        } else {
            0.0
        };
        row.is_leader = index == 0;
        row.is_outsider = index + 1 == total;
    }
    rows
}

fn build_discrimination(result: &MethodResult) -> DiscriminationView {
    let d = &result.discrimination;
    let interpretation = if d.cv > 0.50 {
        "высокая"
    } else if d.cv > 0.20 {
        "умеренная"
    } else {
        "низкая"
    };

    let flags = d
        .flags
        .iter()
        .map(|flag| match flag {
            DiscriminationFlag::FlatResponse => "Плоский ответ",
            DiscriminationFlag::HighConcentration => "Высокая концентрация",
            DiscriminationFlag::LowDifferentiation => "Низкая различительность",
        })
        .map(String::from)
        .collect();

    DiscriminationView {
        cv: d.cv,
        cv_interpretation: interpretation.to_string(),
        h_norm: d.h_norm,
        n_eff: d.n_eff,
        max_weight: d.max_weight,
        flags,
    }
}

fn build_raw_data(survey: &Survey, record: &ResponseRecord) -> Result<RawDataView, AppError> {
    let wire: serde_json::Value = serde_json::from_str(&record.raw_json)
        .map_err(|e| AppError::InvalidResponse(format!("JSON ответа повреждён: {e}")))?;
    let judgments_value = wire
        .get("judgments")
        .cloned()
        .ok_or_else(|| AppError::InvalidResponse("В ответе нет поля judgments".into()))?;
    let judgments =
        response_validation::parse_judgments(&survey.method_id, &judgments_value, survey)
            .map_err(AppError::InvalidResponse)?;

    match judgments {
        Judgments::Ranking { ranking } => {
            let rows = ranking
                .iter()
                .enumerate()
                .map(|(index, id)| {
                    let name = survey
                        .config
                        .objects
                        .iter()
                        .find(|o| &o.id == id)
                        .map(|o| o.name.clone())
                        .unwrap_or_else(|| id.clone());
                    RawRankRow {
                        object_id: id.clone(),
                        object_name: name,
                        rank: (index + 1) as u32,
                    }
                })
                .collect();
            Ok(RawDataView::Ranking { ranking: rows })
        }
        _ => Err(AppError::InvalidResponse(
            "Этот тип суждений пока не поддерживается в анализе".into(),
        )),
    }
}
