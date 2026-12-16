-- Feedback from the app (Settings › Send feedback; src/feedback.ts, server/src/feedback.ts). Only what the person typed,
-- an optional screenshot they picked, and app details they could see before sending (build, browser, recent errors).
-- No user, device id or IP address is stored. Kept small: the Worker keeps only the newest FEEDBACK_ROWS rows.
-- A new table only: safe to apply before the release (an older API never touches it).

CREATE TABLE feedback (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  qid      TEXT NOT NULL UNIQUE,  -- the app's random id for this message, so a retry after a lost answer isn't stored twice
  created  INTEGER NOT NULL,      -- ms since 1970
  kind     TEXT NOT NULL,         -- bug, idea or other
  message  TEXT NOT NULL,         -- what the person typed
  version  TEXT NOT NULL,         -- app-version, e.g. v1.12.0
  build    TEXT,                  -- the build as the app shows it, e.g. v1.12.0-next.7+abc1234
  channel  TEXT NOT NULL,         -- live, next, wip or dev, from the page's address
  browser  TEXT NOT NULL,         -- e.g. "Safari 18 iOS"
  details  TEXT NOT NULL,         -- app details the person chose to include ('' when they didn't)
  image    TEXT,                  -- the screenshot as a data: URL (JPEG, made small by the app), or NULL
  done     INTEGER NOT NULL DEFAULT 0  -- 1: handled, set in the admin panel
);
CREATE INDEX feedback_created ON feedback (created);
