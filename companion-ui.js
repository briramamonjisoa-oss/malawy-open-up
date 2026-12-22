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
  // Catalogue filtré par rôle : le compagnon ne guide jamais un Membre vers une
  // fonction réservée aux Joueurs (et inversement).
  const roleNow = () => (((window.MOU_SELF && window.MOU_SELF()) || {}).accountType === 'member') ? 'member' : 'player';
  const roleOk = e => !e.roles || e.roles.includes('both') || e.roles.includes(roleNow());
  const MAP = () => (window.MOU_GUIDE_MAP || []).filter(roleOk);
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const vw = () => window.innerWidth, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const save = async patch => { if (!token()) return; try { await fetch(API, { method: 'PATCH', headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }, body: JSON.stringify(patch) }); } catch (e) {} };
  // Icônes SVG (vraies icônes, pas d'emoji) pour les boutons du compagnon.
  const IC = {
    paw: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><circle cx="5.5" cy="12.5" r="2"/><circle cx="9.5" cy="7.5" r="2"/><circle cx="14.5" cy="7.5" r="2"/><circle cx="18.5" cy="12.5" r="2"/><path d="M12 12.5c-2.4 0-4.3 1.8-4.3 3.9 0 1.6 1.3 2.5 2.9 2.5.8 0 1-.3 1.4-.3s.6.3 1.4.3c1.6 0 2.9-.9 2.9-2.5 0-2.1-1.9-3.9-4.3-3.9Z"/></svg>',
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 3-9.5 18-2.3-7.2L2 11.5 21 3Z"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8 8 0 0 1 0 12"/></svg>',
    show: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m10 8 4 4-4 4"/></svg>'
  };

  const ASK_API = API.replace('player-account', 'companion-ask');
  let soundOn = localStorage.getItem('mou_cmp_sound') !== '0';
  let minimized = localStorage.getItem('mou_cmp_min') === '1';
  let autoTTS = localStorage.getItem('mou_cmp_tts') === '1';          // lire les réponses à voix haute (OFF par défaut)
  let bubbleColor = localStorage.getItem('mou_cmp_bubble') || '';     // couleur de la bulle (vide = crème par défaut)
  let homePos = (() => { try { return JSON.parse(localStorage.getItem('mou_cmp_pos') || 'null'); } catch (e) { return null; } })();
  const SWATCHES = ['', '#ffe3c2', '#ffdfe0', '#dff0d8', '#e6dcff', '#d7ecff', '#f6e2a8'];
  const state = { companion: 'maki', muted: false, hidden: false, tourDone: true, unlocks: { premium: false, fossa: false }, premiumUntil: '', welcome: '', welcomeOn: true };
  let root, pet, bubble, px = 0, py = 8, typing = false, guiding = false, tourAborted = false, greeted = false, lastSpoke = 0, systemUntil = 0, saidKeys = [], lastHl = null, started = false, synced = false;
  let mediaRec, chunks = [], micTimer, recStart = 0, ringRaf, ringEnd = 0;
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
#mouCmpBubble{position:fixed;z-index:90001;max-width:230px;background:var(--mou-bub-bg,linear-gradient(180deg,#fff7e6,#fdeecb));color:#4a3b1f;border:1px solid rgba(201,137,63,.45);border-radius:16px;padding:9px 12px;font:600 13.5px/1.35 Inter,Arial,sans-serif;box-shadow:0 8px 22px rgba(120,80,20,.22);opacity:0;transform:translateY(4px);transition:opacity .22s,transform .22s;pointer-events:none}
#mouCmpBubble.show{opacity:1;transform:none}
#mouCmpBubble b{color:#b5712a}
#mouCmpBubble:before{content:"";position:absolute;left:var(--ptr,22px);width:12px;height:12px;background:var(--mou-bub-solid,#fff7e6);transform:rotate(45deg)}
#mouCmpBubble.up:before{top:-7px;border-left:1px solid rgba(201,137,63,.45);border-top:1px solid rgba(201,137,63,.45)}
#mouCmpBubble.down:before{bottom:-7px;border-right:1px solid rgba(201,137,63,.45);border-bottom:1px solid rgba(201,137,63,.45)}
.mou-cmp-cur{display:inline-block;width:2px;height:1em;background:#b5712a;vertical-align:-2px;margin-left:1px;animation:mouCmpBl .7s steps(1) infinite}
@keyframes mouCmpBl{50%{opacity:0}}
.mou-cmp-hl{outline:3px solid #e6b24e !important;outline-offset:4px;border-radius:12px;box-shadow:0 0 0 6px rgba(230,178,78,.22) !important;transition:outline-color .2s}
.mou-cmp-skip{position:fixed;right:14px;top:calc(env(safe-area-inset-top,0) + 12px);z-index:90002;padding:8px 14px;border:0;border-radius:999px;background:#fff2d6;color:#7a5418;font:800 12px Inter,Arial,sans-serif;box-shadow:0 6px 16px rgba(120,80,20,.28);cursor:pointer}
.mou-cmp-ov{position:fixed;inset:0;z-index:140050;display:grid;place-items:end center;background:rgba(40,28,10,.45);padding:0 0 max(14px,env(safe-area-inset-bottom))}
.mou-cmp-ov.dark{background:rgba(2,2,4,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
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
.mou-cmp-toast{position:fixed;left:50%;bottom:92px;transform:translateX(-50%);z-index:140060;max-width:84%;padding:11px 16px;border-radius:13px;background:#fff7e6;color:#5a4620;border:1px solid rgba(201,137,63,.45);font:700 13px Inter,Arial;box-shadow:0 10px 30px rgba(120,80,20,.3);opacity:0;transition:opacity .2s;pointer-events:none;text-align:center}
#mouCmpPet.dragging{transition:none}
#mouCmpBubble.interactive{pointer-events:auto;max-height:55vh;overflow:auto}
.mou-cmp-ba{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}
.mou-cmp-ba button{display:inline-flex;align-items:center;gap:5px;border:1px solid rgba(201,137,63,.45);background:#fff3da;color:#7a5418;border-radius:999px;padding:6px 12px;font:800 12px Inter,Arial;cursor:pointer}
.mou-cmp-ba button svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.mou-cmp-askrow{display:flex;gap:7px;margin-bottom:10px}
.mou-cmp-ask{flex:1;min-width:0;box-sizing:border-box;padding:12px 14px;border:1px solid rgba(201,137,63,.4);border-radius:13px;background:#fffdf8;color:#4a3b1f;font:600 14px Inter,Arial;outline:none}
.mou-cmp-send,.mou-cmp-mic{flex:none;width:46px;display:grid;place-items:center;border:0;border-radius:13px;background:linear-gradient(135deg,#f3d58a,#d59a2e);color:#3a2706;cursor:pointer}
.mou-cmp-send svg,.mou-cmp-mic svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.mou-cmp-mic{position:relative;background:#fff2d6;color:#7a5418}
.mou-cmp-mic.rec{background:#ffd9c2}
.mou-cmp-mic.rec::after{content:"";position:absolute;inset:-6px;border-radius:50%;background:conic-gradient(#d56a2e calc(var(--p,100)*3.6deg),rgba(213,106,46,.18) 0);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 4px),#000 0);mask:radial-gradient(farthest-side,transparent calc(100% - 4px),#000 0);pointer-events:none}
.mou-cmp-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
.mou-cmp-chips button{border:1px solid rgba(201,137,63,.3);background:#fffdf8;color:#6b4a18;border-radius:999px;padding:7px 12px;font:700 12px Inter,Arial;cursor:pointer}
.mou-cmp-sub{font-size:12px;color:#9a7c45;margin:2px 2px 8px;font-weight:700}
.mou-cmp-swatches{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px}
.mou-cmp-sw{width:30px;height:30px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px rgba(201,137,63,.4);cursor:pointer;padding:0}
.mou-cmp-sw.sel{box-shadow:0 0 0 2px #d59a2e}
.mou-cmp-openbtn svg,.mou-cmp-lh b svg{width:16px;height:16px;vertical-align:-3px;margin-right:6px}
.mou-cmp-replywrap{padding:0 12px 6px}
.mou-cmp-reply-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(216,193,138,.4);background:rgba(216,193,138,.12);color:#e2ca91;border-radius:999px;padding:7px 12px;font:800 12px Inter,Arial;cursor:pointer}
.mou-cmp-reply-btn svg{width:14px;height:14px}
.mou-cmp-reply-sugg{display:flex;flex-direction:column;gap:6px;margin:0 0 7px}
.mou-cmp-reply-chip{text-align:left;border:1px solid rgba(216,193,138,.35);background:rgba(20,16,12,.9);color:#f3ead4;border-radius:12px;padding:9px 12px;font:600 13px Inter,Arial;cursor:pointer}
.mou-cmp-reply-load{color:#9a7c45;font:700 12px Inter,Arial}
.mou-cmp-plan{flex:1;text-align:center;padding:14px;border:1px solid rgba(201,137,63,.4);border-radius:14px;background:#fffdf8;cursor:pointer}
.mou-cmp-plan b{display:block;font-size:19px;color:#6b4a18}
/* Page Premium : design de l'app (noir transparent doré), différent des panneaux crème du compagnon */
.mou-cmp-prem{background:linear-gradient(160deg,rgba(22,20,15,.97),rgba(7,8,10,.99));backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid rgba(226,202,145,.4);color:#f3ead4;box-shadow:0 -12px 50px rgba(0,0,0,.6)}
.mou-cmp-prem .mou-cmp-lh b{color:#e2ca91}
.mou-cmp-prem .mou-cmp-x{background:rgba(226,202,145,.12);color:#e2ca91}
.mou-cmp-prem ul{color:#e8dfce}
.mou-cmp-prem p{color:#cbbf9f}
.mou-cmp-prem .mou-cmp-sub{color:#bcae8c}
.mou-cmp-prem .mou-cmp-plan{background:linear-gradient(160deg,rgba(226,202,145,.08),rgba(255,255,255,.02));border-color:rgba(226,202,145,.4);color:#f3ead4}
.mou-cmp-prem .mou-cmp-plan b{color:#e2ca91}
.mou-cmp-prem .mou-cmp-soon{background:rgba(226,202,145,.1);color:#e3c87d;border:1px solid rgba(226,202,145,.28)}
.mou-cmp-prem .mou-cmp-ask{background:rgba(8,8,10,.6);border-color:rgba(226,202,145,.3);color:#f3ead4}
.mou-cmp-prem .mou-cmp-ask::placeholder{color:#8a8372}
.mou-cmp-prem .mou-cmp-replay{background:linear-gradient(135deg,#e2ca91,#b9975b);border:0;color:#1a1206}
.mou-cmp-prem .mou-cmp-prembtn{background:linear-gradient(135deg,#e2ca91,#b9975b);color:#1a1206}
.mou-cmp-prem .mou-cmp-reply-chip{background:rgba(255,255,255,.05);border-color:rgba(226,202,145,.3);color:#e8dfce}
.mou-cmp-prem-body select.mou-cmp-ask{margin-bottom:4px}
.mou-cmp-conv{display:flex;flex-direction:column;gap:8px;max-height:46vh;overflow:auto;margin-bottom:10px;padding:2px}
.mou-cmp-cv{max-width:82%;padding:9px 12px;border-radius:14px;font:600 13.5px/1.4 Inter,Arial}
.mou-cmp-cv.me{align-self:flex-end;background:linear-gradient(135deg,#f3d58a,#e3c184);color:#2f2208}
.mou-cmp-cv.bot{align-self:flex-start;background:#fffdf8;border:1px solid rgba(201,137,63,.3);color:#4a3b1f}
.mou-cmp-cv .mou-cmp-ba{margin-top:7px}
.mou-cmp-clear{background:none;border:0;color:#9a7c45;font:700 12px Inter,Arial;cursor:pointer;text-decoration:underline;padding:4px}
.mou-cmp-opet{position:fixed;left:0;top:env(safe-area-inset-top,0);z-index:130600;width:54px;height:54px;transform:translate(0,8px);transition:transform .6s cubic-bezier(.45,-0.2,.3,1.3);pointer-events:none}
.mou-cmp-opet svg{width:100%;height:100%;display:block;filter:drop-shadow(0 5px 7px rgba(0,0,0,.35));animation:mouCmpBob 2.6s ease-in-out infinite}
@media(prefers-reduced-motion:reduce){.mou-cmp-opet svg{animation:none}}
.mou-cmp-obub{position:fixed;z-index:130601;max-width:240px;background:linear-gradient(180deg,#fff7e6,#fdeecb);color:#4a3b1f;border:1px solid rgba(201,137,63,.45);border-radius:16px;padding:9px 12px;font:600 13.5px/1.35 Inter,Arial;box-shadow:0 8px 22px rgba(120,80,20,.22);opacity:0;transition:opacity .22s;pointer-events:none}
.mou-cmp-obub.show{opacity:1}
.mou-cmp-obub:before{content:"";position:absolute;left:var(--optr,22px);top:-7px;width:12px;height:12px;background:#fff7e6;border-left:1px solid rgba(201,137,63,.45);border-top:1px solid rgba(201,137,63,.45);transform:rotate(45deg)}
.mou-cmp-oskip{position:fixed;right:14px;top:calc(env(safe-area-inset-top,0) + 12px);z-index:130602;padding:8px 14px;border:0;border-radius:999px;background:#fff2d6;color:#7a5418;font:800 12px Inter,Arial;cursor:pointer}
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
    applyBubbleColor();
    initDrag();
    // Boutons dans la bulle de réponse (Montre-moi / écouter / OK).
    bubble.addEventListener('click', e => {
      const b = e.target.closest('[data-ans]'); if (!b) return;
      const a = b.dataset.ans;
      if (a === 'close') { bubble.classList.remove('interactive'); hideBubble(); return; }
      if (a === 'guide') { const id = bubble._guide; bubble.classList.remove('interactive'); hideBubble(); const e2 = MAP().find(x => x.id === id); if (e2) runGuide(e2); return; }
      if (a === 'tts') { speakAloud(bubble._answer, b); return; }
    });
    window.addEventListener('resize', () => { if (!guiding) { const hh = home(); moveTo(hh.x, hh.y); } });
  }
  // Déplacement libre : glisser le compagnon où on veut (position mémorisée). Tap simple = ouvre le panneau.
  function initDrag() {
    let sx = 0, sy = 0, ox = 0, oy = 0, moved = false, active = false, pid = null;
    pet.addEventListener('pointerdown', e => {
      if (guiding) return; active = true; moved = false; sx = e.clientX; sy = e.clientY; ox = px; oy = py; pid = e.pointerId;
      try { pet.setPointerCapture(pid); } catch (_) {}
      pet.classList.add('dragging');
    });
    pet.addEventListener('pointermove', e => {
      if (!active) return; const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) > 6) moved = true;
      if (moved) { px = clamp(ox + dx, 6, vw() - 60); py = clamp(oy + dy, safeTop(), window.innerHeight - 60); pet.style.transform = 'translate(' + px + 'px,' + py + 'px)'; hideBubble(); }
    });
    const end = () => {
      if (!active) return; active = false; pet.classList.remove('dragging'); try { pet.releasePointerCapture(pid); } catch (_) {}
      if (moved) { homePos = { x: px, y: py }; try { localStorage.setItem('mou_cmp_pos', JSON.stringify(homePos)); } catch (_) {} }
      else if (!guiding) { blip(); openLauncher(); }
    };
    pet.addEventListener('pointerup', end); pet.addEventListener('pointercancel', end);
  }
  function applyBubbleColor() {
    if (!bubble) return;
    if (bubbleColor) { bubble.style.setProperty('--mou-bub-bg', bubbleColor); bubble.style.setProperty('--mou-bub-solid', bubbleColor); }
    else { bubble.style.removeProperty('--mou-bub-bg'); bubble.style.removeProperty('--mou-bub-solid'); }
  }
  function setPetSvg(id) { if (pet) pet.innerHTML = SVG(id, minimized ? 38 : 54); }
  function home() {
    if (homePos && isFinite(homePos.x) && isFinite(homePos.y)) return { x: clamp(homePos.x, 6, vw() - 60), y: clamp(homePos.y, safeTop(), window.innerHeight - 60) };
    return { x: clamp(vw() / 2 - 27, 6, vw() - 60), y: 8 };
  }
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

  // ---------- IA : questions texte + vocal ----------
  const CHIPS = ['Où je copie mon UID ?', 'Comment publier ?', 'Changer ma couleur', 'Ajouter un ami', 'Comment envoyer un message ?'];
  async function askApi(payload) {
    const r = await fetch(ASK_API, { method: 'POST', headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const err = new Error(d.error || 'err'); err.code = d.error; err.kind = d.kind; throw err; }
    return d;
  }
  function showThinking() { bubble.classList.remove('interactive'); clearTimeout(bubble._h); placeNearPet('…'); }
  async function showAnswer(answer, guideId) {
    answer = String(answer || '').trim() || 'Hmm 🤔';
    bubble.classList.add('interactive'); placeNearPet(answer); await typeInto(answer);
    bubble._guide = (guideId && MAP().some(e => e.id === guideId)) ? guideId : null; bubble._answer = answer;
    let btns = '<div class="mou-cmp-ba">';
    if (bubble._guide) btns += '<button type="button" data-ans="guide">' + IC.show + ' Montre-moi</button>';
    btns += '<button type="button" data-ans="tts" aria-label="Écouter">' + IC.speaker + '</button>';
    btns += '<button type="button" data-ans="close">OK</button></div>';
    bubble.insertAdjacentHTML('beforeend', btns);
    clearTimeout(bubble._h); bubble._h = setTimeout(() => { bubble.classList.remove('interactive'); hideBubble(); }, 20000);
    if (autoTTS) speakAloud(answer);
  }
  function handleAskError(e) {
    const c = e && e.code;
    if (c === 'tired') { toast('Je suis un peu fatigué 😴 réessaie plus tard, ou cherche par mots-clés.'); return; }
    if (c === 'limit-user') { toast('Tu as utilisé tes questions du jour. Passe Premium 💛'); setTimeout(openPremium, 800); return; }
    if (c === 'too-long') { toast('Message vocal trop long (20 s max).'); return; }
    if (c === 'too-heavy') { toast('Audio trop lourd, réessaie plus court.'); return; }
    toast('Oups, réessaie dans un instant 🤔');
  }
  // ---------- conversation persistante (le panneau EST un vrai chat) ----------
  let convEl = null;
  function appendCv(conv, cls, text) { const d = document.createElement('div'); d.className = 'mou-cmp-cv ' + cls; d.textContent = text; conv.appendChild(d); conv.scrollTop = conv.scrollHeight; return d; }
  function typeEl(el, conv, text) { return new Promise(res => { const toks = Array.from(String(text)); let k = 0, out = ''; (function st() { if (k >= toks.length) { el.textContent = out; res(); return; } out += toks[k++]; el.textContent = out; conv.scrollTop = conv.scrollHeight; setTimeout(st, reduced ? 0 : 20); })(); }); }
  function botActions(gid) { return '<div class="mou-cmp-ba">' + (gid ? '<button type="button" data-cv-guide="' + esc(gid) + '">' + IC.show + ' Montre-moi</button>' : '') + '<button type="button" data-cv-tts aria-label="Écouter">' + IC.speaker + '</button></div>'; }
  async function fillBot(bot, conv, answer, guideId) {
    await typeEl(bot, conv, String(answer || '').trim() || 'Hmm 🤔');
    bot.dataset.answer = answer || '';
    bot.insertAdjacentHTML('beforeend', botActions((guideId && MAP().some(x => x.id === guideId)) ? guideId : ''));
    conv.scrollTop = conv.scrollHeight;
  }
  async function loadHistory(conv, chips) {
    conv.innerHTML = '<div class="mou-cmp-empty">…</div>';
    let msgs = []; try { const d = await askApi({ mode: 'history' }); msgs = d.messages || []; } catch (e) {}
    conv.innerHTML = '';
    if (!msgs.length) { if (chips) chips.style.display = ''; conv.innerHTML = '<div class="mou-cmp-empty">Pose-moi une question 🐾</div>'; return; }
    if (chips) chips.style.display = 'none';
    msgs.forEach(m => { const d = appendCv(conv, m.role === 'assistant' ? 'bot' : 'me', m.text); if (m.role === 'assistant') { d.dataset.answer = m.text; d.insertAdjacentHTML('beforeend', botActions((m.guideId && MAP().some(x => x.id === m.guideId)) ? m.guideId : '')); } });
    conv.scrollTop = conv.scrollHeight;
  }
  async function clearHistory(conv, chips) { try { await askApi({ mode: 'clear' }); } catch (e) {} conv.innerHTML = '<div class="mou-cmp-empty">Historique effacé.</div>'; if (chips) chips.style.display = ''; }
  async function ask(text) {
    text = String(text || '').trim(); if (!text) return;
    if (!convEl) { openLauncher(); setTimeout(() => ask(text), 150); return; }
    const conv = convEl, chips = document.querySelector('.mou-cmp-chips'); if (chips) chips.style.display = 'none';
    const em = conv.querySelector('.mou-cmp-empty'); if (em) em.remove();
    appendCv(conv, 'me', text);
    const bot = appendCv(conv, 'bot', '…');
    try { const d = await askApi({ mode: 'ask', text }); await fillBot(bot, conv, d.answer, d.guideId); }
    catch (e) { bot.remove(); handleAskError(e); }
  }
  async function speakAloud(text, btn) {
    if (btn) { btn.dataset._t = btn.innerHTML; btn.textContent = '⏳'; }
    try { const d = await askApi({ mode: 'tts', text }); if (d && d.audio) { const a = new Audio('data:' + (d.mime || 'audio/mpeg') + ';base64,' + d.audio); a.play().catch(() => {}); } else toast('Lecture indisponible'); }
    catch (e) { toast('Lecture indisponible'); }
    if (btn) btn.innerHTML = btn.dataset._t || IC.speaker;
  }
  const blobToB64 = blob => new Promise(res => { const r = new FileReader(); r.onloadend = () => res(String(r.result).replace(/^data:[^,]*,/, '')); r.readAsDataURL(blob); });
  async function startMic(btn) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Micro indisponible sur cet appareil.'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunks = []; try { mediaRec = new MediaRecorder(stream); } catch (e) { mediaRec = new MediaRecorder(stream, { mimeType: 'audio/webm' }); }
      mediaRec.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
      mediaRec.onstop = () => { try { stream.getTracks().forEach(t => t.stop()); } catch (e) {} finishMic(); };
      mediaRec.start(); recStart = Date.now(); btn.classList.add('rec'); startRing(btn);
      micTimer = setTimeout(() => stopMic(btn), 20000); // arrêt auto 20 s
    } catch (e) { toast('Autorise le micro pour parler 🎙️'); }
  }
  function stopMic(btn) { clearTimeout(micTimer); stopRing(btn); if (btn) btn.classList.remove('rec'); if (mediaRec && mediaRec.state !== 'inactive') { try { mediaRec.stop(); } catch (e) {} } }
  async function finishMic() {
    const dur = (Date.now() - recStart) / 1000;
    if (dur < 0.4 || !chunks.length) { toast('Trop court 🙈 maintiens le micro pour parler.'); return; }
    const blob = new Blob(chunks, { type: (mediaRec && mediaRec.mimeType) || 'audio/webm' });
    const b64 = await blobToB64(blob);
    const conv = convEl; let userB = null, bot = null;
    if (conv) { const chips = document.querySelector('.mou-cmp-chips'); if (chips) chips.style.display = 'none'; const em = conv.querySelector('.mou-cmp-empty'); if (em) em.remove(); userB = appendCv(conv, 'me', '🎙️ …'); bot = appendCv(conv, 'bot', '…'); }
    try {
      const d = await askApi({ mode: 'voice', audio: b64, dur: Math.round(dur), mime: blob.type });
      if (userB) userB.textContent = d.transcript || '🎙️ (vocal)';
      if (bot && conv) await fillBot(bot, conv, d.answer, d.guideId); else await showAnswer(d.answer, d.guideId);
    }
    catch (e) { if (userB) userB.remove(); if (bot) bot.remove(); handleAskError(e); }
  }
  function startRing(btn) { ringEnd = Date.now() + 20000; (function tick() { if (!btn.classList.contains('rec')) return; const left = Math.max(0, ringEnd - Date.now()); btn.style.setProperty('--p', (left / 20000 * 100).toFixed(1)); if (left > 0) ringRaf = requestAnimationFrame(tick); })(); }
  function stopRing(btn) { cancelAnimationFrame(ringRaf); if (btn) btn.style.removeProperty('--p'); }

  // ---------- moteur de règles (quoi dire) ----------
  // Conseils selon le rôle : un Joueur entend parler de Free Fire / tournois / sensi /
  // guilde ; un Membre de social / amis / publications / anniversaires.
  const ROLE_TIPS = {
    player: ['Prêt pour un tournoi ? Jette un œil à l’onglet Tournois ⚔️', 'Pense à régler ton Sensi dans les Paramètres 🎯', 'Monte en rang avec ta guilde 🛡️', 'Publie ton meilleur moment Free Fire 🔥'],
    member: ['Ajoute une publication pour te présenter ✨', 'Trouve des membres de ta ville dans l’onglet Membres 🤝', 'Réagis aux publications de tes amis ❤️', 'Complète ta bio et tes centres d’intérêt 📝']
  };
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
    const isMember = s.accountType === 'member';
    if (!isMember && Array.isArray(s.tournamentSignups) && s.tournamentSignups.length) out.push({ key: 'tournoi', cat: 'tournamentSoon', prio: 2 });
    const roleTips = ROLE_TIPS[isMember ? 'member' : 'player'];
    roleTips.forEach((t, i) => out.push({ key: 'roletip-' + (isMember ? 'm' : 'p') + '-' + i, cat: 'idle', prio: 1, text: t }));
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
    if (!cands.length) { saidKeys = saidKeys.filter(k => !k.startsWith('idle-') && !k.startsWith('roletip-')); cands = candidates().filter(c => !saidKeys.includes(c.key)); }
    if (!cands.length) return;
    cands.sort((a, b) => b.prio - a.prio);
    const c = cands[0]; if (c.key === 'greet') greeted = true; saidKeys.push(c.key);
    lastSpoke = Date.now(); say(c.text || line(c.cat, c.idx), 4600);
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
    ov.innerHTML = '<div class="mou-cmp-launch">'
      + '<div class="mou-cmp-lh"><b>' + IC.paw + ' Compagnon</b><button class="mou-cmp-x" aria-label="Fermer">×</button></div>'
      + '<div class="mou-cmp-conv"></div>'
      + '<div class="mou-cmp-chips">' + CHIPS.map(c => '<button type="button" data-chip="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div>'
      + '<div class="mou-cmp-askrow"><input class="mou-cmp-ask" placeholder="Pose-moi une question…" maxlength="300"><button type="button" class="mou-cmp-send" aria-label="Envoyer">' + IC.send + '</button><button type="button" class="mou-cmp-mic" aria-label="Parler (appui long)">' + IC.mic + '</button></div>'
      + '<div class="mou-cmp-sub">Ou choisis une action :</div>'
      + '<input class="mou-cmp-search" placeholder="Rechercher (uid, amis, hafatra…)"><div class="mou-cmp-list"></div>'
      + '<div style="text-align:center;margin-top:10px"><button type="button" class="mou-cmp-clear">Effacer l’historique</button></div></div>';
    document.body.appendChild(ov);
    const conv = ov.querySelector('.mou-cmp-conv'), list = ov.querySelector('.mou-cmp-list'), search = ov.querySelector('.mou-cmp-search'), input = ov.querySelector('.mou-cmp-ask'), mic = ov.querySelector('.mou-cmp-mic'), chips = ov.querySelector('.mou-cmp-chips');
    convEl = conv;
    loadHistory(conv, chips);
    const render = q => { q = (q || '').toLowerCase().trim(); const items = MAP().filter(e => !q || e.title.toLowerCase().includes(q) || e.keywords.some(k => k.includes(q))); list.innerHTML = items.map(e => '<button type="button" data-guide="' + e.id + '">' + esc(e.title) + '</button>').join('') || '<p class="mou-cmp-empty">Rien trouvé 🤔 essaie un autre mot.</p>'; };
    render('');
    search.addEventListener('input', () => render(search.value));
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { ask(input.value); input.value = ''; } });
    // Micro : appui long pour parler, relâcher pour envoyer.
    mic.addEventListener('pointerdown', e => { e.preventDefault(); startMic(mic); });
    const micUp = () => stopMic(mic);
    mic.addEventListener('pointerup', micUp); mic.addEventListener('pointerleave', micUp); mic.addEventListener('pointercancel', micUp);
    // Clics dans la conversation (Montre-moi / écouter).
    conv.addEventListener('click', e => {
      const g = e.target.closest('[data-cv-guide]'); if (g) { const id = g.dataset.cvGuide; ov.remove(); convEl = null; const e2 = MAP().find(x => x.id === id); if (e2) runGuide(e2); return; }
      const t = e.target.closest('[data-cv-tts]'); if (t) { const b = t.closest('.mou-cmp-cv'); speakAloud((b && b.dataset.answer) || '', t); }
    });
    const openedAt = Date.now();
    ov.addEventListener('click', e => {
      // Ignore le clic « fantôme » qui suit le toucher d'ouverture (sinon le panneau se referme aussitôt).
      if (e.target === ov) { if (Date.now() - openedAt < 400) return; ov.remove(); convEl = null; return; }
      if (e.target.closest('.mou-cmp-x')) { ov.remove(); convEl = null; return; }
      if (e.target.closest('.mou-cmp-send')) { ask(input.value); input.value = ''; return; }
      if (e.target.closest('.mou-cmp-clear')) { clearHistory(conv, chips); return; }
      const chip = e.target.closest('[data-chip]'); if (chip) { ask(chip.dataset.chip); return; }
      const b = e.target.closest('[data-guide]'); if (b) { const e2 = MAP().find(x => x.id === b.dataset.guide); ov.remove(); convEl = null; if (e2) runGuide(e2); }
    });
    setTimeout(() => { try { input.focus(); } catch (e) {} }, 60);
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
    const swatches = '<div class="mou-cmp-sub">Couleur de la bulle du compagnon</div><div class="mou-cmp-swatches">' + SWATCHES.map(c => '<button type="button" class="mou-cmp-sw' + (bubbleColor === c ? ' sel' : '') + '" data-sw="' + c + '" style="background:' + (c || '#fff7e6') + '" aria-label="Couleur"></button>').join('') + '</div>';
    const welcomeBlock = '<div class="mou-cmp-sub">Accueil des visiteurs sur ton profil (120 car. max)</div><input class="mou-cmp-ask" data-welcome maxlength="120" placeholder="Bienvenue dans mon profil !" value="' + esc(state.welcome || '') + '">';
    ov.innerHTML = '<div class="mou-cmp-ctrl"><div class="mou-cmp-lh"><b>' + IC.paw + ' Mon compagnon</b><button class="mou-cmp-x">×</button></div><div class="mou-cmp-grid">' + grid + '</div><div class="mou-cmp-prem-row" hidden><button type="button" class="mou-cmp-prembtn">✨ Passer Premium</button></div>' + swatches + welcomeBlock + '<div class="mou-cmp-toggles">'
      + tg('min', 'Réduire le compagnon', minimized)
      + tg('mute', 'Sourdine (plus de bulles)', state.muted)
      + tg('sound', 'Couper le son', !soundOn)
      + tg('tts', 'Lire les réponses à voix haute', autoTTS)
      + tg('welcome', 'Accueillir les visiteurs de mon profil', state.welcomeOn)
      + tg('hide', 'Cacher complètement', state.hidden)
      + '<button type="button" class="mou-cmp-replay" data-act="replay">↺ Revoir la visite guidée</button>'
      + '</div></div>';
    document.body.appendChild(ov);
    const premRow = ov.querySelector('.mou-cmp-prem-row');
    ov.addEventListener('click', e => {
      // À la fermeture : on annule l'aperçu Premium et on revient AU COMPAGNON RÉEL (gratuit).
      if (e.target === ov || e.target.closest('.mou-cmp-x')) { clearTimeout(tryTimer); setPetSvg(state.companion); ov.remove(); return; }
      if (e.target.closest('.mou-cmp-prembtn')) { clearTimeout(tryTimer); setPetSvg(state.companion); ov.remove(); openPremium(); return; }
      const sw = e.target.closest('[data-sw]');
      if (sw) { bubbleColor = sw.dataset.sw; try { localStorage.setItem('mou_cmp_bubble', bubbleColor); } catch (_) {} applyBubbleColor(); ov.querySelectorAll('.mou-cmp-sw').forEach(x => x.classList.toggle('sel', x === sw)); say('Voilà ma nouvelle bulle 🎨', 2500); return; }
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
      const wi = e.target.closest('[data-welcome]'); if (wi) { state.welcome = wi.value.slice(0, 120); save({ companionWelcome: state.welcome }); toast('✓ Message d’accueil enregistré'); return; }
      const t = e.target.closest('[data-tg]'); if (!t) return; const on = t.checked;
      if (t.dataset.tg === 'min') { minimized = on; localStorage.setItem('mou_cmp_min', on ? '1' : '0'); pet.classList.toggle('mini', on); setPetSvg(state.companion); }
      else if (t.dataset.tg === 'mute') { state.muted = on; save({ companionMuted: on }); if (on) hideBubble(); }
      else if (t.dataset.tg === 'sound') { soundOn = !on; localStorage.setItem('mou_cmp_sound', soundOn ? '1' : '0'); }
      else if (t.dataset.tg === 'tts') { autoTTS = on; localStorage.setItem('mou_cmp_tts', on ? '1' : '0'); }
      else if (t.dataset.tg === 'welcome') { state.welcomeOn = on; save({ companionWelcomeOn: on }); }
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
  // ---------- PAGE PREMIUM CENTRALE (tous les « Passer Premium » l'ouvrent) ----------
  const PREM_API = API.replace('player-account', 'premium');
  async function premApi(payload) {
    const r = await fetch(PREM_API, { method: 'POST', headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const d = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(d.error || 'err'); e.code = d.error; throw e; } return d;
  }
  function openPremium() {
    const ex = document.querySelector('.mou-cmp-ov'); if (ex) ex.remove();
    const ov = document.createElement('div'); ov.className = 'mou-cmp-ov dark';
    ov.innerHTML = '<div class="mou-cmp-prem"><div class="mou-cmp-lh"><b>HASH Premium ✨</b><button class="mou-cmp-x">×</button></div><div class="mou-cmp-prem-body">Chargement…</div></div>';
    document.body.appendChild(ov);
    const openedAt = Date.now();
    ov.addEventListener('click', e => { if (e.target === ov) { if (Date.now() - openedAt < 400) return; ov.remove(); return; } if (e.target.closest('.mou-cmp-x')) ov.remove(); });
    renderPremHome(ov.querySelector('.mou-cmp-prem-body'));
  }
  async function renderPremHome(body) {
    let st = {}; try { st = await premApi({ action: 'status' }); } catch (e) {}
    body.innerHTML =
      (st.premiumActive ? '<div class="mou-cmp-soon">✨ Premium actif jusqu’au ' + new Date(st.premiumUntil).toLocaleDateString('fr-FR') + '</div>' : '')
      + '<ul><li>Compagnons rares (Zébu, Aye-aye)</li><li>Plus de questions à l’IA + vocales</li><li>Sensi Premium mobile + PC</li><li>Badge doré</li></ul>'
      + '<div class="mou-cmp-price"><button type="button" class="mou-cmp-plan" data-plan="month"><b>5 000 Ar</b><span>par mois</span></button><button type="button" class="mou-cmp-plan" data-plan="year"><b>50 000 Ar</b><span>par an</span></button></div>';
    body.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => renderPremPay(body, b.dataset.plan, st));
  }
  function renderPremPay(body, plan, st) {
    const price = plan === 'year' ? '50 000' : '5 000';
    body.innerHTML =
      '<p style="color:#6b4a18;font-weight:800">Formule : ' + (plan === 'year' ? 'Annuel (50 000 Ar)' : 'Mensuel (5 000 Ar)') + '</p>'
      + '<div class="mou-cmp-soon" style="text-align:left">1) Paie <b>' + price + ' Ar</b> sur :<br>MVola <b>' + (st.mvola || '034 03 266 26') + '</b><br>Orange Money <b>' + (st.orange || '037 73 491 08') + '</b><br>2) Puis saisis les infos ci-dessous.</div>'
      + '<label class="mou-cmp-sub">Moyen de paiement</label><select class="mou-cmp-ask" data-f="method"><option value="MVola">MVola</option><option value="Orange">Orange Money</option></select>'
      + '<label class="mou-cmp-sub">Ton numéro payeur</label><input class="mou-cmp-ask" data-f="payer" inputmode="tel" placeholder="03X XX XXX XX">'
      + '<label class="mou-cmp-sub">Référence de la transaction</label><input class="mou-cmp-ask" data-f="ref" placeholder="Ex. 123ABC456">'
      + '<div class="mou-cmp-ba" style="margin-top:12px"><button type="button" class="mou-cmp-prembtn" style="width:auto" data-send-pay>J’ai payé, envoyer</button><button type="button" class="mou-cmp-reply-chip" data-back>‹ Retour</button></div><div class="mou-cmp-paymsg" style="margin-top:8px;color:#8a6410;font-weight:700"></div>';
    body.querySelector('[data-back]').onclick = () => renderPremHome(body);
    const msg = body.querySelector('.mou-cmp-paymsg');
    body.querySelector('[data-send-pay]').onclick = async () => {
      const method = body.querySelector('[data-f=method]').value, payer = body.querySelector('[data-f=payer]').value.trim(), ref = body.querySelector('[data-f=ref]').value.trim();
      if (!payer || !ref) { msg.textContent = 'Remplis ton numéro et la référence.'; return; }
      try { await premApi({ action: 'submit', plan, method, payerNumber: payer, reference: ref, amount: plan === 'year' ? 50000 : 5000 }); body.innerHTML = '<div class="mou-cmp-soon">✅ Paiement envoyé ! En attente de validation. Tu recevras une notification dès l’activation.</div>'; }
      catch (e) { msg.textContent = e.code === 'reference-used' ? 'Cette référence a déjà été utilisée.' : 'Envoi impossible, réessaie.'; }
    };
  }
  function toast(msg) {
    let t = document.getElementById('mouCmpToast'); if (!t) { t = document.createElement('div'); t.id = 'mouCmpToast'; t.className = 'mou-cmp-toast'; document.body.appendChild(t); }
    t.textContent = msg; requestAnimationFrame(() => t.style.opacity = '1'); clearTimeout(t._h); t._h = setTimeout(() => t.style.opacity = '0', 2600);
  }

  // ---------- « Aide-moi à répondre » dans une conversation (vie privée : seul le dernier message reçu) ----------
  function injectReplyButton() {
    const chat = document.getElementById('mouChatActive'); if (!chat || chat.querySelector('[data-cmp-reply]')) return;
    const form = document.getElementById('mouChatForm'); if (!form || !form.parentNode) return;
    const wrap = document.createElement('div'); wrap.className = 'mou-cmp-replywrap';
    wrap.innerHTML = '<div class="mou-cmp-reply-sugg" hidden></div><button type="button" data-cmp-reply class="mou-cmp-reply-btn">' + IC.paw + ' Aide-moi à répondre</button>';
    form.parentNode.insertBefore(wrap, form);
    const sugg = wrap.querySelector('.mou-cmp-reply-sugg');
    wrap.querySelector('[data-cmp-reply]').addEventListener('click', async () => {
      const bubbles = [...document.querySelectorAll('#mouChatMessages .mou-chat-bubble:not(.mine)')];
      const last = bubbles.length ? bubbles[bubbles.length - 1].textContent.trim() : '';
      if (!last) { toast('Aucun message reçu à traiter.'); return; }
      sugg.hidden = false; sugg.innerHTML = '<span class="mou-cmp-reply-load">…</span>';
      try {
        const d = await askApi({ mode: 'reply', lastMessage: last });
        const arr = d.suggestions || [];
        sugg.innerHTML = arr.length ? arr.map(s => '<button type="button" class="mou-cmp-reply-chip">' + esc(s) + '</button>').join('') : '<span class="mou-cmp-reply-load">Pas d’idée 🤔</span>';
      } catch (e) { sugg.hidden = true; handleAskError(e); }
    });
    sugg.addEventListener('click', e => {
      const c = e.target.closest('.mou-cmp-reply-chip'); if (!c) return;
      const input = document.getElementById('mouChatInput'); if (input) { input.value = c.textContent; input.dispatchEvent(new Event('input', { bubbles: true })); input.focus(); }
      sugg.hidden = true;
    });
  }

  // ---------- bouton d'accès dans le profil ----------
  function injectProfileButton() {
    const prof = document.getElementById('playerProfile'); if (!prof || prof.querySelector('[data-companion-open]')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mou-cmp-openbtn'; b.setAttribute('data-companion-open', ''); b.innerHTML = IC.paw + ' Mon compagnon';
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
      state.welcome = s.companionWelcome || ''; state.welcomeOn = s.companionWelcomeOn !== false;
      setPetSvg(state.companion);
    }
    applyVisibility(); injectProfileButton(); injectReplyButton();
    if (s && !synced) {
      synced = true;
      if (!state.tourDone && !state.hidden) setTimeout(() => { if (!state.tourDone) runTour(); }, 2600);
    }
  }

  // ---------- 1. Accueil du compagnon du PROPRIÉTAIRE sur un profil visité ----------
  let ownerPet = null, ownerBubble = null, ownerActive = false, ownerSkip = false, ownerX = 0, ownerY = 8;
  function makeOwnerEls() {
    if (ownerPet) return;
    ownerPet = document.createElement('div'); ownerPet.className = 'mou-cmp-opet'; ownerPet.style.display = 'none';
    ownerBubble = document.createElement('div'); ownerBubble.className = 'mou-cmp-obub';
    document.body.appendChild(ownerPet); document.body.appendChild(ownerBubble);
  }
  function ownerPlace(html) {
    const w = Math.min(240, vw() - 24); ownerBubble.style.width = w + 'px'; ownerBubble.innerHTML = html; ownerBubble.classList.add('show');
    const top = ownerY + 54 + 8, cx = ownerX + 27, left = clamp(cx - w / 2, 8, Math.max(8, vw() - 8 - w));
    ownerBubble.style.left = left + 'px'; ownerBubble.style.top = top + 'px'; ownerBubble.style.setProperty('--optr', clamp(cx - left - 6, 14, w - 20) + 'px');
  }
  function ownerType(html) { return new Promise(res => { ownerPlace(''); const toks = html.match(/<[^>]+>|[^<]/gu) || []; let k = 0, out = ''; (function st() { if (k >= toks.length) { ownerBubble.innerHTML = out; res(); return; } out += toks[k++]; ownerBubble.innerHTML = out + '<span class="mou-cmp-cur"></span>'; setTimeout(st, reduced ? 0 : 26); })(); }); }
  function ownerMove(x, y) { return new Promise(res => { ownerX = x; ownerY = y; ownerPet.style.transform = 'translate(' + x + 'px,' + y + 'px)'; setTimeout(res, reduced ? 0 : 620); }); }
  async function ownerMiniTour(player) {
    const steps = [
      { sel: '#mppPostsHost', say: 'Voici ses publications 📸' },
      { sel: '[data-mpp-add],[data-mpp-confirm],[data-mpp-msg]', say: 'Tu peux l’ajouter ou lui écrire ici ✉️' }
    ];
    const skip = document.createElement('button'); skip.className = 'mou-cmp-oskip'; skip.textContent = 'Passer ▶'; skip.onclick = () => { ownerSkip = true; }; document.body.appendChild(skip);
    for (const s of steps) {
      if (ownerSkip) break;
      const el = await waitFor(s.sel, 1400); if (!el) continue;
      try { el.scrollIntoView({ block: 'center', behavior: 'auto' }); } catch (e) {} await wait(260);
      const r = el.getBoundingClientRect(); const tx = clamp(r.left + r.width / 2 - 27, 6, vw() - 60), ty = clamp(r.top - 62, safeTop(), window.innerHeight - 64);
      ownerBubble.classList.remove('show'); await ownerMove(tx, ty); highlight(el); await ownerType(s.say); await wait(1700); unhighlight();
    }
    skip.remove();
  }
  async function ownerWelcome(player) {
    if (ownerActive || !player) return; ownerActive = true; ownerSkip = false;
    makeOwnerEls();
    ownerPet.innerHTML = SVG(['maki', 'cameleon', 'tortue', 'zebu', 'ayeaye', 'fossa'].includes(player.companion) ? player.companion : 'maki', 54);
    if (pet) { pet.classList.add('mini'); hideBubble(); } // compagnon du visiteur en retrait
    const hx = clamp(vw() / 2 - 27, 6, vw() - 60); ownerX = hx; ownerY = safeTop();
    ownerPet.style.display = ''; ownerPet.style.transform = 'translate(' + hx + 'px,' + safeTop() + 'px)';
    const name = player.pseudo || 'ce joueur';
    const welcome = (player.companionWelcome && String(player.companionWelcome).slice(0, 120)) || ('Bienvenue dans le profil de ' + name + ' !');
    await ownerType(esc(welcome)); await wait(2600);
    const key = 'mou_cmp_welcomed_' + (player.id || name); // mini-visite une seule fois par profil+visiteur
    if (!localStorage.getItem(key)) { localStorage.setItem(key, '1'); await ownerMiniTour(player); }
    if (ownerActive && ownerBubble) ownerBubble.classList.remove('show');
  }
  function ownerEnd() {
    ownerActive = false; ownerSkip = true;
    if (ownerPet) ownerPet.style.display = 'none';
    if (ownerBubble) ownerBubble.classList.remove('show');
    document.querySelector('.mou-cmp-oskip')?.remove();
    unhighlight();
    if (pet) pet.classList.toggle('mini', minimized);
  }
  window.addEventListener('mou:profile-open', e => {
    const player = e && e.detail && e.detail.player; if (!player) return;
    const self = S(); if (self && (self.id === player.id || (self.pseudo && player.pseudo && String(self.pseudo).toLowerCase() === String(player.pseudo).toLowerCase()))) return;
    if (player.companionWelcomeOn === false || state.hidden) return;
    setTimeout(() => ownerWelcome(player), 500);
  });
  window.addEventListener('mou:profile-close', ownerEnd);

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
  window.MOU_OPEN_PREMIUM = openPremium;    // tous les « Passer Premium » de l'app
  window.MOU_GUIDE_RUN = runGuide;          // lance un guide par programme (tests / futur)
  window.__mouCmp = { state, moveTo, highlight, placeBubble, placeNearPet, typeInto, showAnswer, pet: () => pet, bubble: () => bubble };
})();
