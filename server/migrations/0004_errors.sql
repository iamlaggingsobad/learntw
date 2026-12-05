-- Error reports from the app (src/errors.ts): one row per distinct error, counted. No user, device or IP address is
-- stored. The table is kept small: the Worker keeps only the newest ERROR_ROWS rows and drops rows older than 90 days.

CREATE TABLE errors (
  sig        TEXT PRIMARY KEY,  -- SHA-256 of version, kind, message and source: the same error adds to one row
  version    TEXT NOT NULL,     -- app version, e.g. v1.7.0
  kind       TEXT NOT NULL,     -- "error" (window.onerror) or "rejection" (unhandled promise rejection)
  message    TEXT NOT NULL,
  source     TEXT NOT NULL,     -- file:line:col, e.g. js/answer.js:120:7
  stack      TEXT NOT NULL,
  browser    TEXT NOT NULL,     -- e.g. "Chrome 131 Android" (the last one seen)
  count      INTEGER NOT NULL,
  first_seen INTEGER NOT NULL,  -- ms since 1970
  last_seen  INTEGER NOT NULL
);
CREATE INDEX errors_last ON errors (last_seen);
