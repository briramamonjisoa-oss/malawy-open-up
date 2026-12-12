-- COMPAGNON HASH étape 2 : compteurs d'usage IA (jamais le texte ni l'audio, seulement des nombres).
CREATE TABLE IF NOT EXISTS companion_usage (
  airtable_id TEXT PRIMARY KEY,
  player_airtable_id TEXT,
  day TEXT,            -- AAAA-MM-JJ (UTC)
  text_count INTEGER DEFAULT 0,
  voice_count INTEGER DEFAULT 0,
  neurons INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_companion_usage_day ON companion_usage(day);
CREATE INDEX IF NOT EXISTS idx_companion_usage_player_day ON companion_usage(player_airtable_id, day);
