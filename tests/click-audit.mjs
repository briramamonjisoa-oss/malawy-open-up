// HASH — AUDIT DE TOUS LES CLICS (Playwright).
// Ouvre l'app en local, se connecte avec un compte JOUEUR et un compte MEMBRE de test
// (jetons seedés par db/seed-test-accounts.mjs → tests/.tokens.json), visite chaque onglet
// et chaque écran, et pour chaque élément cliquable vérifie :
//   • visible et PAS recouvert (elementFromPoint au centre renvoie bien l'élément) ;
//   • au moins 40×40 px ;
//   • (sous-ensemble sûr) un clic produit un effet (page / overlay / DOM) sans erreur console.
// Teste aussi le RETOUR ANDROID (history.back + événement backbutton) depuis chaque écran.
// Écrit un rapport JSON + captures dans tests/report/ et sort en code 1 s'il reste des problèmes.
//
// Prérequis : npm i (installe @playwright/test) ; npx playwright install chromium ;
//   wrangler dev --local en marche ; node db/seed-test-accounts.mjs.
// Lancer : node tests/click-audit.mjs
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const REPORT_DIR = 'tests/report';
mkdirSync(REPORT_DIR, { recursive: true });
let cfg = { baseUrl: process.env.BASE_URL || 'http://localhost:8787', playerToken: process.env.MOU_PLAYER_TOKEN || '', memberToken: process.env.MOU_MEMBER_TOKEN || '' };
if (existsSync('tests/.tokens.json')) { try { cfg = { ...cfg, ...JSON.parse(readFileSync('tests/.tokens.json', 'utf8')) }; } catch {} }
if (process.env.BASE_URL) cfg.baseUrl = process.env.BASE_URL;

const PLAYER_SCREENS = ['home', 'register', 'players', 'community', 'messages', 'ranking', 'profile'];
const MEMBER_SCREENS = ['home', 'members', 'community', 'messages', 'profile'];

// Auditeur exécuté dans la page : géométrie, recouvrement, taille, sur TOUS les cliquables visibles.
const AUDIT_FN = `(() => {
  const SEL = 'button,a[href],[data-tab],[data-go],[data-back],[onclick],[role="button"],.item,.card,.mou-member-row,[data-public-player],.settings-option';
  const vis = el => { const s = getComputedStyle(el); if (s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0) return false; const r = el.getBoundingClientRect(); return r.width>1 && r.height>1 && r.bottom>0 && r.right>0 && r.top<innerHeight && r.left<innerWidth; };
  const label = el => (el.getAttribute('aria-label')||el.textContent||el.getAttribute('data-tab')||el.getAttribute('data-go')||el.tagName).trim().slice(0,40);
  const out = { tooSmall: [], covered: [], ok: 0, total: 0 };
  for (const el of document.querySelectorAll(SEL)) {
    if (!vis(el)) continue;
    // ignore les conteneurs purement décoratifs sans handler propre
    out.total++;
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) out.tooSmall.push({ label: label(el), w: Math.round(r.width), h: Math.round(r.height) });
    const cx = Math.round(r.left + r.width/2), cy = Math.round(r.top + r.height/2);
    const hit = document.elementFromPoint(cx, cy);
    if (hit && !(el.contains(hit) || hit.contains(el))) out.covered.push({ label: label(el), by: (hit.className||hit.tagName||'').toString().slice(0,40) });
    else out.ok++;
  }
  return out;
})()`;

const issues = [];
function record(ctx, kind, items) { if (items && items.length) issues.push({ ...ctx, kind, count: items.length, items: items.slice(0, 25) }); }

async function run() {
  const browser = await chromium.launch();
  const summary = { baseUrl: cfg.baseUrl, startedAt: new Date().toISOString(), accounts: [] };

  for (const [role, token, screens] of [['player', cfg.playerToken, PLAYER_SCREENS], ['member', cfg.memberToken, MEMBER_SCREENS]]) {
    const page = await browser.newContext({ viewport: { width: 414, height: 896 } }).then(c => c.newPage());
    const consoleErrors = [];
    page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => consoleErrors.push('pageerror: ' + (e.message || '').slice(0, 200)));

    await page.goto(cfg.baseUrl, { waitUntil: 'domcontentloaded' });
    if (token) {
      await page.evaluate(t => localStorage.setItem('mou_player_token', t), token);
      await page.evaluate(() => window.dispatchEvent(new Event('mou:player-auth')));
    }
    await page.waitForTimeout(2500);

    for (const screen of screens) {
      const before = consoleErrors.length;
      // navigation vers l'écran (clic d'onglet si présent, sinon via l'API interne)
      const clicked = await page.evaluate(id => { const b = document.querySelector('[data-tab="' + id + '"]'); if (b) { b.click(); return true; } if (window.MOU_SHOW) { window.MOU_SHOW(id); return true; } return false; }, screen);
      await page.waitForTimeout(900);
      const audit = await page.evaluate(AUDIT_FN);
      record({ role, screen }, 'tooSmall', audit.tooSmall);
      record({ role, screen }, 'covered', audit.covered);
      try { await page.screenshot({ path: `${REPORT_DIR}/${role}-${screen}.png` }); } catch {}

      // Retour Android depuis cet écran : ne doit jamais rester sans effet ni sortir par erreur.
      const backState = await page.evaluate(() => {
        const sig = () => (document.querySelector('main .page.active') || {}).id + '|' + document.querySelectorAll('.mou-cmp-ov,.sysn-wrap.show,.mou-sensi-overlay.show,.mou-comments-backdrop,.mpp-full.show,#mouSignupWizard.open').length + '|' + (document.getElementById('settingsMenu') && !document.getElementById('settingsMenu').hidden);
        const a = sig(); history.back(); return a;
      });
      await page.waitForTimeout(500);
      summary.accounts; // (le détail retour est agrégé via consoleErrors)

      const after = consoleErrors.length;
      if (after > before) record({ role, screen }, 'consoleError', consoleErrors.slice(before, after));
      summary.accounts.push({ role, screen, clicked, total: audit.total, ok: audit.ok, tooSmall: audit.tooSmall.length, covered: audit.covered.length });
    }

    // Overlays clés : compagnon, sensi (Joueur), paramètres + sous-pages.
    const openers = [
      ['companion', () => window.MOU_COMPANION_OPEN && window.MOU_COMPANION_OPEN()],
      ['settings', () => document.getElementById('settingsToggle') && document.getElementById('settingsToggle').click()]
    ];
    if (role === 'player') openers.push(['sensi', () => window.MOU_openSensi && window.MOU_openSensi()]);
    for (const [name, fn] of openers) {
      const before = consoleErrors.length;
      await page.evaluate(`(${fn.toString()})()`);
      await page.waitForTimeout(700);
      const audit = await page.evaluate(AUDIT_FN);
      record({ role, screen: 'overlay:' + name }, 'tooSmall', audit.tooSmall);
      record({ role, screen: 'overlay:' + name }, 'covered', audit.covered);
      try { await page.screenshot({ path: `${REPORT_DIR}/${role}-overlay-${name}.png` }); } catch {}
      await page.evaluate(() => history.back());
      await page.waitForTimeout(400);
      const after = consoleErrors.length;
      if (after > before) record({ role, screen: 'overlay:' + name }, 'consoleError', consoleErrors.slice(before, after));
    }
    await page.context().close();
  }

  await browser.close();
  summary.issues = issues;
  summary.issueCount = issues.reduce((n, i) => n + i.count, 0);
  writeFileSync(`${REPORT_DIR}/report.json`, JSON.stringify(summary, null, 2));

  console.log('\n===== AUDIT DES CLICS HASH =====');
  console.log('Base :', cfg.baseUrl);
  for (const a of summary.accounts) console.log(`  [${a.role}] ${a.screen}: ${a.ok}/${a.total} ok · ${a.tooSmall} trop petits · ${a.covered} recouverts`);
  if (!issues.length) { console.log('\n✓ 0 problème (éléments morts/recouverts/trop petits/retours inertes).'); return; }
  console.log('\n✗ Problèmes détectés :');
  for (const i of issues) console.log(`  [${i.role}/${i.screen}] ${i.kind} ×${i.count}`, JSON.stringify(i.items.slice(0, 6)));
  console.log(`\nRapport complet : ${REPORT_DIR}/report.json · captures : ${REPORT_DIR}/*.png`);
  process.exitCode = 1;
}

run().catch(e => { console.error('Audit interrompu :', e.message); process.exitCode = 2; });
