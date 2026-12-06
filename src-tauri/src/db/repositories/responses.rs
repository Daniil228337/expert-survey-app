use crate::domain::response::{ResponseRecord, ResponseSummary};
use crate::error::AppError;
use sqlx::{Row, SqlitePool};

pub async fn insert(pool: &SqlitePool, record: &ResponseRecord) -> Result<(), AppError> {
    sqlx::query(
        "INSERT INTO responses
            (id, survey_id, expert_name, mode, config_version, schema_version,
             raw_json, computed_json, method_version, status, submitted_at, duration_seconds)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&record.id)
    .bind(&record.survey_id)
    .bind(&record.expert_name)
    .bind(&record.mode)
    .bind(i64::from(record.config_version))
    .bind(i64::from(record.schema_version))
    .bind(&record.raw_json)
    .bind(&record.computed_json)
    .bind(&record.method_version)
    .bind(&record.status)
    .bind(&record.submitted_at)
    .bind(record.duration_seconds.map(i64::from))
    .execute(pool)
    .await?;
    Ok(())
}

/// Список без 'replaced' — заменённые ответы скрыты, но хранятся (Б2 §16.4).
pub async fn list_by_survey(
    pool: &SqlitePool,
    survey_id: &str,
) -> Result<Vec<ResponseSummary>, AppError> {
    let rows = sqlx::query(
        "SELECT id, expert_name, mode, status, submitted_at, config_version, duration_seconds
         FROM responses
         WHERE survey_id = ? AND status IN ('valid', 'excluded', 'invalid')
         ORDER BY submitted_at DESC, created_at DESC",
    )
    .bind(survey_id)
    .fetch_all(pool)
    .await?;

    rows.into_iter().map(|row| summary_from_row(&row)).collect()
}

pub async fn get(pool: &SqlitePool, id: &str) -> Result<Option<ResponseRecord>, AppError> {
    let row = sqlx::query("SELECT * FROM responses WHERE id = ?")
        .bind(id)
        .fetch_optional(pool)
        .await?;
    match row {
        Some(row) => Ok(Some(ResponseRecord {
            id: row.try_get("id")?,
            survey_id: row.try_get("survey_id")?,
            expert_name: row.try_get("expert_name")?,
            mode: row.try_get("mode")?,
            config_version: row.try_get::<i64, _>("config_version")? as u32,
            schema_version: row.try_get::<i64, _>("schema_version")? as u32,
            raw_json: row.try_get("raw_json")?,
            computed_json: row.try_get("computed_json")?,
            method_version: row.try_get("method_version")?,
            status: row.try_get("status")?,
            submitted_at: row.try_get("submitted_at")?,
            duration_seconds: row
                .try_get::<Option<i64>, _>("duration_seconds")?
                .map(|v| v as u32),
            created_at: row.try_get("created_at")?,
        })),
        None => Ok(None),
    }
}

/// Активный ответ эксперта (для обнаружения дубликатов при импорте).
pub async fn find_active_by_expert(
    pool: &SqlitePool,
    survey_id: &str,
    expert_name: &str,
) -> Result<Option<ResponseSummary>, AppError> {
    let row = sqlx::query(
        "SELECT id, expert_name, mode, status, submitted_at, config_version, duration_seconds
         FROM responses
         WHERE survey_id = ? AND expert_name = ? AND status IN ('valid', 'excluded')
         ORDER BY submitted_at DESC
         LIMIT 1",
    )
    .bind(survey_id)
    .bind(expert_name)
    .fetch_optional(pool)
    .await?;
    match row {
        Some(row) => Ok(Some(summary_from_row(&row)?)),
        None => Ok(None),
    }
}

pub async fn set_status(pool: &SqlitePool, id: &str, status: &str) -> Result<(), AppError> {
    let result = sqlx::query("UPDATE responses SET status = ? WHERE id = ?")
        .bind(status)
        .bind(id)
        .execute(pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::Db(format!("Ответ {id} не найден")));
    }
    Ok(())
}

pub async fn update_computed(
    pool: &SqlitePool,
    id: &str,
    computed_json: &str,
    method_version: &str,
) -> Result<(), AppError> {
    sqlx::query("UPDATE responses SET computed_json = ?, method_version = ? WHERE id = ?")
        .bind(computed_json)
        .bind(method_version)
        .bind(id)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn delete(pool: &SqlitePool, id: &str) -> Result<(), AppError> {
    let result = sqlx::query("DELETE FROM responses WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::Db(format!("Ответ {id} не найден")));
    }
    Ok(())
}

fn summary_from_row(row: &sqlx::sqlite::SqliteRow) -> Result<ResponseSummary, AppError> {
    Ok(ResponseSummary {
        id: row.try_get("id")?,
        expert_name: row.try_get("expert_name")?,
        mode: row.try_get("mode")?,
        status: row.try_get("status")?,
        submitted_at: row.try_get("submitted_at")?,
        config_version: row.try_get::<i64, _>("config_version")? as u32,
        duration_seconds: row
            .try_get::<Option<i64>, _>("duration_seconds")?
            .map(|v| v as u32),
    })
}

/// Сколько ответов у опроса (все статусы, включая replaced).
/// Для правила статуса при остановке сервера (Б2 §3.1).
pub async fn count_by_survey(pool: &SqlitePool, survey_id: &str) -> Result<u32, AppError> {
    let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM responses WHERE survey_id = ?")
        .bind(survey_id)
        .fetch_one(pool)
        .await?;
    Ok(count as u32)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn count_counts_all_statuses() {
        let pool = sqlx::sqlite::SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .expect("БД");
        sqlx::migrate!("./migrations")
            .run(&pool)
            .await
            .expect("миграции");
        sqlx::query(
            "INSERT INTO surveys (id, name, method_id, config_json) VALUES ('s1', 'Тест', 'fishburne', '{}')",
        )
        .execute(&pool)
        .await
        .expect("опрос");

        assert_eq!(count_by_survey(&pool, "s1").await.expect("count"), 0);

        let record = crate::domain::response::ResponseRecord {
            id: "r1".into(),
            survey_id: "s1".into(),
            expert_name: "Тестов Т.Т.".into(),
            mode: "server".into(),
            config_version: 1,
            schema_version: 1,
            raw_json: "{}".into(),
            computed_json: None,
            method_version: None,
            status: "valid".into(),
            submitted_at: "2026-12-06T10:00:00Z".into(),
            duration_seconds: None,
            created_at: String::new(),
        };
        insert(&pool, &record).await.expect("insert");
        assert_eq!(count_by_survey(&pool, "s1").await.expect("count"), 1);

        // replaced тоже считается: ответы БЫЛИ
        set_status(&pool, "r1", "replaced").await.expect("status");
        assert_eq!(count_by_survey(&pool, "s1").await.expect("count"), 1);
    }
}
