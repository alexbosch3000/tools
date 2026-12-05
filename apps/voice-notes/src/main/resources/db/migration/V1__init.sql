-- Schema of voice-notes. Instants are ISO-8601 UTC text (2026-11-03T09:00:00Z), which sorts chronologically.

-- The single user of the instance. The CHECK keeps it single.
CREATE TABLE owner (
    id            INTEGER PRIMARY KEY CHECK (id = 1),
    username      TEXT    NOT NULL COLLATE NOCASE,
    password_hash TEXT    NOT NULL,
    created_at    TEXT    NOT NULL
);

-- API access tokens issued at login. Only their SHA-256 hash is stored; the expiry slides with use.
CREATE TABLE auth_token (
    id         INTEGER PRIMARY KEY,
    token_hash TEXT    NOT NULL UNIQUE,
    created_at TEXT    NOT NULL,
    expires_at TEXT    NOT NULL
);

-- Lists the notes are sorted into. Keywords (comma-separated) and the description guide the suggestions.
CREATE TABLE theme (
    id          INTEGER PRIMARY KEY,
    name        TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    description TEXT    NOT NULL DEFAULT '',
    keywords    TEXT    NOT NULL DEFAULT '',
    color       TEXT    NOT NULL,
    position    INTEGER NOT NULL,
    archived    INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT    NOT NULL
);

-- A note, identified by the UUID its device generated, so that replaying an upload creates no duplicate.
-- raw_text is the transcript and is never overwritten; text is the version the owner keeps.
CREATE TABLE note (
    id              TEXT    PRIMARY KEY,
    source          TEXT    NOT NULL CHECK (source IN ('AUDIO', 'TEXT')),
    captured_at     TEXT    NOT NULL,
    received_at     TEXT    NOT NULL,
    updated_at      TEXT    NOT NULL,
    stage           TEXT    NOT NULL CHECK (stage IN ('RECEIVED', 'TRANSCRIBED', 'FAILED')),
    status          TEXT    NOT NULL CHECK (status IN ('INBOX', 'FILED', 'ARCHIVED')),
    no_ai           INTEGER NOT NULL DEFAULT 0,
    raw_text        TEXT,
    text            TEXT,
    title           TEXT,
    theme_id        INTEGER REFERENCES theme (id) ON DELETE SET NULL,
    attempts        INTEGER NOT NULL DEFAULT 0,
    next_attempt_at TEXT
);
CREATE INDEX note_status ON note (status, captured_at);
CREATE INDEX note_theme ON note (theme_id);
CREATE INDEX note_pending ON note (stage, next_attempt_at);

-- The recording of a note, kept apart so that listing notes never reads it. Deleted after the retention period.
CREATE TABLE note_audio (
    note_id      TEXT    PRIMARY KEY REFERENCES note (id) ON DELETE CASCADE,
    content_type TEXT    NOT NULL,
    size         INTEGER NOT NULL,
    bytes        BLOB    NOT NULL,
    created_at   TEXT    NOT NULL
);

-- What the processing suggests for a note. The row exists once the local steps ran, even when they found
-- nothing (theme_id NULL). Source of the theme: HISTORY (notes already filed), RULE (keywords) or AI.
-- The AI may also propose a new theme, a title, a clarified text and the intent of the note.
CREATE TABLE note_suggestion (
    note_id    TEXT    PRIMARY KEY REFERENCES note (id) ON DELETE CASCADE,
    theme_id   INTEGER REFERENCES theme (id) ON DELETE SET NULL,
    source     TEXT    CHECK (source IN ('HISTORY', 'RULE', 'AI')),
    new_theme  TEXT,
    title      TEXT,
    text       TEXT,
    intent     TEXT,
    created_at TEXT    NOT NULL
);

-- Audit of the calls to the AI: what was asked, what it cost and how it ended, never the content. Kept when
-- the note is deleted. request_id is Anthropic's, for support. Also counts the calls of the day (quota).
CREATE TABLE ai_call (
    id            INTEGER PRIMARY KEY,
    note_id       TEXT    NOT NULL,
    created_at    TEXT    NOT NULL,
    trigger       TEXT    NOT NULL CHECK (trigger IN ('AUTO', 'MANUAL')),
    features      TEXT    NOT NULL,
    model         TEXT    NOT NULL,
    input_tokens  INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    duration_ms   INTEGER NOT NULL,
    outcome       TEXT    NOT NULL,
    request_id    TEXT
);
CREATE INDEX ai_call_created ON ai_call (created_at);
