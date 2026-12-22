-- HASH — photo de couverture du profil (plein écran, fixe, avec flou + assombrissement).
-- Appliquer en LOCAL et REMOTE :
--   npx wrangler d1 execute malawy-db --local  --file=db/schema-cover.sql
--   npx wrangler d1 execute malawy-db --remote --file=db/schema-cover.sql
ALTER TABLE players ADD COLUMN cover_url TEXT;
ALTER TABLE players ADD COLUMN cover_blur INTEGER DEFAULT 3;   -- flou 0-12 px
ALTER TABLE players ADD COLUMN cover_dim INTEGER DEFAULT 0;    -- assombrissement 0-80 %
