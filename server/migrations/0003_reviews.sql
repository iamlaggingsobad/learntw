-- The review log: one row per answer, from every device. Append-only: a row is never replaced by another device's,
-- because each answer has its own id (made on the device that answered). The only change a row can get is an edit of
-- the same answer on its own device (Undo, "Mark correct"), which counts up v; the higher v wins (src/reviews.ts).
-- Rows go together with the account (DELETE /me), and count toward users.used like everything else.

CREATE TABLE reviews (
  user_id     TEXT NOT NULL,
  id          TEXT NOT NULL,             -- made on the device, unique across devices
  device      TEXT NOT NULL,             -- the device that sent it first
  deck        TEXT NOT NULL,
  mode        TEXT NOT NULL,
  card        TEXT NOT NULL,             -- hanzi|pinyin|english, as in cards
  t           INTEGER NOT NULL,          -- when it was answered, moved onto the server's clock; never changes
  g           INTEGER NOT NULL,          -- grade: 1 wrong, 2 right with a hint, 3 right, 4 easy
  v           INTEGER NOT NULL,          -- edit count
  ms          INTEGER,                   -- time to answer, when known
  el          INTEGER NOT NULL,          -- time since the card's previous answer, ms (0: new card)
  s0          REAL,                      -- FSRS stability and difficulty before the answer (NULL: Simple scheduler)
  d0          REAL,
  s1          REAL,                      -- and after
  d1          REAL,
  iv          INTEGER NOT NULL,          -- days until due again
  x           INTEGER NOT NULL DEFAULT 0, -- 1: undone
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, id)
) WITHOUT ROWID;
CREATE INDEX reviews_pull ON reviews(user_id, updated_at);

-- about 60 characters for the numbers, the same way 0002_usage.sql counts days and stamps
CREATE TRIGGER reviews_used_ins AFTER INSERT ON reviews BEGIN
  UPDATE users SET used = used + length(NEW.id) + length(NEW.device) + length(NEW.deck) + length(NEW.mode) + length(NEW.card) + 60 WHERE id = NEW.user_id;
END;
