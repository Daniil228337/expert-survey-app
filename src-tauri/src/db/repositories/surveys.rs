use crate::domain::survey::{Survey, SurveyConfig, SurveyStatus, SurveySummary};
use crate::error::AppError;
use sqlx::sqlite::SqliteRow;
use sqlx::{Row, SqlitePool};

pub async fn insert(pool: &SqlitePool, survey: &Survey) -> Result<(), AppError> {
    let config_json = serde_json::to_string(&survey.config)?;
    sqlx::query(
        "INSERT INTO surveys (id, name, description, method_id, config_json, config_version, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&survey.id)
    .bind(&survey.name)
    .bind(&survey.description)
    .bind(&survey.method_id)
    .bind(&config_json)
    .bind(i64::from(survey.config_version))
    .bind(survey.status.as_str())
    .execute(pool)
    .await?;

    insert_version(pool, &survey.id, survey.config_version, &config_json).await
}

pub async fn insert_version(
    pool: &SqlitePool,
    survey_id: &str,
    version: u32,
    config_json: &str,
) -> Result<(), AppError> {
    sqlx::query(
        "INSERT INTO survey_versions (id, survey_id, version, config_json)
         VALUES (?, ?, ?, ?)",
    )
    .bind(uuid::Uuid::new_v4().to_string())
    .bind(survey_id)
    .bind(i64::from(version))
    .bind(config_json)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn get(pool: &SqlitePool, id: &str) -> Result<Option<Survey>, AppError> {
    let row = sqlx::query("SELECT * FROM surveys WHERE id = ?")
        .bind(id)
        .fetch_optional(pool)
        .await?;
    match row {
        Some(row) => Ok(Some(survey_from_row(row)?)),
        None => Ok(None),
    }
}

pub async fn update(
    pool: &SqlitePool,
    id: &str,
    config: &SurveyConfig,
    new_version: u32,
) -> Result<(), AppError> {
    let config_json = serde_json::to_string(config)?;
    // Методика при редактировании НЕ обновляется (заблокирована, Б1 сценарий 2).
    let result = sqlx::query(
        "UPDATE surveys
         SET name = ?, description = ?, config_json = ?, config_version = ?,
             updated_at = datetime('now')
         WHERE id = ?",
    )
    .bind(&config.name)
    .bind(&config.description)
    .bind(&config_json)
    .bind(i64::from(new_version))
    .bind(id)
    .execute(pool)
    .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::SurveyNotFound(id.to_string()));
    }
    insert_version(pool, id, new_version, &config_json).await
}

pub async fn list(pool: &SqlitePool) -> Result<Vec<SurveySummary>, AppError> {
    let rows = sqlx::query(
        "SELECT s.id, s.name, s.method_id, s.status, s.config_json,
                s.created_at, s.updated_at,
                (SELECT COUNT(*) FROM responses r
                  WHERE r.survey_id = s.id AND r.status IN ('valid', 'excluded'))
                 AS responses_count
         FROM surveys s
         ORDER BY s.updated_at DESC, s.created_at DESC",
    )
    .fetch_all(pool)
    .await?;

    rows.into_iter()
        .map(|row| {
            let config_json: String = row.try_get("config_json")?;
            let objects_count = serde_json::from_str::<SurveyConfig>(&config_json)
                .map(|c| c.objects.len() as u32)
                .unwrap_or(0);
            let responses_count: i64 = row.try_get("responses_count")?;
            let status_raw: String = row.try_get("status")?;
            Ok(SurveySummary {
                id: row.try_get("id")?,
                name: row.try_get("name")?,
                method_id: row.try_get("method_id")?,
                status: SurveyStatus::parse(&status_raw)?,
                objects_count,
                responses_count: responses_count as u32,
                created_at: row.try_get("created_at")?,
                updated_at: row.try_get("updated_at")?,
            })
        })
        .collect()
}

pub async fn delete(pool: &SqlitePool, id: &str) -> Result<(), AppError> {
    let result = sqlx::query("DELETE FROM surveys WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::SurveyNotFound(id.to_string()));
    }
    Ok(())
}

fn survey_from_row(row: SqliteRow) -> Result<Survey, AppError> {
    let config_json: String = row.try_get("config_json")?;
    let config: SurveyConfig = serde_json::from_str(&config_json)
        .map_err(|e| AppError::Db(format!("Повреждённая конфигурация опроса: {e}")))?;
    let status_raw: String = row.try_get("status")?;
    let config_version: i64 = row.try_get("config_version")?;
    Ok(Survey {
        id: row.try_get("id")?,
        name: row.try_get("name")?,
        description: row.try_get("description")?,
        method_id: row.try_get("method_id")?,
        config,
        config_version: config_version as u32,
        status: SurveyStatus::parse(&status_raw)?,
        created_at: row.try_get("created_at")?,
        updated_at: row.try_get("updated_at")?,
        published_at: row.try_get("published_at")?,
    })
}

/// Токен публикации (Б2 §3.4). Хранится отдельно от домена Survey.
pub async fn get_publish_token(pool: &SqlitePool, id: &str) -> Result<Option<String>, AppError> {
    let row = sqlx::query("SELECT publish_token FROM surveys WHERE id = ?")
        .bind(id)
        .fetch_optional(pool)
        .await?;
    match row {
        Some(r) => Ok(r.try_get("publish_token")?),
        None => Ok(None),
    }
}

pub async fn set_publish_token(pool: &SqlitePool, id: &str, token: &str) -> Result<(), AppError> {
    sqlx::query("UPDATE surveys SET publish_token = ? WHERE id = ?")
        .bind(token)
        .bind(id)
        .execute(pool)
        .await?;
    Ok(())
}

/// Публикация: статус published, порт; published_at — момент ПЕРВОЙ публикации.
pub async fn set_published(pool: &SqlitePool, id: &str, port: u16) -> Result<(), AppError> {
    sqlx::query(
        "UPDATE surveys
         SET status = 'published', server_port = ?,
             published_at = COALESCE(published_at, datetime('now'))
         WHERE id = ?",
    )
    .bind(i64::from(port))
    .bind(id)
    .execute(pool)
    .await?;
    Ok(())
}

/// Остановка сервера. to_draft — только если ответов не было (Б2 §3.1, Журнал 2026-12-06).
pub async fn mark_stopped(pool: &SqlitePool, id: &str, to_draft: bool) -> Result<(), AppError> {
    if to_draft {
        sqlx::query("UPDATE surveys SET status = 'draft', server_port = NULL WHERE id = ?")
            .bind(id)
            .execute(pool)
            .await?;
    } else {
        sqlx::query("UPDATE surveys SET server_port = NULL WHERE id = ?")
            .bind(id)
            .execute(pool)
            .await?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::survey::SurveyObject;
    use sqlx::sqlite::SqlitePoolOptions;

    async fn test_pool() -> SqlitePool {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .expect("подключение тестовой БД");
        sqlx::migrate!("./migrations")
            .run(&pool)
            .await
            .expect("применение миграций");
        pool
    }

    fn sample_survey(id: &str) -> Survey {
        Survey {
            id: id.to_string(),
            name: "Тестовый опрос".into(),
            description: Some("Описание".into()),
            method_id: "fishburne".into(),
            config: SurveyConfig {
                name: "Тестовый опрос".into(),
                description: Some("Описание".into()),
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
                ],
                instruction_text: "Ранжируйте объекты".into(),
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

    #[tokio::test]
    async fn crud_cycle() {
        let pool = test_pool().await;
        let survey = sample_survey("survey-1");

        insert(&pool, &survey).await.expect("insert");

        let loaded = get(&pool, "survey-1")
            .await
            .expect("get")
            .expect("опрос найден");
        assert_eq!(loaded.name, "Тестовый опрос");
        assert_eq!(loaded.config.objects.len(), 2);
        assert_eq!(loaded.config_version, 1);

        let summaries = list(&pool).await.expect("list");
        assert_eq!(summaries.len(), 1);
        assert_eq!(summaries[0].objects_count, 2);
        assert_eq!(summaries[0].responses_count, 0);

        // Обновление поднимает версию и пишет её в survey_versions
        let mut new_config = loaded.config.clone();
        new_config.name = "Обновлённый опрос".into();
        update(&pool, "survey-1", &new_config, 2)
            .await
            .expect("update");

        let updated = get(&pool, "survey-1")
            .await
            .expect("get 2")
            .expect("опрос найден");
        assert_eq!(updated.config_version, 2);
        assert_eq!(updated.name, "Обновлённый опрос");

        let versions: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM survey_versions WHERE survey_id = ?")
                .bind("survey-1")
                .fetch_one(&pool)
                .await
                .expect("count versions");
        assert_eq!(versions, 2);

        delete(&pool, "survey-1").await.expect("delete");
        assert!(get(&pool, "survey-1").await.expect("get 3").is_none());
    }

    #[tokio::test]
    async fn delete_cascades_versions() {
        let pool = test_pool().await;
        insert(&pool, &sample_survey("survey-2"))
            .await
            .expect("insert");

        delete(&pool, "survey-2").await.expect("delete");

        let versions: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM survey_versions WHERE survey_id = ?")
                .bind("survey-2")
                .fetch_one(&pool)
                .await
                .expect("count");
        assert_eq!(versions, 0);
    }
}
