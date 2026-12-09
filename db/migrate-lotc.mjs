// ============================================================================
// MALAWY OPEN UP — Copie du LOT C : Airtable -> D1 (8 tables)
//   Messages privés            -> messages
//   Réactions messages privés  -> message_reactions
//   Signalisation appels       -> calls
//   Cache guilde Free Fire      -> guilds
//   Groupes de guilde          -> guild_groups
//   Abonnements push           -> push_subscriptions
//   File d'attente notifications-> notification_queue
//   Historique notifications    -> notifications_history
//
// - Copie TOUTES les colonnes mappées.
// - Relançable sans doublon : UPSERT sur airtable_id.
// - Conserve le record ID Airtable d'origine (rec...).
// - Compare D1 vs Airtable table par table à la fin.
//
// Prérequis : AIRTABLE_TOKEN + AIRTABLE_BASE_ID (env ou .dev.vars),
//             schéma + patch lot C déjà appliqués sur la cible.
// Usage : node db/migrate-lotc.mjs [--local]   (défaut : --remote)
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const DB_NAME = 'malawy-db';
const TARGET = process.argv.includes('--local') ? '--local' : '--remote';
const OUT = path.join('db', 'migrate-lotc.generated.sql');

// Chaque table : clés = ID de champ Airtable (byFieldId=true) OU noms de champ.
const TABLES = [
  { airtable: 'tblvtmlhTFkVdsX0C', d1: 'messages', byFieldId: true, cols: {
    'fldBfRkQQLeYnV9ti': 'message_id', 'fldaRDVwnflWRAR0L': 'conversation_key', 'fldV3hCY47mznFBfu': 'from_player_airtable_id',
    'fldO6V4B8zA2QGNfW': 'from_name', 'fld1Kaj1hVyHDPeb0': 'to_target', 'fld6MjPNGRqATQDmD': 'to_name',
    'fldOMcUM8kSHFz3ML': 'content', 'fldbLOwXN5hSzieoD': 'created_at', 'fldtXgb1lWgzNBc0E': 'read_at', 'fldiPm5xI7CBgEq5q': 'status' } },
  { airtable: 'tblIIl8Kj2yoXOljw', d1: 'message_reactions', byFieldId: true, cols: {
    'fldhpIicgyhg5C3tY': 'reaction_key', 'fldGfsp1SMu06bScV': 'message_id', 'fld4GON2r9U35rOuE': 'player_airtable_id',
    'fldBNVtRerpvuTDKt': 'emoji', 'fldNoCSVxyGi4MyJH': 'created_at' } },
  { airtable: 'tblurcTUHZq4hgYVo', d1: 'calls', byFieldId: true, cols: {
    'flddFspJ786tqtN5z': 'call_id', 'fldnHZSKMrIxwsqFT': 'from_player_airtable_id', 'fldACeLLXwsW4cTRo': 'to_player_airtable_id',
    'fldjGQz0LpHUWZ6Ed': 'type', 'fldNhIfDytJpn2cbx': 'status', 'fld247bpN6s92tPv0': 'offer', 'fldcsD34bwK3PQPH2': 'answer',
    'fldpzLBigCtIu4WuD': 'ice', 'fldcssy4XAJuiwGIj': 'created_at', 'fld1iyMQtX6iCbDrW': 'expires_at', 'fldBDlaQ7KO38XHFu': 'updated_at' } },
  { airtable: 'tblHgA9YIuR9Oqwe5', d1: 'guilds', byFieldId: true, cols: {
    'flde1aEl0Rfmt8oEb': 'guild_id', 'fldqXbfYepLyAxtrD': 'name', 'fld0uMiE1PHh3GoAg': 'level', 'fldNGVDjZxHMbaFKM': 'region',
    'fldudC5wdD6EZsQnB': 'members', 'fldEVWY1R0aInz996': 'capacity', 'flde3AkNObHR0BusJ': 'online', 'fld4Um2XwpcgXoySZ': 'leader',
    'fldh2AcVScdk5TQEh': 'leader_uid', 'fldXAWYVwscWFxbo4': 'leader_json', 'fldhImFvhTHv55oPh': 'raw', 'fldcgxLer6bnBKmkL': 'synced_at' } },
  { airtable: 'tblOf7CoOFBKpIueo', d1: 'guild_groups', byFieldId: true, cols: {
    'fldR1XeGsryaDzlAa': 'group_id', 'fldfLYjJEme1kBMx0': 'guild_id', 'fldr1iPGh1XKgvqMU': 'name', 'fldClrRG6DV8rrGsg': 'level',
    'fldOI53lZNVaqEyT3': 'region', 'fldKcXZ2Miz5CmKm1': 'leader_record_airtable_id', 'fldK0983lKd0dFqfH': 'leader_uid',
    'flddhMQ8z9yVtfzU2': 'leader_name', 'fld7ca2t1SdIwGo3c': 'officers', 'fldBZBT3Vm1aexeXD': 'status',
    'fldtKzjWbRofTULEA': 'created_at', 'fldafzcYOPNNq5xGc': 'updated_at', 'fldjoJiutMFR6TNQ7': 'photo_url' } },
  { airtable: 'Push subscriptions', d1: 'push_subscriptions', byFieldId: false, cols: {
    'Endpoint': 'endpoint', 'P256dh': 'p256dh', 'Auth': 'auth', 'Player record ID': 'player_airtable_id',
    'Pseudo': 'pseudo', 'UID': 'uid', 'Active': 'active', 'Created At': 'created_at' } },
  { airtable: 'Notification queue', d1: 'notification_queue', byFieldId: false, cols: {
    'Title': 'title', 'Message': 'message', 'URL': 'url', 'Target type': 'target_type', 'Target ID': 'target_id',
    'Scheduled At': 'scheduled_at', 'Sent At': 'sent_at', 'Status': 'status', 'Notification Key': 'notification_key',
    'Recipient Count': 'recipient_count', 'Error': 'error' } },
  { airtable: 'Notifications', d1: 'notifications_history', byFieldId: false, cols: {
    'Player record ID': 'player_airtable_id', 'Title': 'title', 'Message': 'message', 'URL': 'url',
    'Created At': 'created_at', 'Read At': 'read_at', 'Notification Key': 'notification_key' } }
];

function loadEnv() {
  const e = { ...process.env };
  try {
    fs.readFileSync('.dev.vars', 'utf8').split(/\r?\n/).forEach(line => {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !e[m[1]]) e[m[1]] = m[2].replace(/^["']|["']$/g, '');
    });
  } catch { /* .dev.vars optionnel */ }
  return e;
}
const env = loadEnv();
const TOKEN = env.AIRTABLE_TOKEN, BASE = env.AIRTABLE_BASE_ID;
if (!TOKEN || !BASE) { console.error('❌ AIRTABLE_TOKEN et AIRTABLE_BASE_ID requis (env ou .dev.vars).'); process.exit(1); }

function sqlVal(v) {
  if (v === null || v === undefined || v === '') return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'object') v = JSON.stringify(v);
  return "'" + String(v).replace(/'/g, "''") + "'";
}

async function fetchAll(table, byFieldId) {
  let records = [], offset;
  do {
    const u = new URL('https://api.airtable.com/v0/' + BASE + '/' + encodeURIComponent(table));
    u.searchParams.set('pageSize', '100');
    if (byFieldId) u.searchParams.set('returnFieldsByFieldId', 'true');
    if (offset) u.searchParams.set('offset', offset);
    const r = await fetch(u, { headers: { Authorization: 'Bearer ' + TOKEN } });
    const d = await r.json();
    if (!r.ok) throw new Error('Airtable ' + r.status + ' (' + table + ') : ' + (d.error?.message || JSON.stringify(d.error || d)));
    records.push(...(d.records || []));
    offset = d.offset;
  } while (offset);
  return records;
}

function d1Count(d1Table) {
  try {
    const out = execSync('npx wrangler d1 execute ' + DB_NAME + ' ' + TARGET + ' --command "SELECT COUNT(*) AS n FROM ' + d1Table + '" --json', { encoding: 'utf8' });
    return JSON.parse(out.slice(out.indexOf('[')))?.[0]?.results?.[0]?.n ?? null;
  } catch { return null; }
}

(async () => {
  // Pas de BEGIN/COMMIT explicites : D1 (remote) les refuse dans un --file et
  // encapsule déjà l'exécution dans sa propre transaction. Les tables lot C
  // n'ont plus de FK -> pas besoin de PRAGMA foreign_keys.
  const lines = [];
  const counts = [];
  for (const t of TABLES) {
    const fieldKeys = Object.keys(t.cols);
    const d1Cols = ['airtable_id', ...Object.values(t.cols)];
    const setCols = d1Cols.filter(c => c !== 'airtable_id');
    console.log('→ Lecture Airtable ' + t.airtable + ' -> ' + t.d1 + ' …');
    const records = await fetchAll(t.airtable, t.byFieldId);
    counts.push({ table: t.d1, airtable: records.length });
    for (const rec of records) {
      const f = rec.fields || {};
      const vals = [sqlVal(rec.id), ...fieldKeys.map(k => sqlVal(f[k]))];
      lines.push('INSERT INTO ' + t.d1 + ' (' + d1Cols.join(', ') + ') VALUES (' + vals.join(', ') + ') ' +
        'ON CONFLICT(airtable_id) DO UPDATE SET ' + setCols.map(c => c + '=excluded.' + c).join(', ') + ';');
    }
    console.log('   ' + records.length + ' lignes');
  }
  fs.mkdirSync('db', { recursive: true });
  fs.writeFileSync(OUT, lines.join('\n'), 'utf8');
  console.log('→ SQL généré : ' + OUT + '  —  application sur D1 (' + TARGET + ')…');
  execSync('npx wrangler d1 execute ' + DB_NAME + ' ' + TARGET + ' --file=' + OUT, { stdio: 'inherit' });

  console.log('\n================ RÉSULTAT (D1 vs Airtable) ================');
  let allOk = true;
  for (const c of counts) {
    const d1 = d1Count(c.table);
    const ok = d1 === c.airtable;
    if (!ok) allOk = false;
    console.log(' ' + (ok ? '✅' : '⚠️ ') + ' ' + c.table.padEnd(20) + ' D1=' + (d1 == null ? '?' : d1) + '  Airtable=' + c.airtable);
  }
  console.log('===========================================================');
  console.log(allOk ? '✅ Toutes les tables correspondent.' : '⚠️  Au moins une table diffère — relance ou vérifie les erreurs ci-dessus.');
})().catch(e => { console.error('❌ Échec de la migration :', e.message); process.exit(1); });
