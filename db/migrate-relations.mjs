// ============================================================================
// MALAWY OPEN UP — Copie des RELATIONS D'AMIS :
//   Airtable "Relations joueurs" (tblQoAGcQhii58Hwe) -> D1 "friend_relations"
//
// - Copie TOUTES les colonnes.
// - Relançable sans doublon : UPSERT sur airtable_id
//   (INSERT ... ON CONFLICT(airtable_id) DO UPDATE SET ...).
// - Conserve le record ID Airtable d'origine (rec...) comme airtable_id,
//   pour ne pas casser les liens (demandeur/destinataire = ids joueurs).
// - Affiche le nombre de lignes copiées et le compare au nombre Airtable.
//
// Prérequis (identiques au script joueurs) :
//   * AIRTABLE_TOKEN + AIRTABLE_BASE_ID (env ou .dev.vars)
//   * schéma appliqué : npx wrangler d1 execute malawy-db <cible> --file=./db/schema.sql
//
// Usage :
//   node db/migrate-relations.mjs            # cible --remote (prod)
//   node db/migrate-relations.mjs --local    # cible la base D1 LOCALE
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const DB_NAME = 'malawy-db';
const TABLE = 'tblQoAGcQhii58Hwe'; // table Airtable "Relations joueurs"
const D1_TABLE = 'friend_relations';
const TARGET = process.argv.includes('--local') ? '--local' : '--remote';
const OUT = path.join('db', 'migrate-relations.generated.sql');

// --- Mappage COMPLET champ Airtable -> colonne D1 --------------------------
const MAP = {
  'Clé relation': 'relation_key',
  'Joueur demandeur ID': 'from_player_airtable_id',
  'Joueur demandeur pseudo': 'from_name',
  'Joueur destinataire ID': 'to_player_airtable_id',
  'Joueur destinataire pseudo': 'to_name',
  'Statut': 'status',
  'Créée le': 'created_at',
  'Modifiée le': 'updated_at'
};
const COLS = ['airtable_id', ...Object.values(MAP)];

// --- Secrets : env, sinon .dev.vars ----------------------------------------
function loadEnv() {
  const e = { ...process.env };
  try {
    const dv = fs.readFileSync('.dev.vars', 'utf8');
    dv.split(/\r?\n/).forEach(line => {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !e[m[1]]) e[m[1]] = m[2].replace(/^["']|["']$/g, '');
    });
  } catch { /* .dev.vars optionnel */ }
  return e;
}
const env = loadEnv();
const TOKEN = env.AIRTABLE_TOKEN;
const BASE = env.AIRTABLE_BASE_ID;
if (!TOKEN || !BASE) {
  console.error('❌ AIRTABLE_TOKEN et AIRTABLE_BASE_ID sont requis (env ou .dev.vars).');
  process.exit(1);
}

function sqlVal(v) {
  if (v === null || v === undefined || v === '') return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'object') v = JSON.stringify(v);
  return "'" + String(v).replace(/'/g, "''") + "'";
}

async function fetchAllAirtable() {
  let records = [], offset;
  do {
    const u = new URL('https://api.airtable.com/v0/' + BASE + '/' + encodeURIComponent(TABLE));
    u.searchParams.set('pageSize', '100');
    if (offset) u.searchParams.set('offset', offset);
    const r = await fetch(u, { headers: { Authorization: 'Bearer ' + TOKEN } });
    const d = await r.json();
    if (!r.ok) throw new Error('Airtable ' + r.status + ' : ' + (d.error?.message || JSON.stringify(d.error || d)));
    records.push(...(d.records || []));
    offset = d.offset;
  } while (offset);
  return records;
}

function buildSql(records) {
  const setCols = COLS.filter(c => c !== 'airtable_id');
  const lines = ['PRAGMA foreign_keys=OFF;', 'BEGIN TRANSACTION;'];
  for (const rec of records) {
    const f = rec.fields || {};
    const vals = [sqlVal(rec.id)];
    for (const field of Object.keys(MAP)) vals.push(sqlVal(f[field]));
    lines.push(
      'INSERT INTO ' + D1_TABLE + ' (' + COLS.join(', ') + ') VALUES (' + vals.join(', ') + ') ' +
      'ON CONFLICT(airtable_id) DO UPDATE SET ' + setCols.map(c => c + '=excluded.' + c).join(', ') + ';'
    );
  }
  lines.push('COMMIT;');
  return lines.join('\n');
}

function d1Count() {
  try {
    const out = execSync(
      'npx wrangler d1 execute ' + DB_NAME + ' ' + TARGET + ' --command "SELECT COUNT(*) AS n FROM ' + D1_TABLE + '" --json',
      { encoding: 'utf8' }
    );
    const json = JSON.parse(out.slice(out.indexOf('[')));
    return json?.[0]?.results?.[0]?.n ?? null;
  } catch { return null; }
}

(async () => {
  console.log('→ Lecture de la table Airtable « Relations joueurs »…');
  const records = await fetchAllAirtable();
  const airtableCount = records.length;
  console.log('   Lignes Airtable : ' + airtableCount);

  fs.mkdirSync('db', { recursive: true });
  fs.writeFileSync(OUT, buildSql(records), 'utf8');
  console.log('→ SQL d\'UPSERT généré : ' + OUT);

  console.log('→ Application sur D1 (' + TARGET + ')…');
  execSync('npx wrangler d1 execute ' + DB_NAME + ' ' + TARGET + ' --file=' + OUT, { stdio: 'inherit' });

  const copied = d1Count();
  console.log('\n================ RÉSULTAT ================');
  console.log(' Lignes présentes en D1 (friend_relations) : ' + (copied == null ? '(voir la sortie wrangler ci-dessus)' : copied));
  console.log(' Lignes dans Airtable                      : ' + airtableCount);
  if (copied != null) {
    console.log(copied === airtableCount
      ? ' ✅ Les deux comptes correspondent.'
      : ' ⚠️  Écart de ' + (airtableCount - copied) + ' ligne(s) — relance le script ou vérifie les erreurs.');
  }
  console.log('==========================================');
})().catch(e => { console.error('❌ Échec de la migration :', e.message); process.exit(1); });
