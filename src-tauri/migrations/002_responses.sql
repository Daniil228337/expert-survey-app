CREATE TABLE IF NOT EXISTS responses (
    id               TEXT PRIMARY KEY,
    survey_id        TEXT NOT NULL,
    expert_name      TEXT NOT NULL,
    mode             TEXT NOT NULL CHECK (mode IN ('server','offline')),
    config_version   INTEGER NOT NULL,
    schema_version   INTEGER NOT NULL,
    raw_json         TEXT NOT NULL,
    computed_json    TEXT,
    method_version   TEXT,
    status           TEXT NOT NULL DEFAULT 'valid'
                     CHECK (status IN ('valid','excluded','replaced','invalid')),
    submitted_at     TEXT NOT NULL,
    duration_seconds INTEGER,
    created_at       TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (survey_id) REFERENCES surveys(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS expert_sessions (
    id            TEXT PRIMARY KEY,
    survey_id     TEXT NOT NULL,
    token         TEXT NOT NULL,
    expert_name   TEXT,
    status        TEXT NOT NULL DEFAULT 'opened'
                  CHECK (status IN ('opened','submitted')),
    opened_at     TEXT NOT NULL DEFAULT (datetime('now')),
    submitted_at  TEXT,
    user_agent    TEXT,
    ip_address    TEXT,
    response_id   TEXT,
    FOREIGN KEY (survey_id) REFERENCES surveys(id) ON DELETE CASCADE,
    FOREIGN KEY (response_id) REFERENCES responses(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_responses_survey ON responses(survey_id);
CREATE INDEX IF NOT EXISTS idx_responses_status ON responses(status);
CREATE INDEX IF NOT EXISTS idx_responses_expert ON responses(survey_id, expert_name);
CREATE INDEX IF NOT EXISTS idx_sessions_survey  ON expert_sessions(survey_id);
CREATE INDEX IF NOT EXISTS idx_sessions_status  ON expert_sessions(status);