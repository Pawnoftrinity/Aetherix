-- Core tables shared by every area of the app. Trading tables will be prefixed trading_.
-- Plain, portable SQL so a later move to Postgres (Neon) stays simple.
-- Timestamps are Unix seconds (UTC).

CREATE TABLE core_users (
  id               TEXT    PRIMARY KEY,
  email            TEXT    NOT NULL UNIQUE,
  created_at       INTEGER NOT NULL,
  last_session_iat INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE core_settings (
  user_id    TEXT    NOT NULL REFERENCES core_users(id),
  key        TEXT    NOT NULL,
  value      TEXT    NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, key)
);

CREATE TABLE core_audit_log (
  id      TEXT    PRIMARY KEY,
  at      INTEGER NOT NULL,
  user_id TEXT    REFERENCES core_users(id),
  action  TEXT    NOT NULL,
  detail  TEXT
);

CREATE INDEX core_audit_log_at ON core_audit_log (at);
