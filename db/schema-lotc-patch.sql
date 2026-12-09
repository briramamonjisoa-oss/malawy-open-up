-- ============================================================================
-- MALAWY OPEN UP — Patch schéma D1, LOT C
-- (messagerie, réactions messages, appels, notifications, abonnements push,
--  cache guilde, groupes de guilde)
--
-- Deux ajustements par rapport à db/schema.sql :
--   1. Colonnes manquantes utilisées par le code :
--        notifications_history.read_at
--        notification_queue.recipient_count, notification_queue.error
--   2. Retrait des clés étrangères (FK) sur les tables du lot C : les données
--      Airtable d'origine contiennent des références orphelines (joueurs
--      supprimés, messages effacés...) et l'import D1 n'honore pas
--      PRAGMA foreign_keys=OFF -> l'import casse sinon. Même décision que le
--      LOT B. On recrée donc les tables à FK SANS clé étrangère.
--
-- IMPORTANT : ces 8 tables ne sont pas encore peuplées en D1 (la migration de
-- leurs données vient juste après, via db/migrate-lotc.mjs). Les recréer est
-- donc sans perte. À appliquer en LOCAL puis en REMOTE, AVANT la copie.
-- ============================================================================

PRAGMA foreign_keys = OFF;

-- --- notification_queue : ajout de 2 colonnes diagnostiques (pas de FK) ------
ALTER TABLE notification_queue ADD COLUMN recipient_count INTEGER;
ALTER TABLE notification_queue ADD COLUMN error TEXT;

-- --- messages (retrait FK) ----------------------------------------------------
DROP TABLE IF EXISTS messages;
CREATE TABLE messages (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id             TEXT UNIQUE NOT NULL,
  message_id              TEXT UNIQUE,
  conversation_key        TEXT,
  from_player_airtable_id TEXT,
  from_name               TEXT,
  to_target               TEXT,
  to_name                 TEXT,
  content                 TEXT,
  created_at              TEXT,
  read_at                 TEXT,
  status                  TEXT
);
CREATE INDEX IF NOT EXISTS idx_msg_conversation ON messages(conversation_key);
CREATE INDEX IF NOT EXISTS idx_msg_created      ON messages(created_at);
CREATE INDEX IF NOT EXISTS idx_msg_from         ON messages(from_player_airtable_id);

-- --- message_reactions (retrait FK) ------------------------------------------
DROP TABLE IF EXISTS message_reactions;
CREATE TABLE message_reactions (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id        TEXT UNIQUE NOT NULL,
  reaction_key       TEXT,
  message_id         TEXT,
  player_airtable_id TEXT,
  emoji              TEXT,
  created_at         TEXT
);
CREATE INDEX IF NOT EXISTS idx_msgreact_message ON message_reactions(message_id);
CREATE INDEX IF NOT EXISTS idx_msgreact_key     ON message_reactions(reaction_key);

-- --- calls (retrait FK) -------------------------------------------------------
DROP TABLE IF EXISTS calls;
CREATE TABLE calls (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id             TEXT UNIQUE NOT NULL,
  call_id                 TEXT,
  from_player_airtable_id TEXT,
  to_player_airtable_id   TEXT,
  type                    TEXT,
  status                  TEXT,
  offer                   TEXT,
  answer                  TEXT,
  ice                     TEXT,
  created_at              TEXT,
  expires_at              TEXT,
  updated_at              TEXT
);
CREATE INDEX IF NOT EXISTS idx_calls_from   ON calls(from_player_airtable_id);
CREATE INDEX IF NOT EXISTS idx_calls_to     ON calls(to_player_airtable_id);
CREATE INDEX IF NOT EXISTS idx_calls_status ON calls(status);
CREATE INDEX IF NOT EXISTS idx_calls_callid ON calls(call_id);

-- --- push_subscriptions (retrait FK) -----------------------------------------
DROP TABLE IF EXISTS push_subscriptions;
CREATE TABLE push_subscriptions (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id        TEXT UNIQUE NOT NULL,
  endpoint           TEXT,
  p256dh             TEXT,
  auth               TEXT,
  player_airtable_id TEXT,
  pseudo             TEXT,
  uid                TEXT,
  active             INTEGER,
  created_at         TEXT
);
CREATE INDEX IF NOT EXISTS idx_push_player   ON push_subscriptions(player_airtable_id);
CREATE INDEX IF NOT EXISTS idx_push_endpoint ON push_subscriptions(endpoint);

-- --- notifications_history (retrait FK + ajout read_at) ----------------------
DROP TABLE IF EXISTS notifications_history;
CREATE TABLE notifications_history (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id        TEXT UNIQUE NOT NULL,
  player_airtable_id TEXT,
  title              TEXT,
  message            TEXT,
  url                TEXT,
  created_at         TEXT,
  read_at            TEXT,
  notification_key   TEXT
);
CREATE INDEX IF NOT EXISTS idx_notifhist_player ON notifications_history(player_airtable_id);
CREATE INDEX IF NOT EXISTS idx_notifhist_key    ON notifications_history(notification_key);

-- --- guild_groups (retrait FK) -----------------------------------------------
DROP TABLE IF EXISTS guild_groups;
CREATE TABLE guild_groups (
  id                       INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id              TEXT UNIQUE NOT NULL,
  group_id                 TEXT,
  guild_id                 TEXT,
  name                     TEXT,
  level                    INTEGER,
  region                   TEXT,
  leader_record_airtable_id TEXT,
  leader_uid               TEXT,
  leader_name              TEXT,
  officers                 TEXT,
  status                   TEXT,
  created_at               TEXT,
  updated_at               TEXT,
  photo_url                TEXT
);
CREATE INDEX IF NOT EXISTS idx_groups_guild ON guild_groups(guild_id);
CREATE INDEX IF NOT EXISTS idx_groups_group ON guild_groups(group_id);
