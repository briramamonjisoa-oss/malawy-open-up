-- HASH — chat compagnon (historique) + paiements Premium + colonnes accueil/essai.
CREATE TABLE IF NOT EXISTS companion_messages (
  airtable_id TEXT PRIMARY KEY,
  player_airtable_id TEXT,
  role TEXT,              -- 'user' | 'assistant'
  text TEXT,
  guide_id TEXT,
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_cmp_msg_player ON companion_messages(player_airtable_id, created_at);

CREATE TABLE IF NOT EXISTS premium_payments (
  airtable_id TEXT PRIMARY KEY,
  player_airtable_id TEXT,
  plan TEXT,             -- 'month' | 'year'
  method TEXT,           -- 'MVola' | 'Orange'
  payer_number TEXT,
  reference TEXT UNIQUE,
  amount INTEGER,
  status TEXT,           -- 'En attente' | 'Validé' | 'Refusé'
  reason TEXT,
  created_at TEXT,
  validated_at TEXT,
  validated_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_prem_pay_status ON premium_payments(status, created_at);

ALTER TABLE players ADD COLUMN companion_welcome TEXT;
ALTER TABLE players ADD COLUMN companion_welcome_on INTEGER DEFAULT 1;
ALTER TABLE players ADD COLUMN premium_trial_used INTEGER DEFAULT 0;
