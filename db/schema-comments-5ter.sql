-- HASH 5ter — commentaires enrichis. Local puis Remote. Pas de FK.
ALTER TABLE comments ADD COLUMN edited_at TEXT;
ALTER TABLE posts ADD COLUMN pinned_comment_id TEXT;

CREATE TABLE IF NOT EXISTS comment_reactions (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id          TEXT UNIQUE NOT NULL,
  comment_airtable_id  TEXT,
  player_airtable_id   TEXT,
  type                 TEXT,            -- "J'aime" | "J'adore"
  created_at           TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_creact_uniq ON comment_reactions(comment_airtable_id, player_airtable_id, type);
CREATE INDEX IF NOT EXISTS idx_creact_comment ON comment_reactions(comment_airtable_id);

CREATE TABLE IF NOT EXISTS comment_reports (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id          TEXT UNIQUE NOT NULL,
  comment_airtable_id  TEXT,
  post_airtable_id     TEXT,
  reporter_airtable_id TEXT,
  reporter_pseudo      TEXT,
  comment_text         TEXT,
  comment_author       TEXT,
  status               TEXT,            -- "Nouveau" | "Traité"
  created_at           TEXT
);
CREATE INDEX IF NOT EXISTS idx_creport_status ON comment_reports(status);
