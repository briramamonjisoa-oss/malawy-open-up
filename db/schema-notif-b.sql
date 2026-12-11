-- HASH commit B — notifications SYSTÈME : sourdine, préférences, succès.
-- À appliquer en LOCAL puis REMOTE. Pas de FK (cohérent avec les autres lots).

-- Préférences de notification par type (JSON) sur le joueur.
ALTER TABLE players ADD COLUMN notif_prefs_json TEXT;

-- Sourdine par conversation (privée "idA_idB" ou groupe "group:<guildId>").
CREATE TABLE IF NOT EXISTS conversation_mutes (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id        TEXT UNIQUE NOT NULL,
  player_airtable_id TEXT,
  conversation_key   TEXT,
  muted_until        TEXT,            -- ISO date, ou 'always'
  created_at         TEXT
);
CREATE INDEX IF NOT EXISTS idx_mutes_player ON conversation_mutes(player_airtable_id);
CREATE INDEX IF NOT EXISTS idx_mutes_key    ON conversation_mutes(conversation_key);

-- Succès débloqués (un par joueur et par clé, jamais ré-affiché).
CREATE TABLE IF NOT EXISTS achievements_unlocked (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id        TEXT UNIQUE NOT NULL,
  player_airtable_id TEXT,
  achievement_key    TEXT,
  unlocked_at        TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ach_player_key ON achievements_unlocked(player_airtable_id, achievement_key);
