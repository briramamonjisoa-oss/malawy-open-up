-- COMPAGNON HASH v1 : colonnes compagnon sur la table players.
-- Appliqué local + remote (pas de BEGIN/COMMIT : D1 remote les refuse).
ALTER TABLE players ADD COLUMN companion TEXT DEFAULT 'maki';
ALTER TABLE players ADD COLUMN companion_muted INTEGER DEFAULT 0;
ALTER TABLE players ADD COLUMN companion_hidden INTEGER DEFAULT 0;
ALTER TABLE players ADD COLUMN tour_done INTEGER DEFAULT 0;
ALTER TABLE players ADD COLUMN premium_until TEXT;
