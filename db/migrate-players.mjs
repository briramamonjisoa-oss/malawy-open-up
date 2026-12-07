// ============================================================================
// MALAWY OPEN UP — Copie des JOUEURS : Airtable "Inscriptions" -> D1 "players"
//
// - Copie TOUTES les colonnes (pas seulement celles de src/db/index.js).
// - Relançable sans doublon : UPSERT sur airtable_id
//   (INSERT ... ON CONFLICT(airtable_id) DO UPDATE SET ...).
// - Conserve le record ID Airtable d'origine (rec...) comme airtable_id,
//   pour ne pas casser les liens (posts, amis, messages, etc.).
// - Affiche le nombre de lignes copiées et le compare au nombre Airtable.
//
// Prérequis :
//   * AIRTABLE_TOKEN et AIRTABLE_BASE_ID (dans l'environnement ou dans .dev.vars)
//   * wrangler connecté (npx wrangler login) pour --remote
//   * Schéma déjà appliqué : npx wrangler d1 execute malawy-db <cible> --file=./db/schema.sql
//
// Usage :
//   node db/migrate-players.mjs            # cible --remote (prod) par défaut
//   node db/migrate-players.mjs --local    # cible la base D1 LOCALE
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const DB_NAME = 'malawy-db';
const TABLE = 'Inscriptions';
const TARGET = process.argv.includes('--local') ? '--local' : '--remote';
const OUT = path.join('db', 'migrate-players.generated.sql');

// --- Mappage COMPLET champ Airtable -> colonne D1 (toutes les colonnes) -----
const MAP = {
  'Pseudo Free Fire': 'pseudo_free_fire',
  'Nom affiché MALAWY': 'display_pseudo',
  'ID Free Fire': 'uid_free_fire',
  'Photo': 'photo_url',
  'Statut inscription': 'status',
  'PIN hash': 'pin_hash',
  'Couleur profil': 'profile_color',
  'Profil Free Fire JSON': 'free_fire_profile_json',
  'Profil Free Fire synchronisé le': 'free_fire_synced_at',
  'Dernière activité': 'last_seen',
  'Dernière activité Cercle': 'circle_seen',
  'Mode de combat': 'combat_mode',
  'Points': 'points',
  'Victoires': 'wins',
  'Défaites': 'losses',
  'Matchs joués': 'matches_played'
};
const COLS = ['airtable_id', ...Object.values(MAP)];

// --- Secrets : env, sinon .dev.vars -----------------------------------------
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
  console.error('❌ AIRTABLE_TOKEN et AIRTABLE_BASE_ID sont requis (variables d\'environnement ou fichier .dev.vars).');
  process.exit(1);
}

function sqlVal(v) {
  if (v === null || v === undefined || v === '') return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'object') v = JSON.stringify(v); // sécurité (ne devrait pas arriver : pas d'attachements)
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
      'INSERT INTO players (' + COLS.join(', ') + ') VALUES (' + vals.join(', ') + ') ' +
      'ON CONFLICT(airtable_id) DO UPDATE SET ' + setCols.map(c => c + '=excluded.' + c).join(', ') + ';'
    );
  }
  lines.push('COMMIT;');
  return lines.join('\n');
}

function d1Count() {
  try {
    const out = execSync(
      'npx wrangler d1 execute ' + DB_NAME + ' ' + TARGET + ' --command "SELECT COUNT(*) AS n FROM players" --json',
      { encoding: 'utf8' }
    );
    const json = JSON.parse(out.slice(out.indexOf('[')));
    return json?.[0]?.results?.[0]?.n ?? null;
  } catch { return null; }
}

(async () => {
  console.log('→ Lecture de la table Airtable « ' + TABLE + ' »…');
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
  console.log(' Lignes présentes en D1 (players) : ' + (copied == null ? '(voir la sortie wrangler ci-dessus)' : copied));
  console.log(' Lignes dans Airtable             : ' + airtableCount);
  if (copied != null) {
    console.log(copied === airtableCount
      ? ' ✅ Les deux comptes correspondent.'
      : ' ⚠️  Écart de ' + (airtableCount - copied) + ' ligne(s) — relance le script ou vérifie les erreurs.');
  }
  console.log('==========================================');
})().catch(e => { console.error('❌ Échec de la migration :', e.message); process.exit(1); });
