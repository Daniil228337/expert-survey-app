CREATE TABLE IF NOT EXISTS report_sessions (
    id              TEXT PRIMARY KEY,
    survey_id       TEXT NOT NULL,
    name            TEXT NOT NULL,
    exclusions_json TEXT NOT NULL DEFAULT '[]',
    display_json    TEXT NOT NULL,
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (survey_id) REFERENCES surveys(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS presets (
    id              TEXT PRIMARY KEY,
    session_id      TEXT NOT NULL,
    name            TEXT NOT NULL,
    description     TEXT,
    exclusions_json TEXT NOT NULL DEFAULT '[]',
    display_json    TEXT NOT NULL,
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (session_id) REFERENCES report_sessions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS annotations (
    id          TEXT PRIMARY KEY,
    session_id  TEXT NOT NULL,
    level       TEXT NOT NULL CHECK (level IN ('session','expert','object')),
    target_id   TEXT,
    text        TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (session_id) REFERENCES report_sessions(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_survey  ON report_sessions(survey_id);
CREATE INDEX IF NOT EXISTS idx_presets_session  ON presets(session_id);
CREATE INDEX IF NOT EXISTS idx_annotations_sess ON annotations(session_id);
CREATE INDEX IF NOT EXISTS idx_annotations_tgt  ON annotations(target_id);