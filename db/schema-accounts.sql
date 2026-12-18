-- HASH — refonte comptes Joueur/Membre : inscription e-mail, mot de passe, profil Membre.
ALTER TABLE players ADD COLUMN account_type TEXT DEFAULT 'player';  -- 'player' | 'member'
ALTER TABLE players ADD COLUMN email TEXT;
ALTER TABLE players ADD COLUMN email_verified INTEGER DEFAULT 0;
ALTER TABLE players ADD COLUMN password_hash TEXT;                  -- scrypt : sel$hash
ALTER TABLE players ADD COLUMN first_name TEXT;
ALTER TABLE players ADD COLUMN last_name TEXT;
ALTER TABLE players ADD COLUMN gender TEXT;                         -- 'f' | 'h' | 'n'
ALTER TABLE players ADD COLUMN birth_date TEXT;                     -- AAAA-MM-JJ
ALTER TABLE players ADD COLUMN city TEXT;
ALTER TABLE players ADD COLUMN interests_json TEXT;                 -- JSON array
ALTER TABLE players ADD COLUMN bio TEXT;
ALTER TABLE players ADD COLUMN name_changed_at TEXT;               -- dernier changement de pseudo
CREATE UNIQUE INDEX IF NOT EXISTS idx_players_email ON players(email) WHERE email IS NOT NULL;

-- Codes de vérification e-mail (haché, 10 min, 5 essais).
CREATE TABLE IF NOT EXISTS email_codes (
  airtable_id TEXT PRIMARY KEY,
  email TEXT,
  code_hash TEXT,
  purpose TEXT,              -- 'signup' | 'reset' | 'add-email'
  attempts INTEGER DEFAULT 0,
  expires_at TEXT,
  created_at TEXT,
  ip TEXT
);
CREATE INDEX IF NOT EXISTS idx_email_codes ON email_codes(email, purpose, created_at);

-- Limites d'essais (connexion / envoi de code) par e-mail et par IP.
CREATE TABLE IF NOT EXISTS auth_attempts (
  airtable_id TEXT PRIMARY KEY,
  scope TEXT,                -- ex. 'login:email', 'send:ip'
  count INTEGER DEFAULT 0,
  window_start TEXT
);
CREATE INDEX IF NOT EXISTS idx_auth_attempts ON auth_attempts(scope);
