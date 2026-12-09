-- ============================================================================
-- MALAWY OPEN UP — Patch schéma D1, LOT D (tournois / équipes / matchs / BR)
--
-- Les tables compétition n'ont PAS de FK (elles se relient par NOM/UID côté
-- Airtable) -> rien à retirer. Il manque seulement 3 colonnes utilisées par le
-- code applicatif :
--   tournaments.max_teams            <- « Nombre maximum d'équipes »
--   teams.signup_id                  <- « ID inscription tournoi » (équipe <-> inscription)
--   tournament_signups.tournament_id <- « ID tournoi » (clé de regroupement)
--
-- Ces 5 tables ne sont pas encore peuplées en D1 (copie juste après via
-- db/migrate-lotd.mjs). À appliquer en LOCAL puis REMOTE, AVANT la copie.
-- ============================================================================

ALTER TABLE tournaments ADD COLUMN max_teams INTEGER;
ALTER TABLE teams ADD COLUMN signup_id TEXT;
ALTER TABLE tournament_signups ADD COLUMN tournament_id TEXT;

CREATE INDEX IF NOT EXISTS idx_teams_signup   ON teams(signup_id);
CREATE INDEX IF NOT EXISTS idx_signups_tid     ON tournament_signups(tournament_id);
