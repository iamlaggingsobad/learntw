-- The admin panel (src/admin/): block and delete accounts, see when each was last used, keep an audit log.

ALTER TABLE users ADD COLUMN blocked_at INTEGER;  -- set: blocked by the admin; can't sign in or sync
ALTER TABLE users ADD COLUMN deleted_at INTEGER;  -- set: deleted by the admin; wiped for good DELETE_GRACE_DAYS later, can be undone until then
ALTER TABLE users ADD COLUMN seen_at INTEGER;     -- last push that stored something (ms), written at most hourly
ALTER TABLE users ADD COLUMN app_version TEXT;    -- app version that push came from, e.g. v1.11.0

-- every admin action, kept after the account it was about is gone
CREATE TABLE admin_log (
  at       INTEGER NOT NULL,      -- ms since 1970
  admin    TEXT NOT NULL,         -- the admin's email, from Cloudflare Access
  action   TEXT NOT NULL,         -- e.g. block, reset-code, show-email
  user_id  TEXT,
  detail   TEXT
);
CREATE INDEX admin_log_at ON admin_log (at);

-- switches the admin can flip, e.g. sync_paused = '1'
CREATE TABLE flags (
  k  TEXT PRIMARY KEY,
  v  TEXT NOT NULL
) WITHOUT ROWID;

-- failed sync requests per day, by route and status (not 401/429, which strangers can cause)
CREATE TABLE api_fails (
  day     TEXT NOT NULL,          -- YYYY-MM-DD, UTC
  route   TEXT NOT NULL,          -- e.g. POST /sync/push
  status  INTEGER NOT NULL,
  n       INTEGER NOT NULL,
  PRIMARY KEY (day, route, status)
) WITHOUT ROWID;
