// COMPAGNON HASH — v1 (sans IA). Animal qui flotte en haut, parle par règles, et sait
// GUIDER vers n'importe quelle fonction (saute, entoure en doré, explique, revient).
// Palette CHAUDE/crème (jamais noir/or système). Ne bloque jamais l'écran.
(function () {
  if (window.__mouCompanionLoaded) return; window.__mouCompanionLoaded = true;

  const API = 'https://malawy-open-up.briramamonjisoa.workers.dev/.netlify/functions/player-account';
  const token = () => localStorage.getItem('mou_player_token') || '';
  const S = () => (window.MOU_SELF && window.MOU_SELF()) || null;
  const PETS = () => window.MOU_PETS || [];
  const PET = id => (window.MOU_PET_BY_ID && window.MOU_PET_BY_ID(id)) || (PETS()[0]);
  const SVG = (id, s) => (window.MOU_PET_SVG && window.MOU_PET_SVG(id, s)) || '';
  const MAP = () => window.MOU_GUIDE_MAP || [];
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const vw = () => window.innerWidth, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const save = async patch => { if (!token()) return; try { await fetch(API, { method: 'PATCH', headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }, body: JSON.stringify(patch) }); } catch (e) {} };

  let soundOn = localStorage.getItem('mou_cmp_sound') !== '0';
  let minimized = localStorage.getItem('mou_cmp_min') === '1';
  const state = { companion: 'maki', muted: false, hidden: false, tourDone: true, unlocks: { premium: false, fossa: false }, premiumUntil: '' };
  let root, pet, bubble, px = 0, py = 8, typing = false, guiding = false, tourAborted = false, greeted = false, lastSpoke = 0, systemUntil = 0, saidKeys = [], lastHl = null, started = false, synced = false;
  const COOLDOWN = 180000; // 3 min entre deux phrases spontanées

  // ---------- styles (crème/chaud) ----------
  function styles() {
    if (document.getElementById('mouCmpStyles')) return;
    const st = document.createElement('style'); st.id = 'mouCmpStyles';
    st.textContent = `
#mouCmpPet{position:fixed;left:0;top:env(safe-area-inset-top,0);z-index:90000;width:54px;height:54px;pointer-events:auto;cursor:pointer;transform:translate(0,8px);transition:transform .85s cubic-bezier(.45,-0.2,.3,1.3);touch-action:manipulation}
#mouCmpPet.reduced{transition:none}
#mouCmpPet svg{width:100%;height:100%;display:block;filter:drop-shadow(0 5px 7px rgba(0,0,0,.35))}
#mouCmpPet.idle svg{animation:mouCmpBob 2.6s ease-in-out infinite}
#mouCmpPet.hop svg{animation:mouCmpHop .45s ease-in-out infinite}
#mouCmpPet.flip svg{transform:scaleX(-1)}
#mouCmpPet.mini{width:38px;height:38px;opacity:.9}
@keyframes mouCmpBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes mouCmpHop{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}
@media(prefers-reduced-motion:reduce){#mouCmpPet.idle svg,#mouCmpPet.hop svg{animation:none}}
#mouCmpBubble{position:fixed;z-index:90001;max-width:230px;background:linear-gradient(180deg,#fff7e6,#fdeecb);color:#4a3b1f;border:1px solid rgba(201,137,63,.45);border-radius:16px;padding:9px 12px;font:600 13.5px/1.35 Inter,Arial,sans-serif;box-shadow:0 8px 22px rgba(120,80,20,.22);opacity:0;transform:translateY(4px);transition:opacity .22s,transform .22s;pointer-events:none}
#mouCmpBubble.show{opacity:1;transform:none}
#mouCmpBubble b{color:#b5712a}
#mouCmpBubble:before{content:"";position:absolute;left:var(--ptr,22px);width:12px;height:12px;background:#fff7e6;transform:rotate(45deg)}
#mouCmpBubble.up:before{top:-7px;border-left:1px solid rgba(201,137,63,.45);border-top:1px solid rgba(201,137,63,.45)}
#mouCmpBubble.down:before{bottom:-7px;border-right:1px solid rgba(201,137,63,.45);border-bottom:1px solid rgba(201,137,63,.45)}
.mou-cmp-cur{display:inline-block;width:2px;height:1em;background:#b5712a;vertical-align:-2px;margin-left:1px;animation:mouCmpBl .7s steps(1) infinite}
@keyframes mouCmpBl{50%{opacity:0}}
.mou-cmp-hl{outline:3px solid #e6b24e !important;outline-offset:4px;border-radius:12px;box-shadow:0 0 0 6px rgba(230,178,78,.22) !important;transition:outline-color .2s}
.mou-cmp-skip{position:fixed;right:14px;top:calc(env(safe-area-inset-top,0) + 12px);z-index:90002;padding:8px 14px;border:0;border-radius:999px;background:#fff2d6;color:#7a5418;font:800 12px Inter,Arial,sans-serif;box-shadow:0 6px 16px rgba(120,80,20,.28);cursor:pointer}
.mou-cmp-ov{position:fixed;inset:0;z-index:90010;display:grid;place-items:end center;background:rgba(40,28,10,.45);padding:0 0 max(14px,env(safe-area-inset-bottom))}
.mou-cmp-launch,.mou-cmp-ctrl,.mou-cmp-prem{width:min(100%,460px);max-height:82vh;overflow:auto;background:linear-gradient(180deg,#fffaf0,#fbeccf);color:#4a3b1f;border:1px solid rgba(201,137,63,.4);border-top-left-radius:22px;border-top-right-radius:22px;box-shadow:0 -10px 40px rgba(80,50,10,.3);padding:16px}
.mou-cmp-lh{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
.mou-cmp-lh b{font-size:17px;color:#6b4a18}
.mou-cmp-x{width:34px;height:34px;border:0;border-radius:50%;background:#f0dcb3;color:#6b4a18;font-size:20px;cursor:pointer}
.mou-cmp-search{width:100%;box-sizing:border-box;padding:12px 14px;margin-bottom:10px;border:1px solid rgba(201,137,63,.4);border-radius:13px;background:#fffdf8;color:#4a3b1f;font:600 14px Inter,Arial;outline:none}
.mou-cmp-list{display:flex;flex-direction:column;gap:7px}
.mou-cmp-list button{text-align:left;padding:13px 14px;border:1px solid rgba(201,137,63,.25);border-radius:13px;background:#fffdf8;color:#5a4620;font:600 14px Inter,Arial;cursor:pointer}
.mou-cmp-list button:active{background:#f6e6c6}
.mou-cmp-empty{color:#9a7c45;text-align:center;padding:16px}
.mou-cmp-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:14px}
.mou-cmp-pet{position:relative;background:#fffdf8;border:1px solid rgba(201,137,63,.2);border-radius:16px;padding:10px 8px;text-align:center;cursor:pointer}
.mou-cmp-pet.sel{border-color:#e0a63f;box-shadow:0 0 0 2px #e6b24e inset}
.mou-cmp-pet.locked{opacity:.75}
.mou-cmp-pet svg{width:62px;height:62px}
.mou-cmp-pet b{display:block;margin-top:2px;font-size:14px;color:#5a4620}
.mou-cmp-pet small{display:block;color:#9a7c45;font-size:10.5px;margin-top:2px;line-height:1.3;min-height:26px}
.mou-cmp-tag{position:absolute;top:7px;left:7px;font-size:9px;font-weight:800;padding:2px 6px;border-radius:999px}
.mou-cmp-tag.free{background:#dff0d8;color:#3c7a3c}
.mou-cmp-tag.prem{background:linear-gradient(145deg,#f3d58a,#d59a2e);color:#4a3306}
.mou-cmp-tag.lock{background:#f3e3c0;color:#8a6410}
.mou-cmp-lockico{position:absolute;top:7px;right:9px;font-size:14px}
.mou-cmp-toggles{display:flex;flex-direction:column;gap:4px;margin-top:6px}
.mou-cmp-tg{display:flex;align-items:center;justify-content:space-between;padding:11px 4px;border-top:1px solid rgba(201,137,63,.18);font:600 14px Inter,Arial;color:#5a4620}
.mou-cmp-tg input{width:42px;height:24px;cursor:pointer}
.mou-cmp-replay{margin-top:10px;width:100%;padding:12px;border:1px solid rgba(201,137,63,.4);border-radius:13px;background:#fff2d6;color:#7a5418;font:800 13px Inter,Arial;cursor:pointer}
.mou-cmp-prembtn{width:100%;padding:13px;border:0;border-radius:13px;background:linear-gradient(135deg,#f3d58a,#d59a2e);color:#3a2706;font:800 14px Inter,Arial;cursor:pointer;margin-bottom:12px}
.mou-cmp-prem h3{margin:4px 0 2px;color:#6b4a18}
.mou-cmp-prem ul{margin:10px 0;padding-left:20px;line-height:1.7;color:#5a4620}
.mou-cmp-price{display:flex;gap:10px;margin:12px 0}
.mou-cmp-price div{flex:1;text-align:center;padding:14px;border:1px solid rgba(201,137,63,.35);border-radius:14px;background:#fffdf8}
.mou-cmp-price b{display:block;font-size:19px;color:#6b4a18}
.mou-cmp-soon{display:block;text-align:center;margin-top:8px;padding:10px;border-radius:12px;background:#f3e3c0;color:#8a6410;font-weight:800}
.mou-cmp-openbtn{display:inline-flex;align-items:center;gap:8px;margin:4px 0 14px;padding:11px 16px;border:1px solid rgba(201,137,63,.4);border-radius:14px;background:linear-gradient(180deg,#fff7e6,#fbeccf);color:#7a5418;font:800 13px Inter,Arial;cursor:pointer}
.mou-cmp-toast{position:fixed;left:50%;bottom:92px;transform:translateX(-50%);z-index:90020;max-width:84%;padding:11px 16px;border-radius:13px;background:#fff7e6;color:#5a4620;border:1px solid rgba(201,137,63,.45);font:700 13px Inter,Arial;box-shadow:0 10px 30px rgba(120,80,20,.3);opacity:0;transition:opacity .2s;pointer-events:none;text-align:center}
`;
    document.head.appendChild(st);
  }

  // ---------- DOM ----------
  function build() {
    if (document.getElementById('mouCmpPet')) return;
    pet = document.createElement('div'); pet.id = 'mouCmpPet'; pet.className = 'idle' + (reduced ? ' reduced' : '') + (minimized ? ' mini' : '');
    pet.setAttribute('role', 'button'); pet.setAttribute('aria-label', 'Compagnon HASH — touche pour de l’aide');
    pet.innerHTML = SVG(state.companion, 54);
    bubble = document.createElement('div'); bubble.id = 'mouCmpBubble';
    document.body.appendChild(pet); document.body.appendChild(bubble);
    const h = home(); px = h.x; py = h.y; pet.style.transform = 'translate(' + px + 'px,' + py + 'px)';
    pet.addEventListener('click', () => { if (guiding) return; blip(); openLauncher(); });
    window.addEventListener('resize', () => { if (!guiding) { const hh = home(); moveTo(hh.x, hh.y); } });
  }
  function setPetSvg(id) { if (pet) pet.innerHTML = SVG(id, minimized ? 38 : 54); }
  function home() { return { x: clamp(vw() / 2 - 27, 6, vw() - 60), y: 8 }; }
  function safeTop() { return 8; }

  // ---------- son (WebAudio, mignon) ----------
  let actx;
  function blip() {
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = 680;
      g.gain.value = .045; o.connect(g); g.connect(actx.destination); o.start();
      o.frequency.exponentialRampToValueAtTime(1040, actx.currentTime + .08);
      g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + .18);
      o.stop(actx.currentTime + .2);
    } catch (e) {}
  }

  // ---------- bulle ----------
  function placeBubble(x, y) { bubble.style.left = clamp(x, 8, vw() - 238) + 'px'; bubble.style.top = Math.max(safeTop() + 2, y) + 'px'; }
  // Place la bulle SOUS le compagnon (ou au-dessus si pas de place en bas), centrée sur lui,
  // largeur fixe proportionnée, pointe orientée vers l'animal -> ne cache jamais le compagnon.
  function placeNearPet(html) {
    const w = Math.min(230, vw() - 24); bubble.style.width = w + 'px';
    bubble.innerHTML = html; bubble.classList.add('show'); // mesure la hauteur finale
    const bh = bubble.offsetHeight || 44, petH = minimized ? 38 : 54, petCx = px + (minimized ? 19 : 27);
    let top, cls;
    if (py + petH + 10 + bh <= window.innerHeight - 6) { top = py + petH + 8; cls = 'up'; }
    else { top = Math.max(safeTop() + 2, py - 8 - bh); cls = 'down'; }
    const left = clamp(petCx - w / 2, 8, Math.max(8, vw() - 8 - w));
    bubble.classList.remove('up', 'down'); bubble.classList.add(cls);
    bubble.style.left = left + 'px'; bubble.style.top = top + 'px';
    bubble.style.setProperty('--ptr', clamp(petCx - left - 6, 14, w - 20) + 'px');
  }
  function hideBubble() { bubble.classList.remove('show'); }
  function typeInto(html) {
    return new Promise(res => {
      bubble.classList.add('show'); const toks = html.match(/<[^>]+>|[^<]/gu) || []; let k = 0, out = ''; typing = true;
      (function step() {
        if (k >= toks.length) { typing = false; bubble.innerHTML = out; res(); return; }
        const t = toks[k++]; out += t; bubble.innerHTML = out + '<span class="mou-cmp-cur"></span>';
        setTimeout(step, reduced ? 0 : (t.startsWith('<') ? 0 : (t === ' ' ? 16 : 30)));
      })();
    });
  }
  async function say(html, holdMs) {
    if (state.muted || state.hidden) return;
    placeNearPet(html); blip(); await typeInto(html);
    clearTimeout(bubble._h); bubble._h = setTimeout(hideBubble, holdMs || 4200);
  }

  // ---------- moteur de règles (quoi dire) ----------
  function line(cat, idx) {
    const p = PET(state.companion), arr = (p.lines && p.lines[cat]) || (PET('maki').lines[cat]) || (p.lines && p.lines.idle) || ['…'];
    return arr[idx != null ? (idx % arr.length) : Math.floor(Math.random() * arr.length)];
  }
  function candidates() {
    const s = S() || {}, out = [], h = new Date().getHours();
    if (!greeted) out.push({ key: 'greet', cat: 'greet', prio: 3 });
    if (h >= 22 || h < 6) out.push({ key: 'mood-night', cat: 'night', prio: 2 });
    else if (h >= 6 && h < 11) out.push({ key: 'mood-morning', cat: 'morning', prio: 2 });
    if (!s.photo) out.push({ key: 'tip-photo', cat: 'noPhoto', prio: 2 });
    if (Array.isArray(s.tournamentSignups) && s.tournamentSignups.length) out.push({ key: 'tournoi', cat: 'tournamentSoon', prio: 2 });
    const idle = (PET(state.companion).lines.idle || []); idle.forEach((_, i) => out.push({ key: 'idle-' + i, cat: 'idle', prio: 1, idx: i }));
    return out;
  }
  function canSpeak() {
    return !!S() && !state.muted && !state.hidden && !minimized && !guiding && !typing
      && document.visibilityState === 'visible' && Date.now() > systemUntil && Date.now() - lastSpoke > COOLDOWN;
  }
  function speakTick(force) {
    if (!force && !canSpeak()) return;
    if (!S() || state.muted || state.hidden) return;
    let cands = candidates().filter(c => !saidKeys.includes(c.key));
    if (!cands.length) { saidKeys = saidKeys.filter(k => !k.startsWith('idle-')); cands = candidates().filter(c => !saidKeys.includes(c.key)); }
    if (!cands.length) return;
    cands.sort((a, b) => b.prio - a.prio);
    const c = cands[0]; if (c.key === 'greet') greeted = true; saidKeys.push(c.key);
    lastSpoke = Date.now(); say(line(c.cat, c.idx), 4600);
  }

  // ---------- moteur de déplacement / guide ----------
  function moveTo(x, y) {
    return new Promise(res => {
      pet.classList.toggle('flip', x < px - 2); px = x; py = y;
      pet.classList.remove('idle'); pet.classList.add('hop');
      pet.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      setTimeout(() => { pet.classList.remove('hop'); pet.classList.add('idle'); res(); }, reduced ? 0 : 900);
    });
  }
  async function moveHome() { hideBubble(); const h = home(); await moveTo(h.x, h.y); }
  async function gotoPage(p) {
    const cur = document.querySelector('main .page.active');
    if (cur && cur.id === p) return;
    if (window.MOU_SHOW) window.MOU_SHOW(p); else { const t = document.querySelector('[data-tab="' + p + '"]'); if (t) t.click(); }
    await wait(reduced ? 90 : 430);
  }
  function isVisible(el) {
    if (!el) return false; const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
  }
  // Attend le premier élément VISIBLE correspondant (évite de pointer un doublon caché).
  async function waitFor(sel, timeout) {
    const t0 = Date.now(); timeout = timeout || 1600;
    for (;;) {
      const els = document.querySelectorAll(sel);
      for (const el of els) { if (isVisible(el)) return el; }
      if (Date.now() - t0 > timeout) { for (const el of els) return el; return null; }
      await wait(70);
    }
  }
  function highlight(el) { if (lastHl) lastHl.classList.remove('mou-cmp-hl'); el.classList.add('mou-cmp-hl'); lastHl = el; }
  function unhighlight() { if (lastHl) { lastHl.classList.remove('mou-cmp-hl'); lastHl = null; } }
  async function guideSay(html) { placeNearPet(html); blip(); await typeInto(html); }

  async function runGuide(entry) {
    if (guiding || !entry) return; guiding = true; hideBubble();
    try {
      if (entry.page) await gotoPage(entry.page);
      for (const step of entry.steps) {
        if (tourAborted) break;
        if (step.open) { const o = document.querySelector(step.open); if (o) { try { o.click(); } catch (e) {} await wait(reduced ? 80 : 280); } }
        const el = await waitFor(step.sel, 1700);
        if (!el) { await guideSay('Hmm, je ne trouve pas ça ici 🤔 ça a peut-être changé de place.', { x: home().x - 150, y: home().y + 60 }); await wait(1300); continue; }
        // Défilement INSTANTANÉ (sinon la position bouge et le compagnon vise à côté), puis on mesure.
        try { el.scrollIntoView({ block: 'center', behavior: 'auto' }); } catch (e) {}
        await wait(320);
        const r = el.getBoundingClientRect();
        const tx = clamp(r.left + r.width / 2 - 27, 6, vw() - 60);
        let ty = r.top - 62, below = false; if (ty < safeTop() + 6) { ty = r.bottom + 10; below = true; }
        ty = clamp(ty, safeTop(), window.innerHeight - 64);
        await moveTo(tx, ty); highlight(el);
        await guideSay(step.say, { x: clamp(tx - 150, 8, vw() - 238), y: below ? ty + 58 : Math.max(safeTop() + 2, ty - 4) });
        await wait(1800); unhighlight();
      }
    } catch (e) { /* silencieux */ }
    finally { unhighlight(); await moveHome(); guiding = false; }
  }

  // ---------- visite guidée ----------
  const TOUR = ['publish', 'messages', 'notifications', 'companion'];
  let skipBtn;
  function showSkip() { if (skipBtn) return; skipBtn = document.createElement('button'); skipBtn.className = 'mou-cmp-skip'; skipBtn.textContent = 'Passer ▶'; skipBtn.onclick = () => { tourAborted = true; }; document.body.appendChild(skipBtn); }
  function hideSkip() { if (skipBtn) { skipBtn.remove(); skipBtn = null; } }
  async function runTour() {
    if (guiding) return; tourAborted = false; showSkip();
    await say('Bienvenue 👋 je te montre l’essentiel en quelques secondes !', 2600); await wait(1800);
    for (const id of TOUR) { if (tourAborted) break; const e = MAP().find(x => x.id === id); if (e) await runGuide(e); }
    hideSkip();
    if (!tourAborted) await say('Et voilà ! Touche-moi quand tu veux de l’aide 🐾', 4000);
    state.tourDone = true; save({ tourDone: true });
  }

  // ---------- « Je veux… » ----------
  function openLauncher() {
    if (document.querySelector('.mou-cmp-ov')) return;
    const ov = document.createElement('div'); ov.className = 'mou-cmp-ov';
    ov.innerHTML = '<div class="mou-cmp-launch"><div class="mou-cmp-lh"><b>Je veux… 🐾</b><button class="mou-cmp-x" aria-label="Fermer">×</button></div><input class="mou-cmp-search" placeholder="Rechercher (ex. couleur, uid, amis, hafatra…)"><div class="mou-cmp-list"></div></div>';
    document.body.appendChild(ov);
    const list = ov.querySelector('.mou-cmp-list'), search = ov.querySelector('.mou-cmp-search');
    const render = q => { q = (q || '').toLowerCase().trim(); const items = MAP().filter(e => !q || e.title.toLowerCase().includes(q) || e.keywords.some(k => k.includes(q))); list.innerHTML = items.map(e => '<button type="button" data-guide="' + e.id + '">' + esc(e.title) + '</button>').join('') || '<p class="mou-cmp-empty">Rien trouvé 🤔 essaie un autre mot.</p>'; };
    render('');
    search.addEventListener('input', () => render(search.value));
    ov.addEventListener('click', e => {
      if (e.target === ov || e.target.closest('.mou-cmp-x')) { ov.remove(); return; }
      const b = e.target.closest('[data-guide]'); if (b) { const e2 = MAP().find(x => x.id === b.dataset.guide); ov.remove(); if (e2) runGuide(e2); }
    });
    setTimeout(() => { try { search.focus(); } catch (e) {} }, 60);
  }

  // ---------- contrôles / choix du compagnon ----------
  function openControls() {
    if (document.querySelector('.mou-cmp-ov')) return;
    const ov = document.createElement('div'); ov.className = 'mou-cmp-ov';
    const grid = PETS().map(p => {
      const locked = (p.tier === 'prem' && !state.unlocks.premium) || (p.tier === 'lock' && !state.unlocks.fossa);
      const tag = p.tier === 'free' ? '<span class="mou-cmp-tag free">Gratuit</span>' : p.tier === 'prem' ? '<span class="mou-cmp-tag prem">Premium</span>' : '<span class="mou-cmp-tag lock">À débloquer</span>';
      return '<button type="button" class="mou-cmp-pet' + (state.companion === p.id ? ' sel' : '') + (locked ? ' locked' : '') + '" data-pet="' + p.id + '">' + tag + (locked ? '<span class="mou-cmp-lockico">🔒</span>' : '') + SVG(p.id, 62) + '<b>' + esc(p.name) + '</b><small>' + esc(p.desc) + '</small></button>';
    }).join('');
    const tg = (id, label, on) => '<label class="mou-cmp-tg"><span>' + label + '</span><input type="checkbox" data-tg="' + id + '"' + (on ? ' checked' : '') + '></label>';
    ov.innerHTML = '<div class="mou-cmp-ctrl"><div class="mou-cmp-lh"><b>Mon compagnon 🐾</b><button class="mou-cmp-x">×</button></div><div class="mou-cmp-grid">' + grid + '</div><div class="mou-cmp-prem-row" hidden><button type="button" class="mou-cmp-prembtn">✨ Passer Premium</button></div><div class="mou-cmp-toggles">'
      + tg('min', 'Réduire le compagnon', minimized)
      + tg('mute', 'Sourdine (plus de bulles)', state.muted)
      + tg('sound', 'Couper le son', !soundOn)
      + tg('hide', 'Cacher complètement', state.hidden)
      + '<button type="button" class="mou-cmp-replay" data-act="replay">↺ Revoir la visite guidée</button>'
      + '</div></div>';
    document.body.appendChild(ov);
    const premRow = ov.querySelector('.mou-cmp-prem-row');
    ov.addEventListener('click', e => {
      if (e.target === ov || e.target.closest('.mou-cmp-x')) { ov.remove(); return; }
      if (e.target.closest('.mou-cmp-prembtn')) { ov.remove(); openPremium(); return; }
      const petBtn = e.target.closest('[data-pet]');
      if (petBtn) {
        const id = petBtn.dataset.pet, p = PET(id);
        if (p.tier === 'prem' && !state.unlocks.premium) { tryPremium(id); premRow.hidden = false; toast('Essai de ' + p.name + ' pendant 10 s ✨'); return; }
        if (p.tier === 'lock' && !state.unlocks.fossa) { toast('Débloque le Fossa doré en gagnant ton 1er tournoi 🏆'); return; }
        choose(id); ov.querySelectorAll('.mou-cmp-pet').forEach(x => x.classList.toggle('sel', x === petBtn));
        return;
      }
      const act = e.target.closest('[data-act]'); if (act && act.dataset.act === 'replay') { ov.remove(); runTour(); return; }
    });
    ov.addEventListener('change', e => {
      const t = e.target.closest('[data-tg]'); if (!t) return; const on = t.checked;
      if (t.dataset.tg === 'min') { minimized = on; localStorage.setItem('mou_cmp_min', on ? '1' : '0'); pet.classList.toggle('mini', on); setPetSvg(state.companion); }
      else if (t.dataset.tg === 'mute') { state.muted = on; save({ companionMuted: on }); if (on) hideBubble(); }
      else if (t.dataset.tg === 'sound') { soundOn = !on; localStorage.setItem('mou_cmp_sound', soundOn ? '1' : '0'); }
      else if (t.dataset.tg === 'hide') { state.hidden = on; save({ companionHidden: on }); applyVisibility(); if (on) toast('Compagnon caché. Reviens par « 🐾 Mon compagnon ».'); }
    });
  }
  let tryTimer;
  function tryPremium(id) { const p = PET(id); setPetSvg(id); clearTimeout(tryTimer); say(p.name + ' en essai ✨ (10 s)', 3000); tryTimer = setTimeout(() => setPetSvg(state.companion), 10000); }
  async function choose(id) {
    const p = PET(id); if (!p) return;
    if (p.tier === 'prem' && !state.unlocks.premium) { openPremium(); return; }
    if (p.tier === 'lock' && !state.unlocks.fossa) { toast('Débloque le Fossa en gagnant ton 1er tournoi 🏆'); return; }
    try {
      const r = await fetch(API, { method: 'PATCH', headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }, body: JSON.stringify({ companion: id }) });
      if (!r.ok) { const d = await r.json().catch(() => ({})); toast(d.error || 'Changement impossible'); return; }
      state.companion = id; clearTimeout(tryTimer); setPetSvg(id); if (S()) S().companion = id;
      toast('Compagnon : ' + p.name + ' !'); greeted = false; lastSpoke = 0; saidKeys = [];
    } catch (e) { toast('Changement impossible (hors-ligne ?)'); }
  }
  function openPremium() {
    if (document.querySelector('.mou-cmp-ov')) document.querySelector('.mou-cmp-ov').remove();
    const ov = document.createElement('div'); ov.className = 'mou-cmp-ov';
    ov.innerHTML = '<div class="mou-cmp-prem"><div class="mou-cmp-lh"><b>HASH Premium ✨</b><button class="mou-cmp-x">×</button></div><h3>Débloque les compagnons Premium</h3><ul><li>🐂 Zébu et 👁 Aye-aye, compagnons exclusifs</li><li>🎨 Plus de personnalité et de phrases</li><li>💛 Soutiens HASH</li></ul><div class="mou-cmp-price"><div><b>5 000 Ar</b><span>par mois</span></div><div><b>50 000 Ar</b><span>par an</span></div></div><span class="mou-cmp-soon">💳 Paiement MVola / Orange / Airtel — Bientôt disponible</span></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('.mou-cmp-x')) ov.remove(); });
  }
  function toast(msg) {
    let t = document.getElementById('mouCmpToast'); if (!t) { t = document.createElement('div'); t.id = 'mouCmpToast'; t.className = 'mou-cmp-toast'; document.body.appendChild(t); }
    t.textContent = msg; requestAnimationFrame(() => t.style.opacity = '1'); clearTimeout(t._h); t._h = setTimeout(() => t.style.opacity = '0', 2600);
  }

  // ---------- bouton d'accès dans le profil ----------
  function injectProfileButton() {
    const prof = document.getElementById('playerProfile'); if (!prof || prof.querySelector('[data-companion-open]')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mou-cmp-openbtn'; b.setAttribute('data-companion-open', ''); b.innerHTML = '🐾 Mon compagnon';
    b.addEventListener('click', openControls); prof.insertBefore(b, prof.firstChild);
  }

  function applyVisibility() {
    // Visibilité basée sur le TOKEN (stable) et non sur MOU_SELF() qui peut être null le temps
    // du chargement du profil -> le compagnon apparaît tout de suite et ne clignote pas.
    const show = !!token() && !state.hidden;
    if (pet) pet.style.display = show ? '' : 'none';
    if (!show) hideBubble();
  }

  // ---------- synchro données ----------
  function syncState() {
    const s = S();
    if (s) {
      if (typeof s.companion === 'string') state.companion = s.companion;
      state.muted = !!s.companionMuted; state.hidden = !!s.companionHidden;
      state.tourDone = !!s.tourDone; state.premiumUntil = s.premiumUntil || '';
      state.unlocks = s.companionUnlocks || { premium: false, fossa: false };
      setPetSvg(state.companion);
    }
    applyVisibility(); injectProfileButton();
    if (s && !synced) {
      synced = true;
      if (!state.tourDone && !state.hidden) setTimeout(() => { if (!state.tourDone) runTour(); }, 2600);
    }
  }

  // ---------- coordination avec la fenêtre SYSTÈME ----------
  window.addEventListener('mou:sysnotif-open', () => {
    systemUntil = Date.now() + 90000; // le compagnon se tait ~1,5 min après une bulle système
    hideBubble(); // petite réaction : il se tait, pas de bulle
    if (pet && !reduced) { pet.classList.add('hop'); setTimeout(() => pet.classList.remove('hop'), 500); }
  });

  // ---------- init ----------
  function start() {
    if (started) return; started = true; styles(); build(); applyVisibility();
    syncState();
    // Apparition rapide : on vérifie souvent au démarrage jusqu'à ce que le profil soit chargé.
    let ticks = 0; const fast = setInterval(() => { syncState(); if (++ticks > 40 || (S() && synced)) clearInterval(fast); }, 700);
    setInterval(syncState, 20000);
    setInterval(() => speakTick(false), 60000);
    setTimeout(() => { if (!state.tourDone) return; speakTick(true); }, 5000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) injectProfileButton(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('mou:player-auth', () => { greeted = false; lastSpoke = 0; saidKeys = []; setTimeout(syncState, 400); });
  window.addEventListener('mou:app-ready', () => setTimeout(syncState, 400));
  window.MOU_COMPANION_OPEN = openControls; // pour un éventuel accès depuis les réglages
  window.MOU_GUIDE_RUN = runGuide;          // lance un guide par programme (tests / futur)
  window.__mouCmp = { state, moveTo, highlight, placeBubble, placeNearPet, typeInto, pet: () => pet, bubble: () => bubble };
})();
