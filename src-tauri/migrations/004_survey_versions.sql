CREATE TABLE IF NOT EXISTS survey_versions (
    id          TEXT PRIMARY KEY,
    survey_id   TEXT NOT NULL,
    version     INTEGER NOT NULL,
    config_json TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (survey_id) REFERENCES surveys(id) ON DELETE CASCADE,
    UNIQUE (survey_id, version)
);

CREATE INDEX IF NOT EXISTS idx_versions_survey ON survey_versions(survey_id);