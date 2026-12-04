-- Storage used per account, so one account can't fill the database (the Worker refuses pushes past USAGE_CAP in
-- src/sync.ts). Counted in characters of the stored text, kept up to date by triggers, so a push only reads one row
-- instead of counting every card. Rows are only ever removed together with the account, so there are no delete triggers.

ALTER TABLE users ADD COLUMN used INTEGER NOT NULL DEFAULT 0;

UPDATE users SET used =
    COALESCE((SELECT SUM(length(deck) + length(mode) + length(card) + length(rec)) FROM cards WHERE user_id = users.id), 0)
  + COALESCE((SELECT SUM(length(deck) + length(card) + length(text)) FROM notes WHERE user_id = users.id), 0)
  + COALESCE((SELECT SUM(length(device) + 30) FROM days WHERE user_id = users.id), 0)
  + COALESCE((SELECT SUM(length(k) + 20) FROM stamps WHERE user_id = users.id), 0);

CREATE TRIGGER cards_used_ins AFTER INSERT ON cards BEGIN
  UPDATE users SET used = used + length(NEW.deck) + length(NEW.mode) + length(NEW.card) + length(NEW.rec) WHERE id = NEW.user_id;
END;
CREATE TRIGGER cards_used_upd AFTER UPDATE OF rec ON cards BEGIN
  UPDATE users SET used = used + length(NEW.rec) - length(OLD.rec) WHERE id = NEW.user_id;
END;
CREATE TRIGGER notes_used_ins AFTER INSERT ON notes BEGIN
  UPDATE users SET used = used + length(NEW.deck) + length(NEW.card) + length(NEW.text) WHERE id = NEW.user_id;
END;
CREATE TRIGGER notes_used_upd AFTER UPDATE OF text ON notes BEGIN
  UPDATE users SET used = used + length(NEW.text) - length(OLD.text) WHERE id = NEW.user_id;
END;
CREATE TRIGGER days_used_ins AFTER INSERT ON days BEGIN
  UPDATE users SET used = used + length(NEW.device) + 30 WHERE id = NEW.user_id;
END;
CREATE TRIGGER stamps_used_ins AFTER INSERT ON stamps BEGIN
  UPDATE users SET used = used + length(NEW.k) + 20 WHERE id = NEW.user_id;
END;
