-- HASH — comptes Membre via Firebase Authentication : lien joueur ↔ utilisateur Firebase.
-- Appliquer en LOCAL et REMOTE :
--   npx wrangler d1 execute malawy-db --local  --file=db/schema-firebase.sql
--   npx wrangler d1 execute malawy-db --remote --file=db/schema-firebase.sql
ALTER TABLE players ADD COLUMN firebase_uid TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_players_firebase_uid ON players(firebase_uid) WHERE firebase_uid IS NOT NULL;
