// HASH — crée un compte JOUEUR et un compte MEMBRE de test dans la base D1 LOCALE
// (wrangler dev --local), puis écrit des jetons de session signés dans tests/.tokens.json
// pour l'audit des clics (tests/click-audit.mjs). Les jetons sont signés avec ADMIN_CODE
// (même schéma que netlify/functions/account.js), lu depuis .dev.vars.
//
//   node db/seed-test-accounts.mjs      (après avoir appliqué le schéma en --local)
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import crypto from 'node:crypto';

let vars = {};
try {
  vars = Object.fromEntries(readFileSync('.dev.vars', 'utf8').split(/\r?\n/).filter(l => l.includes('=') && !l.trim().startsWith('#')).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]; }));
} catch { console.error('Impossible de lire .dev.vars (ADMIN_CODE requis).'); process.exit(1); }
const ADMIN = vars.ADMIN_CODE;
if (!ADMIN) { console.error('ADMIN_CODE absent de .dev.vars.'); process.exit(1); }

const sign = d => { const p = Buffer.from(JSON.stringify(d)).toString('base64url'); return p + '.' + crypto.createHmac('sha256', ADMIN).update(p).digest('base64url'); };
const token = id => sign({ role: 'player', pinAuth: 1, id, exp: Date.now() + 10 * 365 * 24 * 60 * 60 * 1000 });
const now = new Date().toISOString();
const q = s => "'" + String(s).replace(/'/g, "''") + "'";

const PLAYERS = [
  { id: 'd1_test_player', type: 'player', pseudo: 'TestJoueur', uid: '999000111', email: 'joueur.test@hash.local' },
  { id: 'd1_test_member', type: 'member', pseudo: 'TestMembre', email: 'membre.test@hash.local' }
];

for (const p of PLAYERS) {
  // tour_done=1 : on audite l'UI en régime établi, pas la visite guidée d'accueil (one-shot).
  const cols = ['airtable_id', 'display_pseudo', 'pseudo_free_fire', 'status', 'account_type', 'email', 'email_verified', 'name_changed_at', 'city', 'interests_json', 'bio', 'points', 'wins', 'losses', 'tour_done'];
  const vals = [q(p.id), q(p.pseudo), q(p.pseudo), q('Accepté'), q(p.type), q(p.email), '1', q(now), q('Antananarivo'), q(JSON.stringify(['Jeux', 'Musique', 'Sport'])), q('Compte de test HASH.'), '120', '5', '3', '1'];
  if (p.type === 'player') { cols.push('uid_free_fire'); vals.push(q(p.uid)); }
  const sql = 'INSERT OR REPLACE INTO players (' + cols.join(',') + ') VALUES (' + vals.join(',') + ');';
  console.log('Insertion', p.id, '(' + p.type + ')…');
  execSync('npx wrangler d1 execute malawy-db --local --command ' + JSON.stringify(sql), { stdio: 'inherit' });
}

try { mkdirSync('tests', { recursive: true }); } catch {}
const out = { baseUrl: process.env.BASE_URL || 'http://localhost:8787', playerToken: token('d1_test_player'), memberToken: token('d1_test_member') };
writeFileSync('tests/.tokens.json', JSON.stringify(out, null, 2));
console.log('\n✓ Comptes de test prêts. Jetons écrits dans tests/.tokens.json');
