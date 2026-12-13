-- Sync codes: an account without Google. The app is given a long random code once; entering it on another device
-- signs that device in to the same account. Only a SHA-256 hash of the code is kept, so nobody (the admin included)
-- can read a code back from the database. See src/code.ts.
--
-- users.google_sub stays NOT NULL UNIQUE (rebuilding the table would cascade-delete every session): an account made
-- with a code gets the placeholder 'code:' || id, which can't match a real Google id (Google's are all digits).
-- Linking Google later replaces the placeholder with the real id.

ALTER TABLE users ADD COLUMN code_hash TEXT;      -- SHA-256 of the code, NULL: no code
ALTER TABLE users ADD COLUMN code_at INTEGER;     -- when the current code was made (ms)
ALTER TABLE users ADD COLUMN nickname TEXT;       -- optional, chosen when the code is made
CREATE UNIQUE INDEX users_code ON users(code_hash) WHERE code_hash IS NOT NULL;
-- finds empty code accounts to clean up, and counts new ones per day
CREATE INDEX users_code_new ON users(created_at) WHERE google_sub LIKE 'code:%';

-- How a session was made: 'code' sessions end when the code is changed; Google ones (and older rows, NULL) don't.
ALTER TABLE sessions ADD COLUMN via TEXT;

-- New code accounts per IP address per day (the address is stored hashed), so one script can't make thousands.
-- Rows older than a day are deleted whenever a new account is made.
CREATE TABLE code_signups (
  day         TEXT NOT NULL,             -- YYYY-MM-DD, UTC
  ip_hash     TEXT NOT NULL,
  n           INTEGER NOT NULL,
  PRIMARY KEY (day, ip_hash)
) WITHOUT ROWID;
