// ============================================================================
// MALAWY OPEN UP — Couche d'accès aux données (Data Access Layer)
// Migration Airtable -> Cloudflare D1, ÉTAPE 2.
//
// Une fonction par opération métier. Chaque fonction choisit la source de
// données selon la variable d'environnement DB_BACKEND :
//   - "airtable" (défaut) : comportement actuel, via l'API Airtable.
//   - "d1"                 : lit/écrit la base Cloudflare D1 (binding env.DB).
//
// IMPORTANT : pour que le code métier des fonctions (API Free Fire, hash PIN,
// signature de token, notifications) reste INCHANGÉ, chaque fonction renvoie
// des enregistrements à la FORME AIRTABLE : { id: "<id>", fields: { "Nom du
// champ Airtable": valeur, ... } }. La version D1 traduit les colonnes
// snake_case vers ces noms de champs (et inversement pour les écritures).
//
// Ce module ne contient AUCUNE logique métier : seulement de l'accès données.
// ============================================================================

const crypto = require('crypto');
const { airtable } = require('../../netlify/functions/auth');

function env() { return globalThis.__MOU_ENV || process.env || {}; }
function backend() { return String(env().DB_BACKEND || 'airtable').toLowerCase() === 'd1' ? 'd1' : 'airtable'; }
function d1() {
  const db = env().DB;
  if (!db) throw new Error('D1 indisponible : le binding "DB" est absent du Worker (DB_BACKEND=d1).');
  return db;
}
function newId() { return 'd1_' + crypto.randomUUID(); }

const PLAYERS_TABLE = 'Inscriptions';
const PUSH_TABLE = 'Push subscriptions';

// --- Mappage champ Airtable <-> colonne D1 -------------------------------
const PLAYER_COLS = {
  'Pseudo Free Fire': 'pseudo_free_fire',
  'Nom affiché MALAWY': 'display_pseudo',
  'ID Free Fire': 'uid_free_fire',
  'Photo': 'photo_url',
  'Statut inscription': 'status',
  'PIN hash': 'pin_hash',
  'Couleur profil': 'profile_color',
  'Profil Free Fire JSON': 'free_fire_profile_json',
  'Profil Free Fire synchronisé le': 'free_fire_synced_at',
  'Mode de combat': 'combat_mode',
  'Points': 'points',
  'Victoires': 'wins',
  'Défaites': 'losses',
  'Matchs joués': 'matches_played',
  'Dernière activité': 'last_seen',
  'Dernière activité Cercle': 'circle_seen',
  'Disposition publications': 'post_layout',
  'Préférences notifications': 'notif_prefs_json',
  'Compagnon': 'companion',
  'Compagnon muet': 'companion_muted',
  'Compagnon caché': 'companion_hidden',
  'Visite guidée faite': 'tour_done',
  'Premium jusquau': 'premium_until',
  'Message accueil': 'companion_welcome',
  'Accueil actif': 'companion_welcome_on',
  'Essai premium utilisé': 'premium_trial_used',
  'Type de compte': 'account_type',
  'Email': 'email',
  'Email vérifié': 'email_verified',
  'Mot de passe hash': 'password_hash',
  'Prénom': 'first_name',
  'Nom': 'last_name',
  'Genre': 'gender',
  'Date de naissance': 'birth_date',
  'Ville': 'city',
  'Centres intérêt': 'interests_json',
  'Bio': 'bio',
  'Pseudo changé le': 'name_changed_at',
  'Firebase UID': 'firebase_uid',
  'Couverture URL': 'cover_url',
  'Couverture flou': 'cover_blur',
  'Couverture assombri': 'cover_dim'
};
const PUSH_COLS = {
  'Endpoint': 'endpoint',
  'P256dh': 'p256dh',
  'Auth': 'auth',
  'Player record ID': 'player_airtable_id',
  'Pseudo': 'pseudo',
  'UID': 'uid',
  'Active': 'active',
  'Created At': 'created_at'
};
function invert(map) { const out = {}; for (const k in map) out[map[k]] = k; return out; }
const PLAYER_COL_TO_FIELD = invert(PLAYER_COLS);
const PUSH_COL_TO_FIELD = invert(PUSH_COLS);

// Ligne D1 -> enregistrement forme Airtable { id, fields }
function rowToRecord(row, colToField) {
  if (!row) return null;
  const fields = {};
  for (const col in row) {
    if (col === 'id' || col === 'airtable_id') continue;
    const field = colToField[col];
    if (field === undefined) continue;
    const v = row[col];
    if (v === null || v === undefined) continue;
    fields[field] = v;
  }
  return { id: row.airtable_id, fields };
}
// fields forme Airtable -> ligne D1 (booléens -> 0/1)
function fieldsToRow(fields, colMap) {
  const row = {};
  for (const f in fields) {
    const col = colMap[f];
    if (!col) continue;
    let v = fields[f];
    if (typeof v === 'boolean') v = v ? 1 : 0;
    row[col] = v;
  }
  return row;
}

// --- Helpers Airtable ----------------------------------------------------
async function atAll(table) {
  let records = [], offset;
  do {
    const q = new URLSearchParams({ pageSize: '100' });
    if (offset) q.set('offset', offset);
    const d = await airtable(encodeURIComponent(table) + '?' + q.toString());
    records.push(...(d.records || []));
    offset = d.offset;
  } while (offset);
  return records;
}

// ========================================================================
// JOUEURS (table Airtable "Inscriptions" / table D1 "players")
// ========================================================================

async function listPlayers() {
  if (backend() === 'd1') {
    const { results } = await d1().prepare('SELECT * FROM players').all();
    return (results || []).map(r => rowToRecord(r, PLAYER_COL_TO_FIELD));
  }
  return atAll(PLAYERS_TABLE);
}

async function getPlayerById(id) {
  if (backend() === 'd1') {
    const row = await d1().prepare('SELECT * FROM players WHERE airtable_id = ?').bind(String(id)).first();
    return rowToRecord(row, PLAYER_COL_TO_FIELD);
  }
  return airtable(PLAYERS_TABLE + '/' + encodeURIComponent(id));
}

// Renvoie un TABLEAU (permet la détection de doublons d'UID à la connexion).
async function findPlayersByUid(uid) {
  const u = String(uid || '').trim();
  if (backend() === 'd1') {
    const { results } = await d1().prepare('SELECT * FROM players WHERE uid_free_fire = ?').bind(u).all();
    return (results || []).map(r => rowToRecord(r, PLAYER_COL_TO_FIELD));
  }
  const records = await atAll(PLAYERS_TABLE);
  return records.filter(r => String(r.fields?.['ID Free Fire'] || '').trim() === u);
}

async function createPlayer(fields) {
  if (backend() === 'd1') {
    const id = newId();
    const row = fieldsToRow(fields, PLAYER_COLS);
    row.airtable_id = id;
    const cols = Object.keys(row);
    const sql = 'INSERT INTO players (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')';
    await d1().prepare(sql).bind(...cols.map(c => row[c])).run();
    return { id, fields: { ...fields } };
  }
  const r = await airtable(encodeURIComponent(PLAYERS_TABLE), { method: 'POST', body: JSON.stringify({ records: [{ fields }] }) });
  const rec = r.records && r.records[0];
  return { id: rec && rec.id, fields: (rec && rec.fields) || fields };
}

async function updatePlayer(id, fields) {
  if (backend() === 'd1') {
    const row = fieldsToRow(fields, PLAYER_COLS);
    const cols = Object.keys(row);
    if (cols.length) {
      const sql = 'UPDATE players SET ' + cols.map(c => c + ' = ?').join(', ') + ' WHERE airtable_id = ?';
      await d1().prepare(sql).bind(...cols.map(c => row[c]), String(id)).run();
    }
    return getPlayerById(id);
  }
  const out = await airtable(PLAYERS_TABLE + '/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ fields }) });
  return { id: out.id, fields: out.fields || {} };
}

async function deletePlayer(id) {
  if (backend() === 'd1') {
    await d1().prepare('DELETE FROM players WHERE airtable_id = ?').bind(String(id)).run();
    return;
  }
  await airtable(PLAYERS_TABLE + '/' + encodeURIComponent(id), { method: 'DELETE' });
}

// ========================================================================
// ABONNEMENTS PUSH (table Airtable "Push subscriptions" / D1 "push_subscriptions")
// ========================================================================

async function upsertPushSubscription(fields) {
  const endpoint = String(fields.Endpoint || '').trim();
  if (backend() === 'd1') {
    const existing = await d1().prepare('SELECT airtable_id FROM push_subscriptions WHERE endpoint = ?').bind(endpoint).first();
    const row = fieldsToRow(fields, PUSH_COLS);
    if (existing) {
      const cols = Object.keys(row);
      const sql = 'UPDATE push_subscriptions SET ' + cols.map(c => c + ' = ?').join(', ') + ' WHERE airtable_id = ?';
      await d1().prepare(sql).bind(...cols.map(c => row[c]), existing.airtable_id).run();
    } else {
      row.airtable_id = newId();
      const cols = Object.keys(row);
      const sql = 'INSERT INTO push_subscriptions (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')';
      await d1().prepare(sql).bind(...cols.map(c => row[c])).run();
    }
    return;
  }
  let existing = [], offset;
  do {
    const q = new URLSearchParams({ pageSize: '100' });
    if (offset) q.set('offset', offset);
    const rows = await airtable(encodeURIComponent(PUSH_TABLE) + '?' + q.toString());
    existing.push(...(rows.records || []));
    offset = rows.offset;
  } while (offset);
  const match = existing.find(r => String(r.fields?.Endpoint || '').trim() === endpoint);
  if (match) await airtable(encodeURIComponent(PUSH_TABLE) + '/' + encodeURIComponent(match.id), { method: 'PATCH', body: JSON.stringify({ fields }) });
  else await airtable(encodeURIComponent(PUSH_TABLE), { method: 'POST', body: JSON.stringify({ records: [{ fields }] }) });
}

// ========================================================================
// RELATIONS D'AMIS (Airtable "Relations joueurs" tblQoAGcQhii58Hwe / D1 "friend_relations")
// Les fonctions consommatrices lisent les champs par ID Airtable -> on renvoie
// { id, fields } avec des clés = IDs de champs Airtable (pour ne rien casser).
// ========================================================================
const RELATIONS_TABLE = 'tblQoAGcQhii58Hwe';
const REL_COLS = {
  'fldv1Zlsgkl0YQDHR': 'relation_key',             // Clé relation
  'fldV969gNKryDledy': 'from_player_airtable_id',  // Joueur demandeur ID
  'fldZnm4SNGHBE04cz': 'from_name',                // Joueur demandeur pseudo
  'fldbn9UWoDNNZPpS6': 'to_player_airtable_id',    // Joueur destinataire ID
  'fldsPztDNdzkcBdh6': 'to_name',                  // Joueur destinataire pseudo
  'fldV1k5nClaf3CT9M': 'status',                   // Statut
  'fldXjv0WpwBUiBFW9': 'created_at',               // Créée le
  'fldh9cgvKYYYfHnGh': 'updated_at'                // Modifiée le
};
const REL_COL_TO_FIELD = invert(REL_COLS);
const REL_STATUS_FIELD = 'fldV1k5nClaf3CT9M';

async function atRelationsAll() {
  let records = [], offset;
  do {
    const q = new URLSearchParams({ pageSize: '100', returnFieldsByFieldId: 'true' });
    if (offset) q.set('offset', offset);
    const d = await airtable(RELATIONS_TABLE + '?' + q.toString());
    records.push(...(d.records || []));
    offset = d.offset;
  } while (offset);
  return records;
}

async function listRelations() {
  if (backend() === 'd1') {
    const { results } = await d1().prepare('SELECT * FROM friend_relations').all();
    return (results || []).map(r => rowToRecord(r, REL_COL_TO_FIELD));
  }
  return atRelationsAll();
}

async function listRelationsForPlayer(playerId) {
  const pid = String(playerId || '');
  if (backend() === 'd1') {
    const { results } = await d1().prepare('SELECT * FROM friend_relations WHERE from_player_airtable_id = ? OR to_player_airtable_id = ?').bind(pid, pid).all();
    return (results || []).map(r => rowToRecord(r, REL_COL_TO_FIELD));
  }
  let records = [], offset;
  const formula = 'OR({Joueur demandeur ID}="' + pid + '",{Joueur destinataire ID}="' + pid + '")';
  do {
    const q = new URLSearchParams({ pageSize: '100', returnFieldsByFieldId: 'true', filterByFormula: formula });
    if (offset) q.set('offset', offset);
    const d = await airtable(RELATIONS_TABLE + '?' + q.toString());
    records.push(...(d.records || []));
    offset = d.offset;
  } while (offset);
  return records;
}

async function findRelationByKey(key) {
  const k = String(key || '');
  if (backend() === 'd1') {
    const row = await d1().prepare('SELECT * FROM friend_relations WHERE relation_key = ? LIMIT 1').bind(k).first();
    return rowToRecord(row, REL_COL_TO_FIELD);
  }
  const q = new URLSearchParams({ maxRecords: '1', returnFieldsByFieldId: 'true', filterByFormula: '{Clé relation}="' + k + '"' });
  const d = await airtable(RELATIONS_TABLE + '?' + q.toString());
  const rec = d.records && d.records[0];
  return rec ? { id: rec.id, fields: rec.fields || {} } : null;
}

async function getRelationById(id) {
  if (backend() === 'd1') {
    const row = await d1().prepare('SELECT * FROM friend_relations WHERE airtable_id = ?').bind(String(id)).first();
    return rowToRecord(row, REL_COL_TO_FIELD);
  }
  return airtable(RELATIONS_TABLE + '/' + encodeURIComponent(id) + '?returnFieldsByFieldId=true');
}

async function areAccepted(a, b) {
  if (!a || !b || a === b) return false;
  const key = [a, b].sort().join('_');
  const rel = await findRelationByKey(key);
  return !!(rel && rel.fields && rel.fields[REL_STATUS_FIELD] === 'Acceptée');
}

async function createRelation(fields) {
  if (backend() === 'd1') {
    const id = newId();
    const row = fieldsToRow(fields, REL_COLS);
    row.airtable_id = id;
    const cols = Object.keys(row);
    const sql = 'INSERT INTO friend_relations (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')';
    await d1().prepare(sql).bind(...cols.map(c => row[c])).run();
    return { id, fields: { ...fields } };
  }
  const r = await airtable(RELATIONS_TABLE, { method: 'POST', body: JSON.stringify({ records: [{ fields }] }) });
  const rec = r.records && r.records[0];
  return { id: rec && rec.id, fields: (rec && rec.fields) || fields };
}

async function updateRelation(id, fields) {
  if (backend() === 'd1') {
    const row = fieldsToRow(fields, REL_COLS);
    const cols = Object.keys(row);
    if (cols.length) {
      const sql = 'UPDATE friend_relations SET ' + cols.map(c => c + ' = ?').join(', ') + ' WHERE airtable_id = ?';
      await d1().prepare(sql).bind(...cols.map(c => row[c]), String(id)).run();
    }
    return getRelationById(id);
  }
  const out = await airtable(RELATIONS_TABLE + '/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ fields }) });
  return { id: out.id, fields: out.fields || {} };
}

async function deleteRelation(id) {
  if (backend() === 'd1') {
    await d1().prepare('DELETE FROM friend_relations WHERE airtable_id = ?').bind(String(id)).run();
    return;
  }
  await airtable(RELATIONS_TABLE + '/' + encodeURIComponent(id), { method: 'DELETE' });
}

// ========================================================================
// LOT B "SOCIAL" — helpers génériques (Airtable + D1)
// Les consommateurs lisent par ID de champ (returnFieldsByFieldId) -> on
// renvoie { id, fields } avec des clés = IDs de champs Airtable.
// ========================================================================
async function atAllById(tableId) {
  let records = [], offset;
  do {
    const q = new URLSearchParams({ pageSize: '100', returnFieldsByFieldId: 'true' });
    if (offset) q.set('offset', offset);
    const d = await airtable(tableId + '?' + q.toString());
    records.push(...(d.records || []));
    offset = d.offset;
  } while (offset);
  return records;
}
async function d1SelectAll(table) { const r = await d1().prepare('SELECT * FROM ' + table).all(); return r.results || []; }
async function d1SelectWhere(table, where, binds) { const r = await d1().prepare('SELECT * FROM ' + table + ' WHERE ' + where).bind(...binds).all(); return r.results || []; }
async function d1SelectFirst(table, where, binds) { return (await d1().prepare('SELECT * FROM ' + table + ' WHERE ' + where + ' LIMIT 1').bind(...binds).first()) || null; }
async function d1Insert(table, row) { const cols = Object.keys(row); await d1().prepare('INSERT INTO ' + table + ' (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')').bind(...cols.map(c => row[c])).run(); }
async function d1UpdateById(table, row, idVal) { const cols = Object.keys(row); if (!cols.length) return; await d1().prepare('UPDATE ' + table + ' SET ' + cols.map(c => c + ' = ?').join(', ') + ' WHERE airtable_id = ?').bind(...cols.map(c => row[c]), String(idVal)).run(); }
async function d1DeleteById(table, idVal) { await d1().prepare('DELETE FROM ' + table + ' WHERE airtable_id = ?').bind(String(idVal)).run(); }

// Fabrique un jeu d'opérations CRUD "forme Airtable" pour une table (clés = IDs de champ).
function makeTable({ airtableId, d1Table, cols }) {
  const colToField = invert(cols);
  return {
    async list() {
      if (backend() === 'd1') return (await d1SelectAll(d1Table)).map(r => rowToRecord(r, colToField));
      return atAllById(airtableId);
    },
    async getById(id) {
      if (backend() === 'd1') return rowToRecord(await d1SelectFirst(d1Table, 'airtable_id = ?', [String(id)]), colToField);
      return airtable(airtableId + '/' + encodeURIComponent(id) + '?returnFieldsByFieldId=true');
    },
    async create(fields) {
      if (backend() === 'd1') { const id = newId(); const row = fieldsToRow(fields, cols); row.airtable_id = id; await d1Insert(d1Table, row); return { id, fields: { ...fields } }; }
      const r = await airtable(airtableId, { method: 'POST', body: JSON.stringify({ records: [{ fields }] }) });
      const rec = r.records && r.records[0]; return { id: rec && rec.id, fields: (rec && rec.fields) || fields };
    },
    async update(id, fields) {
      if (backend() === 'd1') { await d1UpdateById(d1Table, fieldsToRow(fields, cols), id); return rowToRecord(await d1SelectFirst(d1Table, 'airtable_id = ?', [String(id)]), colToField); }
      const out = await airtable(airtableId + '/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ fields }) });
      return { id: out.id, fields: out.fields || {} };
    },
    async remove(id) {
      if (backend() === 'd1') return d1DeleteById(d1Table, id);
      await airtable(airtableId + '/' + encodeURIComponent(id), { method: 'DELETE' });
    }
  };
}

// ---- Publications ----
const POSTS_T = makeTable({ airtableId: 'tbltBxmUUVIfPYLCs', d1Table: 'posts', cols: {
  'fldohdagvSTcjPbMD': 'title', 'flde1j39JdPXunYKk': 'author_airtable_id', 'fld7S8WadtrhtitNs': 'author_pseudo',
  'fld6DAinzN0BXHfxO': 'author_photo_url', 'fldfNdaDjLNPExWu4': 'content', 'fldGcsqV9Hgh6JMqA': 'image_urls',
  'fld66Uh2GK2kdZpOL': 'created_at', 'fldt5TLMRPoj9kox5': 'status', 'pinned_comment_id': 'pinned_comment_id' } });
const listPosts = () => POSTS_T.list();
const getPostById = id => POSTS_T.getById(id);
const createPost = f => POSTS_T.create(f);
const updatePost = (id, f) => POSTS_T.update(id, f);
const deletePost = id => POSTS_T.remove(id);

// ---- Réactions publications ----
const PREACT_T = makeTable({ airtableId: 'tblQ9pxLdxCtRikyR', d1Table: 'post_reactions', cols: {
  'fldOjwBK4D9VW2eVs': 'reaction_key', 'fldnD3s3S8yXDBwBO': 'post_airtable_id', 'fldlkKxt0144dAALY': 'author_airtable_id',
  'fldPmKe5VyFbTTKJp': 'type', 'flddbbu8Etwccrdfz': 'created_at' } });
const listReactions = () => PREACT_T.list();
const createReaction = f => PREACT_T.create(f);
const updateReaction = (id, f) => PREACT_T.update(id, f);

// ---- Commentaires ----
const COMMENTS_T = makeTable({ airtableId: 'tblMi1WWNVioVT2As', d1Table: 'comments', cols: {
  'fldDIQiZn8NBE1b8h': 'text', 'fldfe4dqKQTp2DIGl': 'post_airtable_id', 'fldlAGClV0n0Ut7GW': 'parent_comment_airtable_id',
  'fld13nH3PfYI4n5bF': 'author_airtable_id', 'fldC7kjuSfbQJId8P': 'author_pseudo', 'flddzRuP7lCM4g2fT': 'author_photo_url',
  'fldcm8YXYQXoP9tVO': 'created_at', 'edited_at': 'edited_at' } });
const listComments = () => COMMENTS_T.list();
const getCommentById = id => COMMENTS_T.getById(id);
const createComment = f => COMMENTS_T.create(f);
const updateComment = (id, f) => COMMENTS_T.update(id, f);
const deleteComment = id => COMMENTS_T.remove(id);

// ---- Stories ----
const STORIES_T = makeTable({ airtableId: 'tblxP7R5Pa9hbOJ1Z', d1Table: 'stories', cols: {
  'fldTXpmWUSxyw0ED6': 'author_airtable_id', 'fldgxaf9qpBZcEDLT': 'author_pseudo', 'fldaxw9mvGKh2U1yL': 'author_photo_url',
  'fldo3TPTUqnJ9AWno': 'media_url', 'fldkEy60HPPnCXxzA': 'caption', 'fldVZLJAKABNvO3l3': 'created_at',
  'fldi1GHX4OujTzEDc': 'expires_at', 'fld7RVLnuwGeDmiJZ': 'audience', 'fldET3vMcOO4SokUr': 'status' } });
const listStories = () => STORIES_T.list();
const getStoryById = id => STORIES_T.getById(id);
const createStory = f => STORIES_T.create(f);
const updateStory = (id, f) => STORIES_T.update(id, f);

// ---- Réactions stories ----
const STORYREACT_T = makeTable({ airtableId: 'tbll4617fx7IWwHIF', d1Table: 'story_reactions', cols: {
  'fldqXaCFYR72SubYI': 'reaction_key', 'fldkr9L5Ba2XOEl1J': 'story_airtable_id', 'fldoE2V95Bib1KJuv': 'player_airtable_id',
  'fldFh0WBIdJAY4GS9': 'player_pseudo', 'fldCZIIrH61GvxqIB': 'type', 'fldHPLMaG6xZskuIX': 'created_at' } });
const listStoryReactions = () => STORYREACT_T.list();
const createStoryReaction = f => STORYREACT_T.create(f);
const updateStoryReaction = (id, f) => STORYREACT_T.update(id, f);
const deleteStoryReaction = id => STORYREACT_T.remove(id);

// ---- Présence ----
const PRESENCE_T = makeTable({ airtableId: 'tblWeARZwdTBJrMiP', d1Table: 'presence', cols: {
  'fld12eZop0VEKP0mS': 'player_airtable_id', 'fldJBTox63f0A6x3n': 'pseudo', 'fldBCUhUOABDJxAZQ': 'last_seen',
  'fldGamWVmLHus6dY0': 'hidden' } });
const listPresence = () => PRESENCE_T.list();
const createPresence = f => PRESENCE_T.create(f);
const updatePresence = (id, f) => PRESENCE_T.update(id, f);

// ---- Visites profil (clés = NOMS de champs : Visiteur ID / Profil ID / Date) ----
const VISITS_TABLE = 'Visites profil';
const VISIT_COLS = { 'Visiteur ID': 'visitor_airtable_id', 'Profil ID': 'profile_airtable_id', 'Date': 'visited_at' };
const VISIT_COL_TO_FIELD = invert(VISIT_COLS);
async function atVisitsFind(formula) {
  const q = new URLSearchParams({ pageSize: '100', filterByFormula: formula });
  const d = await airtable(encodeURIComponent(VISITS_TABLE) + '?' + q.toString());
  return d.records || [];
}
async function listProfileVisitsForProfile(profileId) {
  if (backend() === 'd1') return (await d1SelectWhere('profile_visits', 'profile_airtable_id = ?', [String(profileId)])).map(r => rowToRecord(r, VISIT_COL_TO_FIELD));
  return atVisitsFind('{Profil ID}="' + String(profileId) + '"');
}
async function findProfileVisit(visitorId, profileId) {
  if (backend() === 'd1') return rowToRecord(await d1SelectFirst('profile_visits', 'visitor_airtable_id = ? AND profile_airtable_id = ?', [String(visitorId), String(profileId)]), VISIT_COL_TO_FIELD);
  const rows = await atVisitsFind('AND({Visiteur ID}="' + String(visitorId) + '",{Profil ID}="' + String(profileId) + '")');
  return rows[0] ? { id: rows[0].id, fields: rows[0].fields || {} } : null;
}
async function createProfileVisit(fields) {
  if (backend() === 'd1') { const id = newId(); const row = fieldsToRow(fields, VISIT_COLS); row.airtable_id = id; await d1Insert('profile_visits', row); return { id, fields: { ...fields } }; }
  const r = await airtable(encodeURIComponent(VISITS_TABLE), { method: 'POST', body: JSON.stringify({ records: [{ fields }] }) });
  const rec = r.records && r.records[0]; return { id: rec && rec.id, fields: (rec && rec.fields) || fields };
}
async function updateProfileVisit(id, fields) {
  if (backend() === 'd1') { await d1UpdateById('profile_visits', fieldsToRow(fields, VISIT_COLS), id); return; }
  await airtable(encodeURIComponent(VISITS_TABLE) + '/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ fields }) });
}

// ========================================================================
// LOT C — messagerie, appels, notifications, guildes
// Helpers Airtable complémentaires (recherche par formule, forme {id,fields}
// à clés = IDs de champ) + fabrique de tables à clés = NOMS de champ.
// ========================================================================
const fval = v => '"' + String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
async function atFindById(tableId, formula) {
  let rows = [], offset;
  do {
    const q = new URLSearchParams({ pageSize: '100', returnFieldsByFieldId: 'true', filterByFormula: formula });
    if (offset) q.set('offset', offset);
    const d = await airtable(tableId + '?' + q.toString());
    rows.push(...(d.records || []));
    offset = d.offset;
  } while (offset && rows.length < 2000);
  return rows;
}

// Fabrique CRUD "forme Airtable" pour une table dont on manipule les champs par
// NOM (pas par ID) : push, file et historique de notifications.
function makeNamedTable({ airtableName, d1Table, cols }) {
  const colToField = invert(cols);
  const enc = encodeURIComponent(airtableName);
  return {
    colToField,
    async list() {
      if (backend() === 'd1') return (await d1SelectAll(d1Table)).map(r => rowToRecord(r, colToField));
      return atAll(airtableName);
    },
    async getById(id) {
      if (backend() === 'd1') return rowToRecord(await d1SelectFirst(d1Table, 'airtable_id = ?', [String(id)]), colToField);
      const r = await airtable(enc + '/' + encodeURIComponent(id));
      return { id: r.id, fields: r.fields || {} };
    },
    async create(fields) {
      if (backend() === 'd1') { const id = newId(); const row = fieldsToRow(fields, cols); row.airtable_id = id; await d1Insert(d1Table, row); return { id, fields: { ...fields } }; }
      const r = await airtable(enc, { method: 'POST', body: JSON.stringify({ records: [{ fields }] }) });
      const rec = r.records && r.records[0]; return { id: rec && rec.id, fields: (rec && rec.fields) || fields };
    },
    async createBatch(rowsFields) {
      const rows = (rowsFields || []).filter(Boolean);
      if (!rows.length) return;
      if (backend() === 'd1') { for (const f of rows) { const id = newId(); const row = fieldsToRow(f, cols); row.airtable_id = id; await d1Insert(d1Table, row); } return; }
      for (let i = 0; i < rows.length; i += 10) await airtable(enc, { method: 'POST', body: JSON.stringify({ records: rows.slice(i, i + 10).map(fields => ({ fields })) }) });
    },
    async update(id, fields) {
      if (backend() === 'd1') { await d1UpdateById(d1Table, fieldsToRow(fields, cols), id); return rowToRecord(await d1SelectFirst(d1Table, 'airtable_id = ?', [String(id)]), colToField); }
      const out = await airtable(enc + '/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ fields }) });
      return { id: out.id, fields: out.fields || {} };
    },
    async updateBatch(records) {
      const list = (records || []).filter(r => r && r.id);
      if (!list.length) return;
      if (backend() === 'd1') { for (const r of list) await d1UpdateById(d1Table, fieldsToRow(r.fields || {}, cols), r.id); return; }
      for (let i = 0; i < list.length; i += 10) await airtable(enc, { method: 'PATCH', body: JSON.stringify({ records: list.slice(i, i + 10) }) });
    },
    async remove(id) {
      if (backend() === 'd1') return d1DeleteById(d1Table, id);
      await airtable(enc + '/' + encodeURIComponent(id), { method: 'DELETE' });
    },
    async removeMany(ids) {
      const list = [...new Set((ids || []).filter(Boolean).map(String))];
      if (!list.length) return;
      if (backend() === 'd1') { for (const id of list) await d1DeleteById(d1Table, id); return; }
      for (let i = 0; i < list.length; i += 10) {
        const q = new URLSearchParams();
        list.slice(i, i + 10).forEach(id => q.append('records[]', id));
        await airtable(enc + '?' + q.toString(), { method: 'DELETE' });
      }
    }
  };
}

// ---- Messages (clés = IDs de champ) ----
const MSG_AT = 'tblvtmlhTFkVdsX0C';
const MSG_COLS = {
  'fldBfRkQQLeYnV9ti': 'message_id', 'fldaRDVwnflWRAR0L': 'conversation_key', 'fldV3hCY47mznFBfu': 'from_player_airtable_id',
  'fldO6V4B8zA2QGNfW': 'from_name', 'fld1Kaj1hVyHDPeb0': 'to_target', 'fld6MjPNGRqATQDmD': 'to_name',
  'fldOMcUM8kSHFz3ML': 'content', 'fldbLOwXN5hSzieoD': 'created_at', 'fldtXgb1lWgzNBc0E': 'read_at', 'fldiPm5xI7CBgEq5q': 'status'
};
const MSG_COL_TO_FIELD = invert(MSG_COLS);
const MSG_T = makeTable({ airtableId: MSG_AT, d1Table: 'messages', cols: MSG_COLS });
const createMessage = f => MSG_T.create(f);
const updateMessage = (id, f) => MSG_T.update(id, f);
async function listMessagesByConversation(key) {
  if (backend() === 'd1') return (await d1SelectWhere('messages', 'conversation_key = ?', [String(key)])).map(r => rowToRecord(r, MSG_COL_TO_FIELD));
  return atFindById(MSG_AT, '{Conversation Key}=' + fval(key));
}
async function listInboxMessages(meId) {
  const id = String(meId);
  if (backend() === 'd1') return (await d1SelectWhere('messages', '(from_player_airtable_id = ? OR to_target = ?)', [id, id])).map(r => rowToRecord(r, MSG_COL_TO_FIELD));
  return atFindById(MSG_AT, 'OR({Expéditeur record ID}=' + fval(id) + ',{Destinataire record ID}=' + fval(id) + ')');
}
async function findMessageByMessageId(mid) {
  if (backend() === 'd1') return rowToRecord(await d1SelectFirst('messages', 'message_id = ?', [String(mid)]), MSG_COL_TO_FIELD);
  const rows = await atFindById(MSG_AT, '{Message ID}=' + fval(mid));
  return rows[0] ? { id: rows[0].id, fields: rows[0].fields || {} } : null;
}
async function markMessagesRead(recordIds, readAt) {
  const ids = [...new Set((recordIds || []).filter(Boolean).map(String))];
  if (!ids.length) return;
  if (backend() === 'd1') { for (const id of ids) await d1UpdateById('messages', { read_at: readAt }, id); return; }
  for (let i = 0; i < ids.length; i += 10) {
    const batch = ids.slice(i, i + 10);
    await airtable(encodeURIComponent(MSG_AT), { method: 'PATCH', body: JSON.stringify({ records: batch.map(id => ({ id, fields: { 'fldtXgb1lWgzNBc0E': readAt } })) }) });
  }
}

// ---- Réactions aux messages (clés = IDs de champ) ----
const MREACT_AT = 'tblIIl8Kj2yoXOljw';
const MREACT_COLS = {
  'fldhpIicgyhg5C3tY': 'reaction_key', 'fldGfsp1SMu06bScV': 'message_id', 'fld4GON2r9U35rOuE': 'player_airtable_id',
  'fldBNVtRerpvuTDKt': 'emoji', 'fldNoCSVxyGi4MyJH': 'created_at'
};
const MREACT_COL_TO_FIELD = invert(MREACT_COLS);
const MREACT_T = makeTable({ airtableId: MREACT_AT, d1Table: 'message_reactions', cols: MREACT_COLS });
const createMessageReaction = f => MREACT_T.create(f);
const updateMessageReaction = (id, f) => MREACT_T.update(id, f);
const deleteMessageReaction = id => MREACT_T.remove(id);
async function listReactionsForMessage(mid) {
  if (backend() === 'd1') return (await d1SelectWhere('message_reactions', 'message_id = ?', [String(mid)])).map(r => rowToRecord(r, MREACT_COL_TO_FIELD));
  return atFindById(MREACT_AT, '{Message ID}=' + fval(mid));
}
async function listReactionsForMessages(ids) {
  const list = [...new Set((ids || []).filter(Boolean).map(String))];
  if (!list.length) return [];
  if (backend() === 'd1') { const ph = list.map(() => '?').join(','); return (await d1SelectWhere('message_reactions', 'message_id IN (' + ph + ')', list)).map(r => rowToRecord(r, MREACT_COL_TO_FIELD)); }
  return atFindById(MREACT_AT, 'OR(' + list.map(id => '{Message ID}=' + fval(id)).join(',') + ')');
}
async function findReactionByKey(key) {
  if (backend() === 'd1') return rowToRecord(await d1SelectFirst('message_reactions', 'reaction_key = ?', [String(key)]), MREACT_COL_TO_FIELD);
  const rows = await atFindById(MREACT_AT, '{Clé réaction}=' + fval(key));
  return rows[0] ? { id: rows[0].id, fields: rows[0].fields || {} } : null;
}

// ---- Appels WebRTC (clés = IDs de champ) ----
const CALLS_AT = 'tblurcTUHZq4hgYVo';
const CALL_COLS = {
  'flddFspJ786tqtN5z': 'call_id', 'fldnHZSKMrIxwsqFT': 'from_player_airtable_id', 'fldACeLLXwsW4cTRo': 'to_player_airtable_id',
  'fldjGQz0LpHUWZ6Ed': 'type', 'fldNhIfDytJpn2cbx': 'status', 'fld247bpN6s92tPv0': 'offer', 'fldcsD34bwK3PQPH2': 'answer',
  'fldpzLBigCtIu4WuD': 'ice', 'fldcssy4XAJuiwGIj': 'created_at', 'fld1iyMQtX6iCbDrW': 'expires_at', 'fldBDlaQ7KO38XHFu': 'updated_at'
};
const CALL_COL_TO_FIELD = invert(CALL_COLS);
const CALLS_T = makeTable({ airtableId: CALLS_AT, d1Table: 'calls', cols: CALL_COLS });
const createCall = f => CALLS_T.create(f);
const updateCall = (id, f) => CALLS_T.update(id, f);
async function findCallByCallId(cid) {
  if (backend() === 'd1') return rowToRecord(await d1SelectFirst('calls', 'call_id = ?', [String(cid)]), CALL_COL_TO_FIELD);
  const rows = await atFindById(CALLS_AT, '{Call ID}=' + fval(cid));
  return rows[0] ? { id: rows[0].id, fields: rows[0].fields || {} } : null;
}
async function listRingingCallsBetween(from, to) {
  if (backend() === 'd1') return (await d1SelectWhere('calls', 'from_player_airtable_id = ? AND to_player_airtable_id = ? AND status = ?', [String(from), String(to), 'ringing'])).map(r => rowToRecord(r, CALL_COL_TO_FIELD));
  return atFindById(CALLS_AT, 'AND({Appelant record ID}=' + fval(from) + ',{Destinataire record ID}=' + fval(to) + ',{Statut}="ringing")');
}
async function listIncomingRingingCalls(to) {
  if (backend() === 'd1') return (await d1SelectWhere('calls', 'to_player_airtable_id = ? AND status = ?', [String(to), 'ringing'])).map(r => rowToRecord(r, CALL_COL_TO_FIELD));
  return atFindById(CALLS_AT, 'AND({Destinataire record ID}=' + fval(to) + ',{Statut}="ringing")');
}
// Nettoyage optionnel des appels expirés (le worker peut l'appeler). L'expiration
// reste de toute façon logique (comparaison du timestamp à la lecture).
async function deleteExpiredCalls(nowIso) {
  const now = nowIso || new Date().toISOString();
  const nowMs = Date.parse(now) || Date.now();
  if (backend() === 'd1') { await d1().prepare('DELETE FROM calls WHERE expires_at IS NOT NULL AND expires_at <> \'\' AND expires_at < ?').bind(now).run(); return; }
  // Airtable : on liste et on filtre en JS (pas de dépendance à un nom de champ).
  const rows = await CALLS_T.list();
  for (const r of rows) {
    const exp = r.fields && r.fields['fld1iyMQtX6iCbDrW'];
    if (exp && Date.parse(exp) < nowMs) await airtable(CALLS_AT + '/' + encodeURIComponent(r.id), { method: 'DELETE' });
  }
}

// ---- Groupes de guilde (clés = IDs de champ) ----
const GROUPS_AT = 'tblOf7CoOFBKpIueo';
const GROUP_COLS = {
  'fldR1XeGsryaDzlAa': 'group_id', 'fldfLYjJEme1kBMx0': 'guild_id', 'fldr1iPGh1XKgvqMU': 'name', 'fldClrRG6DV8rrGsg': 'level',
  'fldOI53lZNVaqEyT3': 'region', 'fldKcXZ2Miz5CmKm1': 'leader_record_airtable_id', 'fldK0983lKd0dFqfH': 'leader_uid',
  'flddhMQ8z9yVtfzU2': 'leader_name', 'fld7ca2t1SdIwGo3c': 'officers', 'fldBZBT3Vm1aexeXD': 'status',
  'fldtKzjWbRofTULEA': 'created_at', 'fldafzcYOPNNq5xGc': 'updated_at', 'fldjoJiutMFR6TNQ7': 'photo_url'
};
const GROUPS_T = makeTable({ airtableId: GROUPS_AT, d1Table: 'guild_groups', cols: GROUP_COLS });
const listGuildGroups = () => GROUPS_T.list();
const getGuildGroupById = id => GROUPS_T.getById(id);
const createGuildGroup = f => GROUPS_T.create(f);
const updateGuildGroup = (id, f) => GROUPS_T.update(id, f);

// ---- Cache guilde Free Fire (clés = IDs de champ) ----
const GUILDS_AT = 'tblHgA9YIuR9Oqwe5';
const GUILD_COLS = {
  'flde1aEl0Rfmt8oEb': 'guild_id', 'fldqXbfYepLyAxtrD': 'name', 'fld0uMiE1PHh3GoAg': 'level', 'fldNGVDjZxHMbaFKM': 'region',
  'fldudC5wdD6EZsQnB': 'members', 'fldEVWY1R0aInz996': 'capacity', 'flde3AkNObHR0BusJ': 'online', 'fld4Um2XwpcgXoySZ': 'leader',
  'fldh2AcVScdk5TQEh': 'leader_uid', 'fldXAWYVwscWFxbo4': 'leader_json', 'fldhImFvhTHv55oPh': 'raw', 'fldcgxLer6bnBKmkL': 'synced_at'
};
const GUILD_COL_TO_FIELD = invert(GUILD_COLS);
const GUILDS_T = makeTable({ airtableId: GUILDS_AT, d1Table: 'guilds', cols: GUILD_COLS });
const createGuildCache = f => GUILDS_T.create(f);
const updateGuildCache = (id, f) => GUILDS_T.update(id, f);
async function findGuildCacheByGuildId(gid) {
  if (backend() === 'd1') return rowToRecord(await d1SelectFirst('guilds', 'guild_id = ?', [String(gid)]), GUILD_COL_TO_FIELD);
  const rows = await atFindById(GUILDS_AT, '{ID guilde}=' + fval(gid));
  return rows[0] ? { id: rows[0].id, fields: rows[0].fields || {} } : null;
}
async function listGuildCache() {
  if (backend() === 'd1') {
    const r = await d1().prepare('SELECT * FROM guilds ORDER BY synced_at DESC').all();
    return (r.results || []).map(x => rowToRecord(x, GUILD_COL_TO_FIELD));
  }
  let rows = [], offset;
  do {
    const q = new URLSearchParams({ pageSize: '100', returnFieldsByFieldId: 'true', 'sort[0][field]': 'Synchronisé le', 'sort[0][direction]': 'desc' });
    if (offset) q.set('offset', offset);
    const d = await airtable(GUILDS_AT + '?' + q.toString());
    rows.push(...(d.records || []));
    offset = d.offset;
  } while (offset && rows.length < 500);
  return rows;
}

// ---- Abonnements push (clés = NOMS de champ) — réutilise PUSH_COLS ----
const PUSH_T = makeNamedTable({ airtableName: PUSH_TABLE, d1Table: 'push_subscriptions', cols: PUSH_COLS });
const listPushSubscriptions = () => PUSH_T.list();
const createPushSubscription = f => PUSH_T.create(f);
const updatePushSubscription = (id, f) => PUSH_T.update(id, f);
const deletePushSubscription = id => PUSH_T.remove(id);

// ---- File d'attente des notifications (clés = NOMS de champ) ----
const QUEUE_COLS = {
  'Title': 'title', 'Message': 'message', 'URL': 'url', 'Target type': 'target_type', 'Target ID': 'target_id',
  'Scheduled At': 'scheduled_at', 'Sent At': 'sent_at', 'Status': 'status', 'Notification Key': 'notification_key',
  'Recipient Count': 'recipient_count', 'Error': 'error'
};
const QUEUE_T = makeNamedTable({ airtableName: 'Notification queue', d1Table: 'notification_queue', cols: QUEUE_COLS });
const listNotificationQueue = () => QUEUE_T.list();
const createNotificationQueue = f => QUEUE_T.create(f);
const createNotificationQueueBatch = rows => QUEUE_T.createBatch(rows);
const updateNotificationQueue = (id, f) => QUEUE_T.update(id, f);

// ---- Historique des notifications (clés = NOMS de champ) ----
const HISTORY_COLS = {
  'Player record ID': 'player_airtable_id', 'Title': 'title', 'Message': 'message', 'URL': 'url',
  'Created At': 'created_at', 'Read At': 'read_at', 'Notification Key': 'notification_key'
};
const HISTORY_T = makeNamedTable({ airtableName: 'Notifications', d1Table: 'notifications_history', cols: HISTORY_COLS });
const listNotificationsHistory = () => HISTORY_T.list();
const getNotificationHistoryById = id => HISTORY_T.getById(id);
const createNotificationsHistoryBatch = rows => HISTORY_T.createBatch(rows);
const updateNotificationHistory = (id, f) => HISTORY_T.update(id, f);
const updateNotificationsHistoryBatch = records => HISTORY_T.updateBatch(records);
async function findNotificationHistoryByKey(key) {
  if (backend() === 'd1') return rowToRecord(await d1SelectFirst('notifications_history', 'notification_key = ?', [String(key)]), HISTORY_T.colToField);
  const q = new URLSearchParams({ pageSize: '1', filterByFormula: '{Notification Key}=' + fval(key) });
  const d = await airtable(encodeURIComponent('Notifications') + '?' + q.toString());
  const rec = (d.records || [])[0];
  return rec ? { id: rec.id, fields: rec.fields || {} } : null;
}

// ========================================================================
// LOT D — tournois / équipes / matchs / inscriptions / résultats BR
// Tables compétition : manipulées par NOM de champ (pas d'ID de champ ni de FK).
// ========================================================================

// ---- Tournois ----
const TOURNAMENTS_COLS = {
  'Nom du tournoi': 'name', 'Jeu': 'game', 'Format': 'format', 'Statut': 'status',
  'Description et règles': 'rules', 'Date du tournoi': 'tournament_date',
  'Date limite inscription': 'registration_deadline', 'Affiche du tournoi': 'poster_url',
  "Nombre maximum d'équipes": 'max_teams'
};
const TOURNAMENTS_T = makeNamedTable({ airtableName: 'Tournois', d1Table: 'tournaments', cols: TOURNAMENTS_COLS });
const listTournaments = () => TOURNAMENTS_T.list();
const getTournamentById = id => TOURNAMENTS_T.getById(id);
const createTournament = f => TOURNAMENTS_T.create(f);
const updateTournament = (id, f) => TOURNAMENTS_T.update(id, f);
const deleteTournament = id => TOURNAMENTS_T.remove(id);

// ---- Équipes ----
const TEAMS_COLS = {
  'Nom équipe': 'team_name', 'Statut': 'status', 'Points': 'points', 'Victoires': 'wins', 'Défaites': 'losses',
  'Nom tournoi': 'tournament_name', 'Format': 'format', 'Joueurs': 'players_list', 'ID inscription tournoi': 'signup_id'
};
const TEAMS_T = makeNamedTable({ airtableName: 'Equipes', d1Table: 'teams', cols: TEAMS_COLS });
const listTeams = () => TEAMS_T.list();
const getTeamById = id => TEAMS_T.getById(id);
const createTeam = f => TEAMS_T.create(f);
const updateTeam = (id, f) => TEAMS_T.update(id, f);
const deleteTeam = id => TEAMS_T.remove(id);
const deleteTeams = ids => TEAMS_T.removeMany(ids);

// ---- Matchs ----
const MATCHES_COLS = {
  'Équipe A': 'team_a', 'Équipe B': 'team_b', 'Score A': 'score_a', 'Score B': 'score_b',
  'Mode': 'mode', 'Statut': 'status', 'Date du match': 'match_date'
};
const MATCHES_T = makeNamedTable({ airtableName: 'Matchs', d1Table: 'matches', cols: MATCHES_COLS });
const listMatches = () => MATCHES_T.list();
const createMatch = f => MATCHES_T.create(f);
const updateMatch = (id, f) => MATCHES_T.update(id, f);
const deleteMatch = id => MATCHES_T.remove(id);

// ---- Inscriptions tournois ----
const SIGNUPS_COLS = {
  'Nom équipe': 'team_name', 'Chef équipe': 'captain', 'ID Free Fire chef': 'captain_uid', 'Logo équipe': 'logo_url',
  'Joueur 1': 'player_1', 'ID joueur 1': 'player_1_uid', 'Joueur 2': 'player_2', 'ID joueur 2': 'player_2_uid',
  'Joueur 3': 'player_3', 'ID joueur 3': 'player_3_uid', 'Joueur 4': 'player_4', 'ID joueur 4': 'player_4_uid',
  'Remplaçant 1': 'substitute_1', 'ID remplaçant 1': 'substitute_1_uid', 'Remplaçant 2': 'substitute_2', 'ID remplaçant 2': 'substitute_2_uid',
  'Nom tournoi': 'tournament_name', 'Jeu': 'game', 'Format': 'format', 'Statut': 'status', 'Date inscription': 'registered_at',
  'Points': 'points', 'Victoires': 'wins', 'Défaites': 'losses', 'Joueurs': 'players_list', 'ID tournoi': 'tournament_id'
};
const SIGNUPS_T = makeNamedTable({ airtableName: 'Inscriptions tournois', d1Table: 'tournament_signups', cols: SIGNUPS_COLS });
const listTournamentSignups = () => SIGNUPS_T.list();
const getTournamentSignupById = id => SIGNUPS_T.getById(id);
const createTournamentSignup = f => SIGNUPS_T.create(f);
const updateTournamentSignup = (id, f) => SIGNUPS_T.update(id, f);
const deleteTournamentSignup = id => SIGNUPS_T.remove(id);

// ---- Résultats Battle Royale ----
const BR_COLS = {
  'ID tournoi': 'tournament_id', 'ID inscription tournoi': 'signup_id', 'Nom tournoi': 'tournament_name', 'Pseudo': 'pseudo',
  'Map': 'map_number', 'Classement': 'ranking', 'Kills': 'kills', 'Points classement': 'placement_points',
  'Points kills': 'kill_points', 'Total points': 'total_points', 'Capture résultat': 'screenshot_url'
};
const BR_T = makeNamedTable({ airtableName: 'Résultats Battle Royale', d1Table: 'battle_royale_results', cols: BR_COLS });
const listBattleRoyaleResults = () => BR_T.list();
const createBattleRoyaleResultsBatch = rows => BR_T.createBatch(rows);
const deleteBattleRoyaleResults = ids => BR_T.removeMany(ids);

// ========================================================================
// COMMIT B — sourdine de conversations + succès (D1 uniquement)
// ========================================================================
async function listMutesForPlayer(playerId) {
  if (backend() !== 'd1') return [];
  const { results } = await d1().prepare('SELECT * FROM conversation_mutes WHERE player_airtable_id = ?').bind(String(playerId)).all();
  return results || [];
}
async function listAllMutes() {
  if (backend() !== 'd1') return [];
  const { results } = await d1().prepare('SELECT * FROM conversation_mutes').all();
  return results || [];
}
async function setMute(playerId, conversationKey, mutedUntil) {
  if (backend() !== 'd1') return;
  const existing = await d1().prepare('SELECT airtable_id FROM conversation_mutes WHERE player_airtable_id = ? AND conversation_key = ?').bind(String(playerId), String(conversationKey)).first();
  const now = new Date().toISOString();
  if (existing) await d1().prepare('UPDATE conversation_mutes SET muted_until = ?, created_at = ? WHERE airtable_id = ?').bind(String(mutedUntil), now, existing.airtable_id).run();
  else await d1().prepare('INSERT INTO conversation_mutes (airtable_id, player_airtable_id, conversation_key, muted_until, created_at) VALUES (?,?,?,?,?)').bind(newId(), String(playerId), String(conversationKey), String(mutedUntil), now).run();
}
async function deleteMute(playerId, conversationKey) {
  if (backend() !== 'd1') return;
  await d1().prepare('DELETE FROM conversation_mutes WHERE player_airtable_id = ? AND conversation_key = ?').bind(String(playerId), String(conversationKey)).run();
}
async function listAchievements(playerId) {
  if (backend() !== 'd1') return [];
  const { results } = await d1().prepare('SELECT * FROM achievements_unlocked WHERE player_airtable_id = ?').bind(String(playerId)).all();
  return results || [];
}
// Renvoie true si le succès vient d'être débloqué (false s'il existait déjà).
async function addAchievement(playerId, key) {
  if (backend() !== 'd1') return false;
  const existing = await d1().prepare('SELECT airtable_id FROM achievements_unlocked WHERE player_airtable_id = ? AND achievement_key = ?').bind(String(playerId), String(key)).first();
  if (existing) return false;
  try {
    await d1().prepare('INSERT INTO achievements_unlocked (airtable_id, player_airtable_id, achievement_key, unlocked_at) VALUES (?,?,?,?)').bind(newId(), String(playerId), String(key), new Date().toISOString()).run();
    return true;
  } catch (e) { return false; }
}

// ========================================================================
// COMPAGNON étape 2 — compteurs d'usage IA (par joueur/jour + total global/jour)
// ========================================================================
async function getCompanionUsage(playerId, day) {
  if (backend() !== 'd1') return { text_count: 0, voice_count: 0, neurons: 0 };
  const row = await d1().prepare('SELECT text_count, voice_count, neurons FROM companion_usage WHERE player_airtable_id=? AND day=?').bind(String(playerId), String(day)).first();
  return row || { text_count: 0, voice_count: 0, neurons: 0 };
}
async function getGlobalNeurons(day) {
  if (backend() !== 'd1') return 0;
  const row = await d1().prepare('SELECT COALESCE(SUM(neurons),0) AS total FROM companion_usage WHERE day=?').bind(String(day)).first();
  return (row && Number(row.total)) || 0;
}
async function bumpCompanionUsage(playerId, day, delta) {
  if (backend() !== 'd1') return;
  const t = Number((delta && delta.text) || 0), v = Number((delta && delta.voice) || 0), n = Number((delta && delta.neurons) || 0);
  const existing = await d1().prepare('SELECT airtable_id FROM companion_usage WHERE player_airtable_id=? AND day=?').bind(String(playerId), String(day)).first();
  if (existing) {
    await d1().prepare('UPDATE companion_usage SET text_count=text_count+?, voice_count=voice_count+?, neurons=neurons+? WHERE airtable_id=?').bind(t, v, n, existing.airtable_id).run();
  } else {
    await d1().prepare('INSERT INTO companion_usage (airtable_id, player_airtable_id, day, text_count, voice_count, neurons) VALUES (?,?,?,?,?,?)').bind(newId(), String(playerId), String(day), t, v, n).run();
  }
}

// ========================================================================
// COMPAGNON — chat (historique) : garde 200 derniers msgs & < 30 jours par joueur
// ========================================================================
async function listCompanionMessages(playerId, limit) {
  if (backend() !== 'd1') return [];
  const n = Math.max(1, Math.min(200, Number(limit) || 50));
  const { results } = await d1().prepare('SELECT role, text, guide_id, created_at FROM companion_messages WHERE player_airtable_id=? ORDER BY created_at DESC LIMIT ?').bind(String(playerId), n).all();
  return (results || []).reverse();
}
async function addCompanionMessage(playerId, role, text, guideId) {
  if (backend() !== 'd1') return;
  await d1().prepare('INSERT INTO companion_messages (airtable_id,player_airtable_id,role,text,guide_id,created_at) VALUES (?,?,?,?,?,?)').bind(newId(), String(playerId), String(role), String(text || ''), guideId ? String(guideId) : null, new Date().toISOString()).run();
  // Purge : > 30 jours, puis au-delà de 200 messages (on garde les plus récents).
  const cutoff = new Date(Date.now() - 30 * 86400000).toISOString();
  try { await d1().prepare('DELETE FROM companion_messages WHERE player_airtable_id=? AND created_at < ?').bind(String(playerId), cutoff).run(); } catch (e) {}
  try { await d1().prepare('DELETE FROM companion_messages WHERE player_airtable_id=? AND airtable_id NOT IN (SELECT airtable_id FROM companion_messages WHERE player_airtable_id=? ORDER BY created_at DESC LIMIT 200)').bind(String(playerId), String(playerId)).run(); } catch (e) {}
}
async function clearCompanionMessages(playerId) {
  if (backend() !== 'd1') return;
  await d1().prepare('DELETE FROM companion_messages WHERE player_airtable_id=?').bind(String(playerId)).run();
}

// ========================================================================
// PREMIUM — paiements (soumission joueur + validation admin)
// ========================================================================
async function createPremiumPayment(row) {
  if (backend() !== 'd1') return null;
  const id = newId();
  await d1().prepare('INSERT INTO premium_payments (airtable_id,player_airtable_id,plan,method,payer_number,reference,amount,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(id, String(row.playerId || ''), String(row.plan || ''), String(row.method || ''), String(row.payerNumber || ''), String(row.reference || ''), Number(row.amount) || 0, 'En attente', new Date().toISOString()).run();
  return id;
}
async function getPremiumPaymentByReference(ref) {
  if (backend() !== 'd1') return null;
  return (await d1().prepare('SELECT * FROM premium_payments WHERE reference=?').bind(String(ref)).first()) || null;
}
async function getPremiumPaymentById(id) {
  if (backend() !== 'd1') return null;
  return (await d1().prepare('SELECT * FROM premium_payments WHERE airtable_id=?').bind(String(id)).first()) || null;
}
async function listPremiumPayments(status) {
  if (backend() !== 'd1') return [];
  const { results } = status
    ? await d1().prepare('SELECT * FROM premium_payments WHERE status=? ORDER BY created_at DESC').bind(String(status)).all()
    : await d1().prepare('SELECT * FROM premium_payments ORDER BY created_at DESC LIMIT 200').all();
  return results || [];
}
async function updatePremiumPayment(id, fields) {
  if (backend() !== 'd1') return;
  const cols = Object.keys(fields); if (!cols.length) return;
  await d1().prepare('UPDATE premium_payments SET ' + cols.map(c => c + '=?').join(', ') + ' WHERE airtable_id=?').bind(...cols.map(c => fields[c]), String(id)).run();
}

// ========================================================================
// COMPTES — e-mail, pseudo unique, codes de vérification, limites d'essais
// ========================================================================
async function findPlayerByEmail(email) {
  if (backend() !== 'd1' || !email) return null;
  const row = await d1().prepare('SELECT * FROM players WHERE lower(email) = lower(?)').bind(String(email)).first();
  return rowToRecord(row, PLAYER_COL_TO_FIELD);
}
async function findPlayerByFirebaseUid(uid) {
  if (backend() !== 'd1' || !uid) return null;
  const row = await d1().prepare('SELECT * FROM players WHERE firebase_uid = ?').bind(String(uid)).first();
  return rowToRecord(row, PLAYER_COL_TO_FIELD);
}
async function isPseudoTaken(pseudo, exceptId) {
  if (backend() !== 'd1' || !pseudo) return false;
  const row = await d1().prepare('SELECT airtable_id FROM players WHERE (lower(display_pseudo) = lower(?) OR lower(pseudo_free_fire) = lower(?)) AND airtable_id != ? LIMIT 1')
    .bind(String(pseudo), String(pseudo), String(exceptId || '')).first();
  return !!row;
}
async function createEmailCode(row) {
  if (backend() !== 'd1') return;
  await d1().prepare('INSERT INTO email_codes (airtable_id,email,code_hash,purpose,attempts,expires_at,created_at,ip) VALUES (?,?,?,?,0,?,?,?)')
    .bind(newId(), String(row.email || '').toLowerCase(), String(row.codeHash || ''), String(row.purpose || ''), String(row.expiresAt || ''), new Date().toISOString(), String(row.ip || '')).run();
}
async function getLatestEmailCode(email, purpose) {
  if (backend() !== 'd1') return null;
  return (await d1().prepare('SELECT * FROM email_codes WHERE lower(email)=lower(?) AND purpose=? ORDER BY created_at DESC LIMIT 1').bind(String(email), String(purpose)).first()) || null;
}
async function bumpEmailCodeAttempt(id) {
  if (backend() !== 'd1') return;
  await d1().prepare('UPDATE email_codes SET attempts = attempts + 1 WHERE airtable_id = ?').bind(String(id)).run();
}
async function deleteEmailCodes(email, purpose) {
  if (backend() !== 'd1') return;
  await d1().prepare('DELETE FROM email_codes WHERE lower(email)=lower(?) AND purpose=?').bind(String(email), String(purpose)).run();
}
// Compteur fenêtré (limites d'essais). Renvoie le count dans la fenêtre après incrément.
async function incrAuthAttempt(scope, windowMs) {
  if (backend() !== 'd1') return 0;
  const now = Date.now(), row = await d1().prepare('SELECT * FROM auth_attempts WHERE scope=?').bind(String(scope)).first();
  if (!row) { await d1().prepare('INSERT INTO auth_attempts (airtable_id,scope,count,window_start) VALUES (?,?,1,?)').bind(newId(), String(scope), new Date(now).toISOString()).run(); return 1; }
  const started = Date.parse(row.window_start || '') || 0;
  if (now - started > (windowMs || 3600000)) { await d1().prepare('UPDATE auth_attempts SET count=1, window_start=? WHERE airtable_id=?').bind(new Date(now).toISOString(), row.airtable_id).run(); return 1; }
  const c = Number(row.count || 0) + 1;
  await d1().prepare('UPDATE auth_attempts SET count=? WHERE airtable_id=?').bind(c, row.airtable_id).run();
  return c;
}

// Compteurs du profil Membre : vues, amis acceptés, J'aime reçus, Étoiles reçues.
async function memberCounters(playerId) {
  const pid = String(playerId || '');
  if (backend() !== 'd1' || !pid) return { views: 0, friends: 0, likes: 0, stars: 0 };
  const num = r => (r && Number(r.c)) || 0;
  const views = num(await d1().prepare('SELECT COUNT(*) c FROM profile_visits WHERE profile_airtable_id=?').bind(pid).first());
  const friends = num(await d1().prepare('SELECT COUNT(*) c FROM friend_relations WHERE (from_player_airtable_id=? OR to_player_airtable_id=?) AND status=?').bind(pid, pid, 'Acceptée').first());
  const likes = num(await d1().prepare('SELECT COUNT(*) c FROM post_reactions r JOIN posts p ON r.post_airtable_id=p.airtable_id WHERE p.author_airtable_id=? AND r.type=?').bind(pid, "J'aime").first());
  const stars = num(await d1().prepare('SELECT COUNT(*) c FROM post_reactions r JOIN posts p ON r.post_airtable_id=p.airtable_id WHERE p.author_airtable_id=? AND r.type=?').bind(pid, "J'adore").first());
  return { views, friends, likes, stars };
}

// ========================================================================
// 5ter — réactions + signalements de commentaires (D1)
// ========================================================================
async function listAllCommentReactions() { if (backend() !== 'd1') return []; const { results } = await d1().prepare('SELECT * FROM comment_reactions').all(); return results || []; }
async function listCommentReactionsForComments(ids) { if (backend() !== 'd1' || !ids || !ids.length) return []; const ph = ids.map(() => '?').join(','); const { results } = await d1().prepare('SELECT * FROM comment_reactions WHERE comment_airtable_id IN (' + ph + ')').bind(...ids.map(String)).all(); return results || []; }
async function findCommentReaction(commentId, playerId, type) { if (backend() !== 'd1') return null; return (await d1().prepare('SELECT * FROM comment_reactions WHERE comment_airtable_id=? AND player_airtable_id=? AND type=?').bind(String(commentId), String(playerId), String(type)).first()) || null; }
async function createCommentReaction(commentId, playerId, type) { if (backend() !== 'd1') return; await d1().prepare('INSERT OR IGNORE INTO comment_reactions (airtable_id,comment_airtable_id,player_airtable_id,type,created_at) VALUES (?,?,?,?,?)').bind(newId(), String(commentId), String(playerId), String(type), new Date().toISOString()).run(); }
async function deleteCommentReaction(commentId, playerId, type) { if (backend() !== 'd1') return; await d1().prepare('DELETE FROM comment_reactions WHERE comment_airtable_id=? AND player_airtable_id=? AND type=?').bind(String(commentId), String(playerId), String(type)).run(); }
async function createCommentReport(row) { if (backend() !== 'd1') return; await d1().prepare('INSERT INTO comment_reports (airtable_id,comment_airtable_id,post_airtable_id,reporter_airtable_id,reporter_pseudo,comment_text,comment_author,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)').bind(newId(), String(row.commentId || ''), String(row.postId || ''), String(row.reporterId || ''), String(row.reporterPseudo || ''), String(row.commentText || ''), String(row.commentAuthor || ''), 'Nouveau', new Date().toISOString()).run(); }
async function listCommentReports() { if (backend() !== 'd1') return []; const { results } = await d1().prepare('SELECT * FROM comment_reports ORDER BY created_at DESC').all(); return results || []; }
async function deleteCommentReport(id) { if (backend() !== 'd1') return; await d1().prepare('DELETE FROM comment_reports WHERE airtable_id=?').bind(String(id)).run(); }

module.exports = {
  backend,
  // 5ter — commentaires
  updateComment, listAllCommentReactions, listCommentReactionsForComments, findCommentReaction, createCommentReaction, deleteCommentReaction, createCommentReport, listCommentReports, deleteCommentReport,
  // commit B — sourdine + succès
  listMutesForPlayer, listAllMutes, setMute, deleteMute, listAchievements, addAchievement,
  // compagnon étape 2 — usage IA
  getCompanionUsage, getGlobalNeurons, bumpCompanionUsage,
  // compagnon — chat (historique)
  listCompanionMessages, addCompanionMessage, clearCompanionMessages,
  // premium — paiements
  createPremiumPayment, getPremiumPaymentByReference, getPremiumPaymentById, listPremiumPayments, updatePremiumPayment,
  // comptes — e-mail / pseudo / codes / limites
  findPlayerByEmail, findPlayerByFirebaseUid, isPseudoTaken, createEmailCode, getLatestEmailCode, bumpEmailCodeAttempt, deleteEmailCodes, incrAuthAttempt,
  // profil Membre — compteurs
  memberCounters,
  // joueurs
  listPlayers,
  getPlayerById,
  findPlayersByUid,
  createPlayer,
  updatePlayer,
  deletePlayer,
  // push
  upsertPushSubscription,
  // relations
  listRelations,
  listRelationsForPlayer,
  findRelationByKey,
  getRelationById,
  areAccepted,
  createRelation,
  updateRelation,
  deleteRelation,
  // publications
  listPosts, getPostById, createPost, updatePost, deletePost,
  // réactions publications
  listReactions, createReaction, updateReaction,
  // commentaires
  listComments, getCommentById, createComment, deleteComment,
  // stories
  listStories, getStoryById, createStory, updateStory,
  // réactions stories
  listStoryReactions, createStoryReaction, updateStoryReaction, deleteStoryReaction,
  // présence
  listPresence, createPresence, updatePresence,
  // visites profil
  listProfileVisitsForProfile, findProfileVisit, createProfileVisit, updateProfileVisit,
  // LOT C — messages
  createMessage, updateMessage, listMessagesByConversation, listInboxMessages, findMessageByMessageId, markMessagesRead,
  // LOT C — réactions messages
  createMessageReaction, updateMessageReaction, deleteMessageReaction, listReactionsForMessage, listReactionsForMessages, findReactionByKey,
  // LOT C — appels
  createCall, updateCall, findCallByCallId, listRingingCallsBetween, listIncomingRingingCalls, deleteExpiredCalls,
  // LOT C — groupes de guilde
  listGuildGroups, getGuildGroupById, createGuildGroup, updateGuildGroup,
  // LOT C — cache guilde
  listGuildCache, findGuildCacheByGuildId, createGuildCache, updateGuildCache,
  // LOT C — push
  listPushSubscriptions, createPushSubscription, updatePushSubscription, deletePushSubscription,
  // LOT C — file de notifications
  listNotificationQueue, createNotificationQueue, createNotificationQueueBatch, updateNotificationQueue,
  // LOT C — historique de notifications
  listNotificationsHistory, getNotificationHistoryById, createNotificationsHistoryBatch, updateNotificationHistory, updateNotificationsHistoryBatch, findNotificationHistoryByKey,
  // LOT D — tournois
  listTournaments, getTournamentById, createTournament, updateTournament, deleteTournament,
  // LOT D — équipes
  listTeams, getTeamById, createTeam, updateTeam, deleteTeam, deleteTeams,
  // LOT D — matchs
  listMatches, createMatch, updateMatch, deleteMatch,
  // LOT D — inscriptions tournois
  listTournamentSignups, getTournamentSignupById, createTournamentSignup, updateTournamentSignup, deleteTournamentSignup,
  // LOT D — résultats Battle Royale
  listBattleRoyaleResults, createBattleRoyaleResultsBatch, deleteBattleRoyaleResults
};
