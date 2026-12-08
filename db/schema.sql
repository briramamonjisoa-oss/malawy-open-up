-- ============================================================================
-- MALAWY OPEN UP — Schéma Cloudflare D1 (SQLite)
-- Migration Airtable -> D1, ÉTAPE 1 : préparation de la base (aucun changement
-- de comportement de l'appli ; DB_BACKEND reste "airtable").
--
-- Conventions :
--   * 1 table D1 par table Airtable.
--   * Colonnes en snake_case.
--   * Chaque table a : id (PK interne) + airtable_id TEXT UNIQUE (clé d'origine
--     Airtable "rec...", sert de cible aux clés étrangères pendant la migration).
--   * Les liens entre tables (joueurs, posts, messages, relations...) pointent
--     vers players(airtable_id) / posts(airtable_id) / etc.
--   * Les tables de compétition (tournois/équipes/matchs/BR) relient par NOM/UID
--     côté Airtable (pas de record id) -> pas de clé étrangère, colonnes texte.
--
-- MÉDIAS / PIÈCES JOINTES :
--   Dans cette base, AUCUN champ n'est une vraie pièce jointe Airtable.
--   Toutes les "photos/fichiers" sont déjà des URL externes (Cloudinary) stockées
--   en TEXTE. Colonnes concernées (candidates à un passage R2 plus tard) :
--     players.photo_url, posts.author_photo_url, posts.image_urls (JSON d'URL),
--     comments.author_photo_url, stories.author_photo_url, stories.media_url,
--     messages.content (peut contenir "[[MOU_MEDIA]]{...url...}"),
--     guild_groups.photo_url, tournaments.poster_url,
--     tournament_signups.logo_url, battle_royale_results.screenshot_url.
--   => Pas d'extraction d'attachement nécessaire : ce sont déjà des URL.
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ============================================================================
-- 1. JOUEURS — Airtable "Inscriptions" (tblz0rJpaQBpafBN2)
-- ============================================================================
CREATE TABLE IF NOT EXISTS players (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id             TEXT UNIQUE NOT NULL,
  pseudo_free_fire        TEXT,                 -- "Pseudo Free Fire"
  display_pseudo          TEXT,                 -- "Nom affiché MALAWY"
  uid_free_fire           TEXT,                 -- "ID Free Fire"
  photo_url               TEXT,                 -- "Photo" (URL Cloudinary)
  status                  TEXT,                 -- "Statut inscription"
  pin_hash                TEXT,                 -- "PIN hash" (salt$hash)
  profile_color           TEXT,                 -- "Couleur profil"
  free_fire_profile_json  TEXT,                 -- "Profil Free Fire JSON"
  free_fire_synced_at     TEXT,                 -- "Profil Free Fire synchronisé le"
  last_seen               TEXT,                 -- présence (fldnilxQoLEsLNiH2)
  circle_seen             TEXT,                 -- présence "Cercle" (fld6FLW3XcwyuqgRo)
  combat_mode             TEXT,                 -- "Mode de combat"
  points                  INTEGER,              -- "Points"
  wins                    INTEGER,              -- "Victoires"
  losses                  INTEGER,              -- "Défaites"
  matches_played          INTEGER               -- "Matchs joués"
);
CREATE INDEX IF NOT EXISTS idx_players_uid    ON players(uid_free_fire);
CREATE INDEX IF NOT EXISTS idx_players_status ON players(status);

-- ============================================================================
-- 2. RELATIONS D'AMIS — Airtable "Relations" (tblQoAGcQhii58Hwe)
-- ============================================================================
CREATE TABLE IF NOT EXISTS friend_relations (
  id                        INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id               TEXT UNIQUE NOT NULL,
  relation_key              TEXT,               -- clé paire triée "idA_idB"
  from_player_airtable_id   TEXT,               -- "Joueur demandeur ID"
  from_name                 TEXT,
  to_player_airtable_id     TEXT,               -- "Joueur destinataire ID"
  to_name                   TEXT,
  status                    TEXT,               -- En attente / Acceptée / Bloquée
  created_at                TEXT,
  updated_at                TEXT,
  FOREIGN KEY (from_player_airtable_id) REFERENCES players(airtable_id),
  FOREIGN KEY (to_player_airtable_id)   REFERENCES players(airtable_id)
);
-- NB: relation_key n'est PAS unique (l'historique Airtable contient parfois
-- plusieurs enregistrements pour la même paire). findRelationByKey prend le 1er.
CREATE INDEX IF NOT EXISTS idx_rel_key  ON friend_relations(relation_key);
CREATE INDEX IF NOT EXISTS idx_rel_from        ON friend_relations(from_player_airtable_id);
CREATE INDEX IF NOT EXISTS idx_rel_to          ON friend_relations(to_player_airtable_id);
CREATE INDEX IF NOT EXISTS idx_rel_status      ON friend_relations(status);

-- ============================================================================
-- 3. PUBLICATIONS — Airtable "Publications" (tbltBxmUUVIfPYLCs)
-- ============================================================================
CREATE TABLE IF NOT EXISTS posts (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id        TEXT UNIQUE NOT NULL,
  title              TEXT,
  author_airtable_id TEXT,                      -- auteur (FK players)
  author_pseudo      TEXT,
  author_photo_url   TEXT,                      -- URL
  content            TEXT,
  image_urls         TEXT,                      -- tableau JSON d'URL (Cloudinary)
  created_at         TEXT,
  status             TEXT,                      -- "Publié"
  FOREIGN KEY (author_airtable_id) REFERENCES players(airtable_id)
);
CREATE INDEX IF NOT EXISTS idx_posts_author  ON posts(author_airtable_id);
CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at);
CREATE INDEX IF NOT EXISTS idx_posts_status  ON posts(status);

-- ============================================================================
-- 4. RÉACTIONS AUX POSTS — Airtable "Réactions" (tblQ9pxLdxCtRikyR)
-- ============================================================================
CREATE TABLE IF NOT EXISTS post_reactions (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id        TEXT UNIQUE NOT NULL,
  reaction_key       TEXT,                      -- "postId_playerId"
  post_airtable_id   TEXT,                      -- FK posts
  author_airtable_id TEXT,                      -- FK players
  type               TEXT,                      -- J'aime / J'adore / Haha
  created_at         TEXT,
  FOREIGN KEY (post_airtable_id)   REFERENCES posts(airtable_id),
  FOREIGN KEY (author_airtable_id) REFERENCES players(airtable_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_postreact_key ON post_reactions(reaction_key);
CREATE INDEX IF NOT EXISTS idx_postreact_post       ON post_reactions(post_airtable_id);

-- ============================================================================
-- 5. COMMENTAIRES — Airtable "Commentaires" (tblMi1WWNVioVT2As)
-- ============================================================================
CREATE TABLE IF NOT EXISTS comments (
  id                        INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id               TEXT UNIQUE NOT NULL,
  text                      TEXT,
  post_airtable_id          TEXT,               -- FK posts
  parent_comment_airtable_id TEXT,              -- FK comments (réponse) ; peut être NULL
  author_airtable_id        TEXT,               -- FK players
  author_pseudo             TEXT,
  author_photo_url          TEXT,
  created_at                TEXT,
  FOREIGN KEY (post_airtable_id)           REFERENCES posts(airtable_id),
  FOREIGN KEY (parent_comment_airtable_id) REFERENCES comments(airtable_id),
  FOREIGN KEY (author_airtable_id)         REFERENCES players(airtable_id)
);
CREATE INDEX IF NOT EXISTS idx_comments_post    ON comments(post_airtable_id);
CREATE INDEX IF NOT EXISTS idx_comments_author  ON comments(author_airtable_id);
CREATE INDEX IF NOT EXISTS idx_comments_created ON comments(created_at);

-- ============================================================================
-- 6. MESSAGES (privés + groupes de guilde) — Airtable "Messages" (tblvtmlhTFkVdsX0C)
-- ============================================================================
CREATE TABLE IF NOT EXISTS messages (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id             TEXT UNIQUE NOT NULL,
  message_id              TEXT UNIQUE,          -- "msg_<uuid>" (clé métier)
  conversation_key        TEXT,                 -- "idA_idB" ou "group:<guildId>"
  from_player_airtable_id TEXT,                 -- expéditeur (FK players)
  from_name               TEXT,
  to_target               TEXT,                 -- joueur id OU "group:<key>" (polymorphe)
  to_name                 TEXT,
  content                 TEXT,                 -- peut contenir "[[MOU_MEDIA]]{url}"
  created_at              TEXT,
  read_at                 TEXT,
  status                  TEXT,                 -- Envoyé / Supprimé
  FOREIGN KEY (from_player_airtable_id) REFERENCES players(airtable_id)
);
CREATE INDEX IF NOT EXISTS idx_msg_conversation ON messages(conversation_key);
CREATE INDEX IF NOT EXISTS idx_msg_created      ON messages(created_at);
CREATE INDEX IF NOT EXISTS idx_msg_from         ON messages(from_player_airtable_id);

-- ============================================================================
-- 7. RÉACTIONS AUX MESSAGES — Airtable "Réactions messages" (tblIIl8Kj2yoXOljw)
-- ============================================================================
CREATE TABLE IF NOT EXISTS message_reactions (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id        TEXT UNIQUE NOT NULL,
  reaction_key       TEXT,
  message_id         TEXT,                      -- FK messages.message_id
  player_airtable_id TEXT,                      -- FK players
  emoji              TEXT,
  created_at         TEXT,
  FOREIGN KEY (message_id)         REFERENCES messages(message_id),
  FOREIGN KEY (player_airtable_id) REFERENCES players(airtable_id)
);
CREATE INDEX IF NOT EXISTS idx_msgreact_message ON message_reactions(message_id);
CREATE INDEX IF NOT EXISTS idx_msgreact_key     ON message_reactions(reaction_key);

-- ============================================================================
-- 8. STORIES — Airtable "Stories" (tblxP7R5Pa9hbOJ1Z)
-- ============================================================================
CREATE TABLE IF NOT EXISTS stories (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id        TEXT UNIQUE NOT NULL,
  author_airtable_id TEXT,                      -- FK players
  author_pseudo      TEXT,
  author_photo_url   TEXT,                      -- URL
  media_url          TEXT,                      -- URL (image/vidéo)
  caption            TEXT,
  created_at         TEXT,
  expires_at         TEXT,
  audience           TEXT,                      -- Tous / Amis
  status             TEXT,                      -- Publié
  FOREIGN KEY (author_airtable_id) REFERENCES players(airtable_id)
);
CREATE INDEX IF NOT EXISTS idx_stories_author  ON stories(author_airtable_id);
CREATE INDEX IF NOT EXISTS idx_stories_expires ON stories(expires_at);
CREATE INDEX IF NOT EXISTS idx_stories_status  ON stories(status);

-- ============================================================================
-- 9. RÉACTIONS AUX STORIES — Airtable "Réactions stories" (tbll4617fx7IWwHIF)
-- ============================================================================
CREATE TABLE IF NOT EXISTS story_reactions (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id        TEXT UNIQUE NOT NULL,
  reaction_key       TEXT,                      -- "storyId_playerId"
  story_airtable_id  TEXT,                      -- FK stories
  player_airtable_id TEXT,                      -- FK players
  player_pseudo      TEXT,
  type               TEXT,                      -- Cœur / Étoile
  created_at         TEXT,
  FOREIGN KEY (story_airtable_id)  REFERENCES stories(airtable_id),
  FOREIGN KEY (player_airtable_id) REFERENCES players(airtable_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_storyreact_key ON story_reactions(reaction_key);
CREATE INDEX IF NOT EXISTS idx_storyreact_story      ON story_reactions(story_airtable_id);

-- ============================================================================
-- 10. PRÉSENCE — Airtable "Présence" (tblWeARZwdTBJrMiP)
-- ============================================================================
CREATE TABLE IF NOT EXISTS presence (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id        TEXT UNIQUE NOT NULL,
  player_airtable_id TEXT,                      -- FK players
  pseudo             TEXT,
  last_seen          TEXT,
  hidden             INTEGER,                   -- 0/1
  FOREIGN KEY (player_airtable_id) REFERENCES players(airtable_id)
);
CREATE INDEX IF NOT EXISTS idx_presence_player ON presence(player_airtable_id);

-- ============================================================================
-- 11. APPELS — Airtable "Appels" (tblurcTUHZq4hgYVo)
-- ============================================================================
CREATE TABLE IF NOT EXISTS calls (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id             TEXT UNIQUE NOT NULL,
  call_id                 TEXT,
  from_player_airtable_id TEXT,                 -- FK players
  to_player_airtable_id   TEXT,                 -- FK players
  type                    TEXT,
  status                  TEXT,
  offer                   TEXT,
  answer                  TEXT,
  ice                     TEXT,
  created_at              TEXT,
  expires_at              TEXT,
  updated_at              TEXT,
  FOREIGN KEY (from_player_airtable_id) REFERENCES players(airtable_id),
  FOREIGN KEY (to_player_airtable_id)   REFERENCES players(airtable_id)
);
CREATE INDEX IF NOT EXISTS idx_calls_from   ON calls(from_player_airtable_id);
CREATE INDEX IF NOT EXISTS idx_calls_to     ON calls(to_player_airtable_id);
CREATE INDEX IF NOT EXISTS idx_calls_status ON calls(status);

-- ============================================================================
-- 12. VISITES DE PROFIL — Airtable "Visites profil"
-- ============================================================================
CREATE TABLE IF NOT EXISTS profile_visits (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id         TEXT UNIQUE NOT NULL,
  visitor_airtable_id TEXT,                     -- "Visiteur ID" (FK players)
  profile_airtable_id TEXT,                     -- "Profil ID" (FK players)
  visited_at          TEXT,                     -- "Date"
  FOREIGN KEY (visitor_airtable_id) REFERENCES players(airtable_id),
  FOREIGN KEY (profile_airtable_id) REFERENCES players(airtable_id)
);
CREATE INDEX IF NOT EXISTS idx_visits_profile ON profile_visits(profile_airtable_id);
CREATE INDEX IF NOT EXISTS idx_visits_visitor ON profile_visits(visitor_airtable_id);

-- ============================================================================
-- 13. GUILDES (cache) — Airtable "Guildes" (tblHgA9YIuR9Oqwe5)
-- ============================================================================
CREATE TABLE IF NOT EXISTS guilds (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id    TEXT UNIQUE NOT NULL,
  guild_id       TEXT,                          -- id Free Fire de la guilde
  name           TEXT,
  level          INTEGER,
  region         TEXT,
  members        INTEGER,
  capacity       INTEGER,
  online         INTEGER,
  leader         TEXT,
  leader_uid     TEXT,
  leader_json    TEXT,
  raw            TEXT,
  synced_at      TEXT
);
CREATE INDEX IF NOT EXISTS idx_guilds_guild_id ON guilds(guild_id);

-- ============================================================================
-- 14. GROUPES DE GUILDE — Airtable "Groupes" (tblOf7CoOFBKpIueo)
-- ============================================================================
CREATE TABLE IF NOT EXISTS guild_groups (
  id                       INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id              TEXT UNIQUE NOT NULL,
  group_id                 TEXT,
  guild_id                 TEXT,
  name                     TEXT,
  level                    INTEGER,
  region                   TEXT,
  leader_record_airtable_id TEXT,               -- FK players
  leader_uid               TEXT,
  leader_name              TEXT,
  officers                 TEXT,                 -- liste (ids/UID)
  status                   TEXT,
  created_at               TEXT,
  updated_at               TEXT,
  photo_url                TEXT,                 -- URL
  FOREIGN KEY (leader_record_airtable_id) REFERENCES players(airtable_id)
);
CREATE INDEX IF NOT EXISTS idx_groups_guild ON guild_groups(guild_id);
CREATE INDEX IF NOT EXISTS idx_groups_group ON guild_groups(group_id);

-- ============================================================================
-- 15. TOURNOIS — Airtable "Tournois"
-- ============================================================================
CREATE TABLE IF NOT EXISTS tournaments (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id            TEXT UNIQUE NOT NULL,
  name                   TEXT,                  -- "Nom du tournoi"
  game                   TEXT,                  -- "Jeu"
  format                 TEXT,                  -- "Format"
  status                 TEXT,                  -- "Statut"
  rules                  TEXT,                  -- "Description et règles"
  tournament_date        TEXT,                  -- "Date du tournoi"
  registration_deadline  TEXT,                  -- "Date limite inscription"
  poster_url             TEXT                   -- "Affiche du tournoi" (URL)
);
CREATE INDEX IF NOT EXISTS idx_tournaments_status ON tournaments(status);

-- ============================================================================
-- 16. INSCRIPTIONS TOURNOIS — Airtable "Inscriptions tournois"
-- ============================================================================
CREATE TABLE IF NOT EXISTS tournament_signups (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id      TEXT UNIQUE NOT NULL,
  team_name        TEXT,                        -- "Nom équipe"
  captain          TEXT,                        -- "Chef équipe"
  captain_uid      TEXT,                        -- "ID Free Fire chef"
  logo_url         TEXT,                        -- "Logo équipe" (URL)
  player_1         TEXT,  player_1_uid  TEXT,   -- "Joueur 1" / "ID joueur 1"
  player_2         TEXT,  player_2_uid  TEXT,
  player_3         TEXT,  player_3_uid  TEXT,
  player_4         TEXT,  player_4_uid  TEXT,
  substitute_1     TEXT,  substitute_1_uid TEXT,-- "Remplaçant 1" / "ID remplaçant 1"
  substitute_2     TEXT,  substitute_2_uid TEXT,
  tournament_name  TEXT,                        -- "Nom tournoi"
  game             TEXT,
  format           TEXT,
  status           TEXT,                        -- "Statut"
  registered_at    TEXT,                        -- "Date inscription"
  points           INTEGER,
  wins             INTEGER,                     -- "Victoires"
  losses           INTEGER,                     -- "Défaites"
  players_list     TEXT                         -- "Joueurs" (texte agrégé)
);
CREATE INDEX IF NOT EXISTS idx_signups_tournament ON tournament_signups(tournament_name);
CREATE INDEX IF NOT EXISTS idx_signups_status     ON tournament_signups(status);

-- ============================================================================
-- 17. ÉQUIPES — Airtable "Equipes"
-- ============================================================================
CREATE TABLE IF NOT EXISTS teams (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id      TEXT UNIQUE NOT NULL,
  team_name        TEXT,                        -- "Nom équipe"
  status           TEXT,
  points           INTEGER,
  wins             INTEGER,                     -- "Victoires"
  losses           INTEGER,                     -- "Défaites"
  tournament_name  TEXT,                        -- "Nom tournoi"
  format           TEXT,
  players_list     TEXT                         -- "Joueurs"
);
CREATE INDEX IF NOT EXISTS idx_teams_tournament ON teams(tournament_name);

-- ============================================================================
-- 18. MATCHS — Airtable "Matchs"
-- ============================================================================
CREATE TABLE IF NOT EXISTS matches (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id  TEXT UNIQUE NOT NULL,
  team_a       TEXT,                            -- "Équipe A"
  team_b       TEXT,                            -- "Équipe B"
  score_a      INTEGER,                         -- "Score A"
  score_b      INTEGER,                         -- "Score B"
  mode         TEXT,                            -- "Mode"
  status       TEXT,                            -- "Statut"
  match_date   TEXT                             -- "Date du match"
);
CREATE INDEX IF NOT EXISTS idx_matches_date   ON matches(match_date);
CREATE INDEX IF NOT EXISTS idx_matches_status ON matches(status);

-- ============================================================================
-- 19. RÉSULTATS BATTLE ROYALE — Airtable "Résultats Battle Royale"
-- ============================================================================
CREATE TABLE IF NOT EXISTS battle_royale_results (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id      TEXT UNIQUE NOT NULL,
  tournament_id    TEXT,                        -- "ID tournoi"
  signup_id        TEXT,                        -- "ID inscription tournoi"
  tournament_name  TEXT,                        -- "Nom tournoi"
  pseudo           TEXT,
  map_number       INTEGER,                     -- "Map"
  ranking          INTEGER,                     -- "Classement"
  kills            INTEGER,
  placement_points INTEGER,                     -- "Points classement"
  kill_points      INTEGER,                     -- "Points kills"
  total_points     INTEGER,                     -- "Total points"
  screenshot_url   TEXT                         -- "Capture résultat" (URL)
);
CREATE INDEX IF NOT EXISTS idx_br_tournament ON battle_royale_results(tournament_id);
CREATE INDEX IF NOT EXISTS idx_br_signup     ON battle_royale_results(signup_id);

-- ============================================================================
-- 20. ABONNEMENTS PUSH — Airtable "Push subscriptions"
-- ============================================================================
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id        TEXT UNIQUE NOT NULL,
  endpoint           TEXT,
  p256dh             TEXT,
  auth               TEXT,
  player_airtable_id TEXT,                      -- "Player record ID" (FK players)
  pseudo             TEXT,
  uid                TEXT,
  active             INTEGER,                   -- 0/1
  created_at         TEXT,
  FOREIGN KEY (player_airtable_id) REFERENCES players(airtable_id)
);
CREATE INDEX IF NOT EXISTS idx_push_player   ON push_subscriptions(player_airtable_id);
CREATE INDEX IF NOT EXISTS idx_push_endpoint ON push_subscriptions(endpoint);

-- ============================================================================
-- 21. FILE D'ATTENTE NOTIFICATIONS — Airtable "Notification queue"
-- ============================================================================
CREATE TABLE IF NOT EXISTS notification_queue (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id      TEXT UNIQUE NOT NULL,
  title            TEXT,                        -- "Title"
  message          TEXT,                        -- "Message"
  url              TEXT,                        -- "URL"
  target_type      TEXT,                        -- "Target type" (player/tournament)
  target_id        TEXT,                        -- "Target ID"
  scheduled_at     TEXT,                        -- "Scheduled At"
  sent_at          TEXT,                        -- "Sent At"
  status           TEXT,                        -- "Status"
  notification_key TEXT                         -- "Notification Key"
);
CREATE INDEX IF NOT EXISTS idx_queue_key    ON notification_queue(notification_key);
CREATE INDEX IF NOT EXISTS idx_queue_status ON notification_queue(status);

-- ============================================================================
-- 22. HISTORIQUE NOTIFICATIONS — Airtable "Notifications"
-- ============================================================================
CREATE TABLE IF NOT EXISTS notifications_history (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  airtable_id        TEXT UNIQUE NOT NULL,
  player_airtable_id TEXT,                      -- "Player record ID" (FK players)
  title              TEXT,
  message            TEXT,
  url                TEXT,
  created_at         TEXT,                      -- "Created At"
  notification_key   TEXT,                      -- "Notification Key"
  FOREIGN KEY (player_airtable_id) REFERENCES players(airtable_id)
);
CREATE INDEX IF NOT EXISTS idx_notifhist_player ON notifications_history(player_airtable_id);
CREATE INDEX IF NOT EXISTS idx_notifhist_key    ON notifications_history(notification_key);
