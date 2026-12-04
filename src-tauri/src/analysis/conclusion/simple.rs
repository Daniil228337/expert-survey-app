use crate::analysis::types::{AnalysisView, Paragraph};

fn paragraph(kind: &str, text: String, level: &str) -> Paragraph {
    Paragraph {
        kind: kind.to_string(),
        text,
        level: level.to_string(),
    }
}

fn format_date(iso: &str) -> String {
    match chrono::DateTime::parse_from_rfc3339(iso) {
        Ok(dt) => dt
            .with_timezone(&chrono::Local)
            .format("%d.%m.%Y %H:%M")
            .to_string(),
        Err(_) => iso.to_string(),
    }
}

/// Заключение для простых методик (Б4 §7.2). Чистая детерминированная функция.
pub fn generate_simple_conclusion(view: &AnalysisView, method_description: &str) -> Vec<Paragraph> {
    let mut result = Vec::new();
    let n = view.weights_table.len();
    let mode_text = if view.mode == "server" {
        "сервер"
    } else {
        "офлайн"
    };

    // 1. Идентификация
    result.push(paragraph(
        "identification",
        format!(
            "Эксперт: {}. Дата: {}. Опрос: «{}». Оценивалось объектов: {}. Режим получения: {}.",
            view.expert_name,
            format_date(&view.completed_at),
            view.survey_name,
            n,
            mode_text
        ),
        "normal",
    ));

    // 2. Методика
    result.push(paragraph(
        "methodology",
        format!(
            "Методика: {}. {}",
            view.method_display_name, method_description
        ),
        "normal",
    ));

    // 3. Результаты ранжирования
    if let (Some(leader), Some(outsider)) = (view.weights_table.first(), view.weights_table.last())
    {
        let spread = leader.weight - outsider.weight;
        result.push(paragraph(
            "ranking",
            format!(
                "Наиболее значимый объект — «{}» с весом {:.4}. Наименее значимый — «{}» с весом {:.4}. \
                 Размах весов: {:.4}. Коэффициент вариации: {:.3} — {} дифференциация объектов.",
                leader.object_name,
                leader.weight,
                outsider.object_name,
                outsider.weight,
                spread,
                view.discrimination_view.cv,
                view.discrimination_view.cv_interpretation
            ),
            "normal",
        ));
    }

    // 4. Ранговая шкала
    let scale: Vec<String> = view
        .weights_table
        .iter()
        .map(|row| format!("{}. {} ({:.4})", row.rank, row.object_name, row.weight))
        .collect();
    result.push(paragraph("scale", scale.join(", "), "normal"));

    // 5. Согласованность
    result.push(paragraph(
        "agreement",
        "Согласованность не оценивается: методика использует один источник данных \
         (ранжирование), внутренних противоречий проверить невозможно."
            .to_string(),
        "normal",
    ));

    // 6. Различительность
    let flags_text = if view.discrimination_view.flags.is_empty() {
        "Отклонений не обнаружено.".to_string()
    } else {
        format!("Отмечено: {}.", view.discrimination_view.flags.join(", "))
    };
    result.push(paragraph(
        "discrimination",
        format!(
            "Различительная способность: CV = {:.3}, нормированная энтропия = {:.3}, \
             эффективное число объектов = {:.2}, максимальный вес = {:.4}. {}",
            view.discrimination_view.cv,
            view.discrimination_view.h_norm,
            view.discrimination_view.n_eff,
            view.discrimination_view.max_weight,
            flags_text
        ),
        if view.discrimination_view.flags.is_empty() {
            "normal"
        } else {
            "warning"
        },
    ));

    // 7. Итоговый вывод
    let (text, level) = match view.verdict.level.as_str() {
        "acceptable" => (
            "Результаты пригодны для дальнейшего анализа и построения обобщённых оценок.",
            "normal",
        ),
        "needs_review" => (
            "Результаты можно использовать для предварительного анализа, \
             но желательно уточнить отдельные оценки у эксперта.",
            "warning",
        ),
        _ => (
            "Низкое качество ответа ставит под сомнение надёжность результатов. \
             Рекомендуется повторить опрос или исключить эксперта из сводного анализа.",
            "critical",
        ),
    };
    result.push(paragraph("conclusion", text.to_string(), level));

    result
}
