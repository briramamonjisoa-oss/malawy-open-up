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
  'Dernière activité Cercle': 'circle_seen'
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

module.exports = {
  backend,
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
  deleteRelation
};
