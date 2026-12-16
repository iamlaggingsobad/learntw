-- Which build an error report or a sync came from, so the Next site and phone previews can be told from the live app.
-- Only adds nullable columns: safe to apply before the release (an older API leaves them NULL).

ALTER TABLE errors ADD COLUMN channel TEXT;     -- live, next, wip or dev, from the page's address; NULL: sent before this
ALTER TABLE errors ADD COLUMN build TEXT;       -- the build as the app shows it, e.g. v1.12.0-next.7+abc1234; NULL: older app
ALTER TABLE users ADD COLUMN app_channel TEXT;  -- the same, for the last push that stored something
ALTER TABLE users ADD COLUMN app_build TEXT;
