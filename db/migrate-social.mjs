// ============================================================================
// MALAWY OPEN UP — Copie du LOT B "Social" : Airtable -> D1 (7 tables)
//   Publications          -> posts
//   Réactions publications -> post_reactions
//   Commentaires          -> comments
//   Stories               -> stories
//   Réactions stories     -> story_reactions
//   Présence              -> presence
//   Visites profil        -> profile_visits
//
// - Copie TOUTES les colonnes mappées.
// - Relançable sans doublon : UPSERT sur airtable_id.
// - Conserve le record ID Airtable d'origine (rec...).
// - Compare D1 vs Airtable table par table à la fin.
//
// Prérequis : AIRTABLE_TOKEN + AIRTABLE_BASE_ID (env ou .dev.vars),
//             schéma déjà appliqué sur la cible.
// Usage : node db/migrate-social.mjs [--local]   (défaut : --remote)
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const DB_NAME = 'malawy-db';
const TARGET = process.argv.includes('--local') ? '--local' : '--remote';
const OUT = path.join('db', 'migrate-social.generated.sql');

// Chaque table : clés = ID de champ Airtable (byFieldId=true) OU noms (visites).
const TABLES = [
  { airtable: 'tbltBxmUUVIfPYLCs', d1: 'posts', byFieldId: true, cols: {
    'fldohdagvSTcjPbMD': 'title', 'flde1j39JdPXunYKk': 'author_airtable_id', 'fld7S8WadtrhtitNs': 'author_pseudo',
    'fld6DAinzN0BXHfxO': 'author_photo_url', 'fldfNdaDjLNPExWu4': 'content', 'fldGcsqV9Hgh6JMqA': 'image_urls',
    'fld66Uh2GK2kdZpOL': 'created_at', 'fldt5TLMRPoj9kox5': 'status' } },
  { airtable: 'tblQ9pxLdxCtRikyR', d1: 'post_reactions', byFieldId: true, cols: {
    'fldOjwBK4D9VW2eVs': 'reaction_key', 'fldnD3s3S8yXDBwBO': 'post_airtable_id', 'fldlkKxt0144dAALY': 'author_airtable_id',
    'fldPmKe5VyFbTTKJp': 'type', 'flddbbu8Etwccrdfz': 'created_at' } },
  { airtable: 'tblMi1WWNVioVT2As', d1: 'comments', byFieldId: true, cols: {
    'fldDIQiZn8NBE1b8h': 'text', 'fldfe4dqKQTp2DIGl': 'post_airtable_id', 'fldlAGClV0n0Ut7GW': 'parent_comment_airtable_id',
    'fld13nH3PfYI4n5bF': 'author_airtable_id', 'fldC7kjuSfbQJId8P': 'author_pseudo', 'flddzRuP7lCM4g2fT': 'author_photo_url',
    'fldcm8YXYQXoP9tVO': 'created_at' } },
  { airtable: 'tblxP7R5Pa9hbOJ1Z', d1: 'stories', byFieldId: true, cols: {
    'fldTXpmWUSxyw0ED6': 'author_airtable_id', 'fldgxaf9qpBZcEDLT': 'author_pseudo', 'fldaxw9mvGKh2U1yL': 'author_photo_url',
    'fldo3TPTUqnJ9AWno': 'media_url', 'fldkEy60HPPnCXxzA': 'caption', 'fldVZLJAKABNvO3l3': 'created_at',
    'fldi1GHX4OujTzEDc': 'expires_at', 'fld7RVLnuwGeDmiJZ': 'audience', 'fldET3vMcOO4SokUr': 'status' } },
  { airtable: 'tbll4617fx7IWwHIF', d1: 'story_reactions', byFieldId: true, cols: {
    'fldqXaCFYR72SubYI': 'reaction_key', 'fldkr9L5Ba2XOEl1J': 'story_airtable_id', 'fldoE2V95Bib1KJuv': 'player_airtable_id',
    'fldFh0WBIdJAY4GS9': 'player_pseudo', 'fldCZIIrH61GvxqIB': 'type', 'fldHPLMaG6xZskuIX': 'created_at' } },
  { airtable: 'tblWeARZwdTBJrMiP', d1: 'presence', byFieldId: true, cols: {
    'fld12eZop0VEKP0mS': 'player_airtable_id', 'fldJBTox63f0A6x3n': 'pseudo', 'fldBCUhUOABDJxAZQ': 'last_seen',
    'fldGamWVmLHus6dY0': 'hidden' } },
  { airtable: 'Visites profil', d1: 'profile_visits', byFieldId: false, cols: {
    'Visiteur ID': 'visitor_airtable_id', 'Profil ID': 'profile_airtable_id', 'Date': 'visited_at' } }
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
  const lines = ['PRAGMA foreign_keys=OFF;', 'BEGIN TRANSACTION;'];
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
  lines.push('COMMIT;');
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
    console.log(' ' + (ok ? '✅' : '⚠️ ') + ' ' + c.table.padEnd(16) + ' D1=' + (d1 == null ? '?' : d1) + '  Airtable=' + c.airtable);
  }
  console.log('===========================================================');
  console.log(allOk ? '✅ Toutes les tables correspondent.' : '⚠️  Au moins une table diffère — relance ou vérifie les erreurs ci-dessus.');
})().catch(e => { console.error('❌ Échec de la migration :', e.message); process.exit(1); });
