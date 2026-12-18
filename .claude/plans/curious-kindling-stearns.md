# HASH — Refonte comptes Joueur / Membre (inscription e-mail, interface Membre, Paramètres, Sensi multi-jeux, retour Android, audit clics)

## Context
Aujourd'hui on ne se crée un compte que par UID Free Fire + PIN (register.js). On veut ouvrir HASH
aux **Membres** (sans Free Fire) via une **inscription e-mail multi-étapes** avec code de vérification,
mot de passe, profil (identité, intérêts…), tout en gardant les **Joueurs** et en migrant en douceur
les anciens comptes UID+PIN. Prod D1, web seul (pas d'APK). **Service e-mail : Brevo** (gratuit 300/j,
sans domaine, clé en secret). Livré en phases (A→F), chacune commit+push ; patch D1 remote appliqué en amont.

## Règles transverses (point 0 — à respecter dans TOUTES les phases)
- **Aucun nouveau design** : réutiliser `style.css` (boutons, cartes, champs `.form`/`.access-form`,
  `.stats article`, `.settings-menu`, `.message`, animations existantes). Les maquettes `design/` ne
  donnent que le DÉROULÉ et le contenu.
- **Aucun emoji comme icône** : chaque emoji « décor » des maquettes (choix Joueur/Membre, intérêts,
  écran de fin, cases profil, Paramètres) → **vraie icône SVG** dans le style des icônes de l'app
  (même trait/taille/couleurs du thème). Emojis gardés seulement dans textes utilisateurs + phrases compagnon.
- **Retour Android** (back-navigation.js) traité en Phase F.

## Données D1 (local + remote) — patch `db/schema-accounts.sql`
```sql
ALTER TABLE players ADD COLUMN account_type TEXT DEFAULT 'player';
ALTER TABLE players ADD COLUMN email TEXT;
ALTER TABLE players ADD COLUMN email_verified INTEGER DEFAULT 0;
ALTER TABLE players ADD COLUMN password_hash TEXT;
ALTER TABLE players ADD COLUMN first_name TEXT;
ALTER TABLE players ADD COLUMN last_name TEXT;
ALTER TABLE players ADD COLUMN gender TEXT;
ALTER TABLE players ADD COLUMN birth_date TEXT;
ALTER TABLE players ADD COLUMN city TEXT;
ALTER TABLE players ADD COLUMN interests_json TEXT;
ALTER TABLE players ADD COLUMN bio TEXT;
ALTER TABLE players ADD COLUMN name_changed_at TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_players_email ON players(email) WHERE email IS NOT NULL;
CREATE TABLE IF NOT EXISTS email_codes (
  airtable_id TEXT PRIMARY KEY, email TEXT, code_hash TEXT, purpose TEXT,
  attempts INTEGER DEFAULT 0, expires_at TEXT, created_at TEXT, ip TEXT );
CREATE INDEX IF NOT EXISTS idx_email_codes ON email_codes(email, purpose);
CREATE TABLE IF NOT EXISTS auth_attempts ( airtable_id TEXT PRIMARY KEY, scope TEXT, count INTEGER DEFAULT 0, window_start TEXT );
```
`src/db/index.js` : PLAYER_COLS += account_type/email/email_verified/password_hash/first_name/last_name/
gender/birth_date/city/interests_json/bio/name_changed_at. Accesseurs (style `d1().prepare`) :
`findPlayerByEmail`, `isPseudoTaken(pseudo, exceptId)`, email_codes (create/getLatest/bumpAttempt/delete),
auth_attempts (incr/get) pour limites par e-mail + IP.

## Phase A — Backend auth e-mail (Brevo) + migration douce
- `netlify/functions/_mailer.js` : `sendCode(to, code)` via Brevo `POST https://api.brevo.com/v3/smtp/email`
  (header `api-key: BREVO_API_KEY`, sender `BREVO_SENDER`), gabarit HASH simple. Secrets Worker : `BREVO_API_KEY`, `BREVO_SENDER`.
- `netlify/functions/account.js` (enregistré dans src/worker.js) — JSON, actions :
  * `send-code {email,purpose}` : limite e-mail+IP, code 6 chiffres **haché** (scrypt+sel), 10 min, **renvoi après 45 s**. purpose ∈ signup|reset|add-email.
  * `verify-code {email,code,purpose}` : vérifie hash, **≤5 essais**, expiration → renvoie un **jeton « vérifié » court** (signé, 15 min).
  * `signup {verifiedToken,accountType,password,firstName,lastName,pseudo,gender,birthDate,city,interests[],bio?,photo?,uid?}` :
    valide tout (mdp ≥8 ; pseudo 3-20 **unique** ; âge **≥13** ; intérêts **≥3** ; UID vérifié FF si player, réutilise la vérif de register.js), crée la ligne D1 (password_hash scrypt+sel, email_verified=1, display_pseudo=pseudo), jeton session (`sign({role:'player',pinAuth:1,id,exp})` — inchangé → verifyPlayer marche partout).
  * `login {email,password}` : limite e-mail+IP, vérifie hash, jeton session.
  * `forgot {email}` → send-code(reset) ; `reset {email,code,newPassword}`.
  * `add-email {code,password}` (session joueur legacy) : relie e-mail+mdp au compte UID+PIN existant.
- Réutilise `sign`, `scryptSync`+sel (register.js/player-account.js), la vérif FF de register.js. verifyPlayer **inchangé**.
- **Anciens comptes UID+PIN** : player-account.js/login PIN inchangé ; au login, si le compte n'a pas d'email → le client propose l'ajout e-mail+mdp (assistant court email→code→mdp) puis bascule en mode e-mail. Rien de cassé.

## Phase B — Assistant d'inscription (client)
- Nouveau `signup-wizard.js` (racine) : rend l'assistant DANS `#accessGate` avec les **classes style.css existantes**,
  barre de progression, transition glissée (réutiliser une anim CSS existante), bouton ‹.
  Étapes (maquette `design/hash-inscription.html`, mais design HASH) : 1 type (Joueur/Membre, **icônes SVG**),
  2 e-mail, 3 code (champ 6 chiffres, renvoi 45 s, 5 essais), 4 mot de passe (**jauge** + confirmation),
  5 prénom/nom/pseudo (unique), 6 genre/date naissance(≥13)/ville, 7 **intérêts ≥3** (icônes SVG), 8 photo+bio (« Passer »),
  **+ étape UID Free Fire** si Joueur → bienvenue → **visite du compagnon**. Chaque étape valide avant de continuer (message d'erreur clair).
  Expose `window.MOU_SIGNUP_STEP_BACK()` + `window.MOU_SIGNUP_ACTIVE` pour le retour Android.
- `index.html` `#accessGate` : connexion **e-mail + mot de passe** + « Mot de passe oublié » (code) ; bouton « Créer un compte » → assistant ; lien discret « Ancien compte (UID + PIN) ».
- app.js : stocke le jeton, charge le profil, lance la visite compagnon.

## Phase C — Interface Membre (account_type='member')
- `account_type`, `bio`, `city`, `interests`, `firstName/lastName`, `memberSince`(created) exposés par player-account GET et par players.js (payload public) ; pour Membre, player-account calcule les **4 compteurs** : Vues profil (profile_visits), Amis (relations acceptées), J'aime reçus (post_reactions « J'aime » sur ses posts), Étoiles reçues (« J'adore »).
- Profil (app.js render + `#profile`) : si member → masque UID / carte Free Fire / Guilde ; affiche pseudo/bio/ville/intérêts/« Membre depuis » + 4 cases `.stats`. Joueur = interface actuelle.
- Navbar (`navbar-v2.js`) variante Membre : **Accueil · Vidéos · Membres · Social · Profil**.
  * **Vidéos** = fil vertical plein écran en réutilisant le lecteur TikTok existant (`window.MOU_OPEN_POST_VIEWER`/`openPostViewer`) alimenté par les posts vidéo.
  * **Membres** = recherche (pseudo/ville/intérêts) en réutilisant l'UI/endpoint de recherche joueurs.
- Profil d'un autre Membre (player-profile-ui.js) : bio/ville/intérêts/membre depuis/**amis en commun**(existant)/succès/compagnon à la place du rang+guilde.

## Phase D — Paramètres + Sensi multi-jeux
- Page **Paramètres** (consolide `#settingsMenu`, mêmes styles) : Photo de profil, **Nom/pseudo** (1×/2 semaines via `name_changed_at`, **vérifié serveur** dans player-account PATCH, affiche la date du prochain changement possible), Mon compagnon (ouvre les contrôles compagnon), **Trouver mon Sensi (Joueurs only)**, Confidentialité (comptes bloqués/présence existants), Notifications (prefs existantes), Déconnexion. Sensi + Compagnon ne sont **plus** en pleine page ailleurs (lanceurs retirés).
- **Sensi multi-jeux** (sensi-ui.js) : sélecteur de jeu **Free Fire / Fortnite / PUBG Mobile**, même logique Gratuit/Premium + guides mobile & PC par jeu (généralise `sensiPremiumBlock`/`generate`). Jamais de triche.

## Phase E — Suggestions + compagnon selon le rôle
- friends.js (suggestions) : Joueur → ~**80 % Joueurs** ; Membre → surtout Membres partageant **ville/intérêts**.
- companion-pets.js + moteur de règles : lignes thème **Joueur** (Free Fire/tournois/sensi/guilde) vs **Membre** (social/amis/publications/anniversaires).
- `src/companion/guide-map.js` : chaque entrée taggée `roles:['player'|'member'|'both']` ; le compagnon ne guide/suggère **jamais** un Membre vers une fonction Joueur. `scripts/check-guide-map.mjs` mis à jour.

## Phase F — Retour Android + audit des clics
- `back-navigation.js` : étendre `collectLayers()` (ordre déjà géré par z-index) pour inclure, selon la priorité demandée : menu ⋮ (déjà), commentaires (déjà), lecteur plein écran (déjà), **panneau compagnon `.mou-cmp-ov`** [ajout], **fenêtre SYSTÈME `.sysn`** [ajout, ferme 1 bulle], **étape précédente d'inscription** (`MOU_SIGNUP_ACTIVE`→`MOU_SIGNUP_STEP_BACK`) [ajout], **sous-page Paramètres → Paramètres** [ajout], puis page précédente (navigation-fix). **Accueil** : pile vide + page=home → 1er retour = toast « Appuie encore pour quitter », 2e < 2 s = quitter. Jamais de no-op.
- `tests/click-audit.mjs` (**Playwright**, gardé dans le dépôt, +devDep package.json) : lance l'app (wrangler dev ou URL), se connecte avec un compte **Joueur** et un compte **Membre** de test (seedés en D1), visite chaque onglet/écran (inscription complète, profil, profil d'un autre, Paramètres+sous-pages, messages, compagnon, lecteur, commentaires, menus ⋮). Pour chaque cliquable (button,a,[data-tab],[onclick],[role=button],cartes) : **visible & non recouvert** (elementFromPoint au centre), **≥40×40**, **un clic produit un effet** (URL/ouverture/requête/DOM) **sans erreur console**. Teste le **retour Android** (popstate/back) depuis chaque écran. **Rapport** éléments morts/recouverts/trop petits/retours inertes + captures ; corriger et relancer **jusqu'à 0**.

## Fichiers (nouveaux / modifiés)
Nouveaux : `db/schema-accounts.sql`, `netlify/functions/account.js`, `netlify/functions/_mailer.js`,
`signup-wizard.js`, `members-ui.js` (recherche Membres), `tests/click-audit.mjs`.
Modifiés : `src/db/index.js`, `src/worker.js`, `netlify/functions/player-account.js`, `players.js`,
`friends.js`, `index.html`, `app.js`, `navbar-v2.js`, `player-profile-ui.js`, `friends-ui.js`,
`sensi-ui.js`, `companion-ui.js`, `companion-pets.js`, `src/companion/guide-map.js`,
`scripts/check-guide-map.mjs`, `back-navigation.js`, `package.json`, `sw.js`+`index.html` (cache +1).

## Vérification & livraison
1. `node --check` sur tous les fichiers ; `node scripts/check-guide-map.mjs`.
2. Patch D1 **local + remote** (`wrangler d1 execute --local|--remote --file=db/schema-accounts.sql`, sans BEGIN/COMMIT).
3. Secrets Worker : `BREVO_API_KEY`, `BREVO_SENDER` (je te donnerai les commandes `wrangler secret put`).
4. `wrangler dev` : inscription Membre + Joueur de bout en bout (code e-mail réel), login e-mail, mdp oublié, migration UID+PIN, limites (5 essais/renvoi 45 s).
5. **Audit clics** Playwright → rapport **avant/après** à 0 problème (retour Android inclus).
6. Captures : 2 étapes d'inscription, profil Membre, Paramètres.
7. Déploiement par phase : bump cache sw, commit, push `main`. **Pas d'APK.**

## Livrables finaux
Tables/colonnes D1 ajoutées (local+remote) ; service e-mail = **Brevo** ; rapport d'audit des clics (avant/après) ;
captures (inscription ×2, profil Membre, Paramètres).
