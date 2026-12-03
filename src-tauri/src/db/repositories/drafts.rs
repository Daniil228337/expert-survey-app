use crate::domain::draft::{DraftData, DraftRecord};
use crate::error::AppError;
use sqlx::{Row, SqlitePool};

/// Сохраняет черновик. Один черновик на опрос (и один «новый»
/// черновик с survey_id = NULL) — старый перезаписывается (Б1 §8.1).
/// Возвращает ID черновика.
pub async fn save(pool: &SqlitePool, draft: &DraftData) -> Result<String, AppError> {
    match &draft.survey_id {
        Some(survey_id) => {
            sqlx::query("DELETE FROM drafts WHERE survey_id = ?")
                .bind(survey_id)
                .execute(pool)
                .await?;
        }
        None => {
            sqlx::query("DELETE FROM drafts WHERE survey_id IS NULL")
                .execute(pool)
                .await?;
        }
    }

    let id = uuid::Uuid::new_v4().to_string();
    let wizard_data = serde_json::to_string(draft)?;
    sqlx::query(
        "INSERT INTO drafts (id, survey_id, wizard_data, current_step)
         VALUES (?, ?, ?, ?)",
    )
    .bind(&id)
    .bind(&draft.survey_id)
    .bind(&wizard_data)
    .bind(i64::from(draft.current_step))
    .execute(pool)
    .await?;
    Ok(id)
}

/// Загружает черновик по ID опроса (None — черновик нового опроса).
pub async fn load(
    pool: &SqlitePool,
    survey_id: Option<&str>,
) -> Result<Option<DraftRecord>, AppError> {
    let row = match survey_id {
        Some(id) => {
            sqlx::query("SELECT id, wizard_data, updated_at FROM drafts WHERE survey_id = ?")
                .bind(id)
                .fetch_optional(pool)
                .await?
        }
        None => {
            sqlx::query("SELECT id, wizard_data, updated_at FROM drafts WHERE survey_id IS NULL")
                .fetch_optional(pool)
                .await?
        }
    };

    match row {
        Some(row) => {
            let wizard_data: String = row.try_get("wizard_data")?;
            let draft: DraftData = serde_json::from_str(&wizard_data)
                .map_err(|e| AppError::Db(format!("Повреждённый черновик: {e}")))?;
            Ok(Some(DraftRecord {
                id: row.try_get("id")?,
                draft,
                updated_at: row.try_get("updated_at")?,
            }))
        }
        None => Ok(None),
    }
}

pub async fn delete(pool: &SqlitePool, draft_id: &str) -> Result<(), AppError> {
    let result = sqlx::query("DELETE FROM drafts WHERE id = ?")
        .bind(draft_id)
        .execute(pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::Db(format!("Черновик {draft_id} не найден")));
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

    fn sample_draft() -> DraftData {
        DraftData {
            method: "fishburne".into(),
            name: "Черновой опрос".into(),
            description: String::new(),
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
            current_step: 2,
            survey_id: None,
        }
    }

    #[tokio::test]
    async fn save_overwrites_previous_new_draft() {
        let pool = test_pool().await;

        let id1 = save(&pool, &sample_draft()).await.expect("save 1");
        let id2 = save(&pool, &sample_draft()).await.expect("save 2");
        assert_ne!(id1, id2);

        // Остался только один «новый» черновик — последний
        let loaded = load(&pool, None)
            .await
            .expect("load")
            .expect("черновик есть");
        assert_eq!(loaded.id, id2);
        assert_eq!(loaded.draft.current_step, 2);
        assert_eq!(loaded.draft.objects.len(), 2);
    }

    #[tokio::test]
    async fn delete_removes_draft() {
        let pool = test_pool().await;
        let id = save(&pool, &sample_draft()).await.expect("save");

        delete(&pool, &id).await.expect("delete");

        assert!(load(&pool, None).await.expect("load").is_none());
    }
}
