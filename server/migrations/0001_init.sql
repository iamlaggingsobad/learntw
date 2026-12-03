-- LearnTW schema. Every table is keyed by user_id first, so one person's rows can never touch another's,
-- and every query in the Worker filters by the user_id taken from the session (never from the request body).

CREATE TABLE users (
  id          TEXT PRIMARY KEY,          -- our own id (UUID), not Google's
  google_sub  TEXT NOT NULL UNIQUE,      -- Google's stable account id ("sub" claim)
  email       TEXT,
  name        TEXT,
  created_at  INTEGER NOT NULL           -- ms since epoch
);

-- Sessions: we store only a SHA-256 hash of the token, so a leaked database can't be used to log in.
CREATE TABLE sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device      TEXT,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  last_used   INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

-- One row per card per quiz mode. rec is the app's record as JSON; t (last answer time) and s (times seen)
-- are copied out so the "newest answer wins" rule can run inside SQL.
CREATE TABLE cards (
  user_id     TEXT NOT NULL,
  deck        TEXT NOT NULL,
  mode        TEXT NOT NULL,
  card        TEXT NOT NULL,             -- hanzi|pinyin|english, the same key the export file uses
  rec         TEXT NOT NULL,
  t           INTEGER NOT NULL,
  s           INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,          -- server time of the last change, for incremental pulls
  PRIMARY KEY (user_id, deck, mode, card)
) WITHOUT ROWID;
CREATE INDEX cards_pull ON cards(user_id, updated_at);

CREATE TABLE notes (
  user_id     TEXT NOT NULL,
  deck        TEXT NOT NULL,
  card        TEXT NOT NULL,
  text        TEXT NOT NULL,             -- empty string = note deleted
  t           INTEGER NOT NULL,          -- when the note was edited (client time)
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, deck, card)
) WITHOUT ROWID;
CREATE INDEX notes_pull ON notes(user_id, updated_at);

-- Answers per day, one row per device: each device only ever writes its own row, so two devices
-- studying on the same day add up instead of overwriting each other.
CREATE TABLE days (
  user_id     TEXT NOT NULL,
  device      TEXT NOT NULL,
  day         TEXT NOT NULL,             -- YYYY-MM-DD in the learner's time zone
  n           INTEGER NOT NULL,
  ok          INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, day, device)
) WITHOUT ROWID;
CREATE INDEX days_pull ON days(user_id, updated_at);

-- Stamps in the stamp book: the earliest date a stamp was earned wins.
CREATE TABLE stamps (
  user_id     TEXT NOT NULL,
  k           TEXT NOT NULL,
  day         TEXT NOT NULL,             -- YYYY-MM-DD it was earned
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, k)
) WITHOUT ROWID;
CREATE INDEX stamps_pull ON stamps(user_id, updated_at);
