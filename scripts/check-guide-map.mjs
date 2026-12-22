// Petit test : vérifie que chaque sélecteur du catalogue du compagnon (guide-map.js)
// apparaît quelque part dans index.html ou un .js racine (filet anti-sélecteur mort).
// Lancer : node scripts/check-guide-map.mjs
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
// guide-map.js est écrit en style dual (window + module.exports) : on l'évalue dans un bac à sable.
const guideSrc = await readFile(path.join(root, 'src/companion/guide-map.js'), 'utf8');
const mod = { exports: {} }, win = {};
new Function('module', 'window', guideSrc)(mod, win);
const GUIDE_MAP = win.MOU_GUIDE_MAP || mod.exports;

// Concatène index.html + tous les .js racine comme corpus de recherche.
const files = ['index.html', ...(await readdir(root)).filter(f => f.endsWith('.js'))];
let corpus = '';
for (const f of files) {
  try { corpus += '\n' + await readFile(path.join(root, f), 'utf8'); } catch {}
}

// Extrait les "tokens" cherchables d'un sélecteur : #id, data-attr, classe, [data-x="y"].
function tokens(sel) {
  const out = new Set();
  for (const m of sel.matchAll(/#([A-Za-z0-9_-]+)/g)) out.add(m[1]);                 // #id
  for (const m of sel.matchAll(/\.([A-Za-z0-9_-]+)/g)) out.add(m[1]);                // .classe
  for (const m of sel.matchAll(/\[([a-zA-Z-]+)(?:[~|^$*]?=["']?([^"'\]]+)["']?)?\]/g)) {
    out.add(m[1]);                                                                   // nom d'attribut (ex. data-react)
    if (m[2]) out.add(m[2]);                                                         // valeur (ex. grid3, search)
  }
  return [...out];
}

const ROLES_OK = ['player', 'member', 'both'];
let errors = 0, checked = 0;
for (const entry of GUIDE_MAP) {
  if (!Array.isArray(entry.roles) || !entry.roles.length || entry.roles.some(r => !ROLES_OK.includes(r))) {
    errors++;
    console.error(`✗ [${entry.id}] champ "roles" manquant ou invalide (attendu un tableau de ${ROLES_OK.join('|')}).`);
  }
  for (const step of entry.steps) {
    for (const sel of [step.sel, step.open].filter(Boolean)) {
      checked++;
      const toks = tokens(sel);
      const missing = toks.filter(t => !corpus.includes(t));
      if (missing.length) {
        errors++;
        console.error(`✗ [${entry.id}] sélecteur introuvable: ${sel}  (manque: ${missing.join(', ')})`);
      }
    }
  }
}

if (errors) {
  console.error(`\n${errors} sélecteur(s) manquant(s) sur ${checked} vérifié(s). Mets à jour guide-map.js.`);
  process.exit(1);
}
console.log(`✓ ${GUIDE_MAP.length} fonctions, ${checked} sélecteurs — tous présents dans le code.`);
