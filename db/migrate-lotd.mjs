// ============================================================================
// MALAWY OPEN UP — Copie du LOT D : Airtable -> D1 (5 tables)
//   Tournois                 -> tournaments
//   Equipes                  -> teams
//   Matchs                   -> matches
//   Inscriptions tournois    -> tournament_signups
//   Résultats Battle Royale  -> battle_royale_results
//
// - Toutes colonnes mappées (par NOM de champ : tables compétition).
// - Relançable sans doublon : UPSERT sur airtable_id.
// - Conserve le record ID Airtable d'origine (rec...).
// - Compare D1 vs Airtable table par table à la fin.
// - Pas de BEGIN/COMMIT (D1 remote les refuse dans un --file).
//
// Prérequis : AIRTABLE_TOKEN + AIRTABLE_BASE_ID (env ou .dev.vars),
//             schéma + patch lot D déjà appliqués sur la cible.
// Usage : node db/migrate-lotd.mjs [--local]   (défaut : --remote)
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const DB_NAME = 'malawy-db';
const TARGET = process.argv.includes('--local') ? '--local' : '--remote';
const OUT = path.join('db', 'migrate-lotd.generated.sql');

const TABLES = [
  { airtable: 'Tournois', d1: 'tournaments', byFieldId: false, cols: {
    'Nom du tournoi': 'name', 'Jeu': 'game', 'Format': 'format', 'Statut': 'status',
    'Description et règles': 'rules', 'Date du tournoi': 'tournament_date',
    'Date limite inscription': 'registration_deadline', 'Affiche du tournoi': 'poster_url',
    "Nombre maximum d'équipes": 'max_teams' } },
  { airtable: 'Equipes', d1: 'teams', byFieldId: false, cols: {
    'Nom équipe': 'team_name', 'Statut': 'status', 'Points': 'points', 'Victoires': 'wins', 'Défaites': 'losses',
    'Nom tournoi': 'tournament_name', 'Format': 'format', 'Joueurs': 'players_list', 'ID inscription tournoi': 'signup_id' } },
  { airtable: 'Matchs', d1: 'matches', byFieldId: false, cols: {
    'Équipe A': 'team_a', 'Équipe B': 'team_b', 'Score A': 'score_a', 'Score B': 'score_b',
    'Mode': 'mode', 'Statut': 'status', 'Date du match': 'match_date' } },
  { airtable: 'Inscriptions tournois', d1: 'tournament_signups', byFieldId: false, cols: {
    'Nom équipe': 'team_name', 'Chef équipe': 'captain', 'ID Free Fire chef': 'captain_uid', 'Logo équipe': 'logo_url',
    'Joueur 1': 'player_1', 'ID joueur 1': 'player_1_uid', 'Joueur 2': 'player_2', 'ID joueur 2': 'player_2_uid',
    'Joueur 3': 'player_3', 'ID joueur 3': 'player_3_uid', 'Joueur 4': 'player_4', 'ID joueur 4': 'player_4_uid',
    'Remplaçant 1': 'substitute_1', 'ID remplaçant 1': 'substitute_1_uid', 'Remplaçant 2': 'substitute_2', 'ID remplaçant 2': 'substitute_2_uid',
    'Nom tournoi': 'tournament_name', 'Jeu': 'game', 'Format': 'format', 'Statut': 'status', 'Date inscription': 'registered_at',
    'Points': 'points', 'Victoires': 'wins', 'Défaites': 'losses', 'Joueurs': 'players_list', 'ID tournoi': 'tournament_id' } },
  { airtable: 'Résultats Battle Royale', d1: 'battle_royale_results', byFieldId: false, cols: {
    'ID tournoi': 'tournament_id', 'ID inscription tournoi': 'signup_id', 'Nom tournoi': 'tournament_name', 'Pseudo': 'pseudo',
    'Map': 'map_number', 'Classement': 'ranking', 'Kills': 'kills', 'Points classement': 'placement_points',
    'Points kills': 'kill_points', 'Total points': 'total_points', 'Capture résultat': 'screenshot_url' } }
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
  if (lines.length) execSync('npx wrangler d1 execute ' + DB_NAME + ' ' + TARGET + ' --file=' + OUT, { stdio: 'inherit' });

  console.log('\n================ RÉSULTAT (D1 vs Airtable) ================');
  let allOk = true;
  for (const c of counts) {
    const d1 = d1Count(c.table);
    const ok = d1 === c.airtable;
    if (!ok) allOk = false;
    console.log(' ' + (ok ? '✅' : '⚠️ ') + ' ' + c.table.padEnd(22) + ' D1=' + (d1 == null ? '?' : d1) + '  Airtable=' + c.airtable);
  }
  console.log('===========================================================');
  console.log(allOk ? '✅ Toutes les tables correspondent.' : '⚠️  Au moins une table diffère — relance ou vérifie les erreurs ci-dessus.');
})().catch(e => { console.error('❌ Échec de la migration :', e.message); process.exit(1); });
