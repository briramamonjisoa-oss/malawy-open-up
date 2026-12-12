// HASH — notifications SYSTÈME (fenêtre dorée animée, empilée, pilotée par
// l'historique des notifications). Reproduit design/hash-systeme-notif.html.
(() => {
  'use strict';
  const API = '/.netlify/functions';
  const token = () => localStorage.getItem('mou_player_token') || '';
  const auth = (json) => Object.assign({ Authorization: 'Bearer ' + token() }, json ? { 'Content-Type': 'application/json' } : {});
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Type d'après le préfixe de la clé (miroir de notifMeta côté serveur).
  function kindOf(key) {
    key = String(key || '');
    if (key.startsWith('friend-request:')) return 'request';
    if (key.startsWith('friend-accepted:')) return 'accepted';
    if (key.startsWith('message:')) return 'message';
    if (key.startsWith('guild-message:')) return 'guildmsg';
    if (key.startsWith('tournament:')) return 'tournament';
    if (key.startsWith('achievement:')) return 'achievement';
    if (key.startsWith('unblocked:')) return 'unblock';
    if (key.startsWith('incoming-call:')) return null; // ignoré
    if (key.startsWith('guild-')) return 'guild';
    return 'admin';
  }
  const LABEL = { request: 'NOUVELLE DEMANDE', accepted: 'DEMANDE ACCEPTÉE', message: 'NOUVEAU MESSAGE', guildmsg: 'MESSAGE DE GUILDE', tournament: 'TOURNOI', achievement: 'SUCCÈS DÉBLOQUÉ', unblock: 'DÉBLOCAGE', guild: 'GUILDE', admin: "MESSAGE DE L'ADMIN" };

  let wrap, stack, count = 0, typing = false;
  const queue = [], shown = new Set();
  const POS = [[0, -1.5], [-16, 1.5], [14, -1.5], [-10, 1.2], [12, -1.2]];

  function ensure() {
    if (wrap) return;
    const st = document.createElement('style');
    st.textContent = `
    .sysn-wrap{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;padding:24px 20px;overflow-y:auto;background:rgba(0,0,0,.55);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);opacity:0;pointer-events:none;transition:opacity .25s}
    .sysn-wrap.show{opacity:1;pointer-events:auto}
    .sysn-stack{display:flex;flex-direction:column;align-items:center;width:min(312px,84vw);margin:auto 0}
    .sysn{position:relative;width:100%;opacity:0;transform:translate(var(--x),18px) rotate(var(--r)) scale(.94);transition:opacity .3s,transform .4s cubic-bezier(.2,1.3,.4,1),filter .3s}
    .sysn.in{opacity:1;transform:translate(var(--x),0) rotate(var(--r))}
    .sysn+.sysn{margin-top:-14px}
    .sysn.back{filter:brightness(.88)}
    .sysn.out{opacity:0;transform:translate(calc(var(--x) + 60px),0) rotate(8deg) scale(.9)}
    .sysn-title{display:flex;justify-content:center;margin-bottom:6px;position:relative;z-index:1}
    .sysn-title span{padding:5px 18px;border:1px solid rgba(226,202,145,.75);border-radius:999px;background:rgba(8,8,8,.72);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);color:#e2ca91;font-weight:900;letter-spacing:.35em;font-size:11px;box-shadow:0 0 16px rgba(226,202,145,.25),inset 0 0 10px rgba(226,202,145,.12)}
    .sysn-box{position:relative;border:1px solid rgba(226,202,145,.6);border-radius:20px;background:rgba(6,6,6,.93);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);padding:24px 20px 18px;text-align:center;box-shadow:0 0 26px rgba(226,202,145,.16),inset 0 0 20px rgba(226,202,145,.08)}
    .sysn-box::before{content:"";position:absolute;inset:6px;border-radius:15px;border:1px solid rgba(226,202,145,.15);pointer-events:none}
    .sysn-x{position:absolute;top:9px;left:11px;width:26px;height:26px;border-radius:50%;border:1px solid rgba(226,202,145,.45);background:transparent;color:#e2ca91;font-size:13px;cursor:pointer;line-height:1;z-index:2}
    .sysn-kind{font-size:10px;letter-spacing:.2em;color:#928875;margin-bottom:8px}
    .sysn-msg{font-size:15px;line-height:1.5;color:#fff;min-height:1.5em;white-space:pre-wrap}
    .sysn-msg b{color:#e2ca91}
    .sysn-cur{display:inline-block;width:2px;height:1.05em;background:#e2ca91;margin-left:2px;vertical-align:-2px;animation:sysnblink .7s steps(1) infinite}
    @keyframes sysnblink{50%{opacity:0}}
    .sysn-line{height:1px;margin:12px auto 0;width:60%;background:linear-gradient(90deg,transparent,rgba(226,202,145,.6),transparent)}
    .sysn-actions{display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap}
    .sysn-actions button{padding:8px 15px;border-radius:12px;font-weight:700;font-size:12px;cursor:pointer}
    .sysn-actions .ok{border:0;background:linear-gradient(145deg,#e2ca91,#c9972e);color:#1a1206}
    .sysn-actions .no{border:1px solid rgba(226,202,145,.4);background:transparent;color:#e2ca91}
    .sysn-wait{opacity:0;transform:translateY(5px)}
    .sysn-kind,.sysn-line,.sysn-actions{transition:opacity .35s,transform .35s}
    @media (prefers-reduced-motion: reduce){.sysn,.sysn.in,.sysn.out{transition:none;transform:translate(var(--x),0) rotate(var(--r))}}`;
    document.head.appendChild(st);
    wrap = document.createElement('div'); wrap.className = 'sysn-wrap';
    stack = document.createElement('div'); stack.className = 'sysn-stack';
    wrap.appendChild(stack); document.body.appendChild(wrap);
  }

  function actionsFor(n) {
    const t = n.type;
    if (t === 'request') return [{ label: 'Accepter', cls: 'ok', run: () => accept(n) }, { label: 'Plus tard', cls: 'no' }];
    if (t === 'achievement' || t === 'admin' || t === 'unblock') return [{ label: 'OK', cls: 'ok' }];
    if (t === 'accepted') return [{ label: 'Voir le profil', cls: 'ok', run: () => nav(n.url) }];
    if (t === 'message' || t === 'guildmsg') return [{ label: 'Répondre', cls: 'ok', run: () => nav(n.url) }];
    return [{ label: 'Voir', cls: 'ok', run: () => nav(n.url) }];
  }
  function nav(url) {
    url = String(url || '/#home'); const id = url.replace(/^\/?#/, '') || 'home';
    const btn = document.querySelector('[data-tab="' + id + '"]');
    if (btn) { try { btn.click(); return; } catch (e) {} }
    try { location.hash = url.indexOf('#') === 0 ? url : '#' + id; } catch (e) {}
  }
  async function accept(n) {
    try {
      const me = (window.MOU_SELF && window.MOU_SELF()) || null, self = me && me.id;
      const conv = String(n.key || '').split(':')[1] || '';
      const sender = conv.split('_').find(x => x && x !== self) || '';
      const list = await fetch(API + '/friends?action=list', { headers: auth(), cache: 'no-store' }).then(r => r.json()).catch(() => ({}));
      const rels = (list.relations || []).filter(r => r.status === 'En attente' && r.direction === 'received');
      const rel = rels.find(r => sender && String(r.otherId) === String(sender)) || rels[0];
      if (rel) { await fetch(API + '/friends', { method: 'POST', headers: auth(true), body: JSON.stringify({ action: 'respond', relationId: rel.id, decision: 'Acceptée' }) }); if (window.MOU_FRIENDS_REFRESH) try { window.MOU_FRIENDS_REFRESH(); } catch (e) {} }
    } catch (e) {}
  }

  function build(n) {
    const el = document.createElement('div'); el.className = 'sysn';
    el.innerHTML = '<div class="sysn-title"><span>SYSTÈME</span></div><div class="sysn-box">'
      + '<button class="sysn-x" aria-label="Fermer">✕</button>'
      + '<div class="sysn-kind sysn-wait">' + esc(n.kind) + '</div><div class="sysn-msg"></div>'
      + '<div class="sysn-line sysn-wait"></div><div class="sysn-actions sysn-wait">'
      + actionsFor(n).map((b, i) => '<button data-i="' + i + '" class="' + b.cls + '">' + esc(b.label) + '</button>').join('') + '</div></div>';
    const acts = actionsFor(n);
    el.querySelector('.sysn-x').onclick = () => close(el);
    el.querySelectorAll('.sysn-actions button').forEach(b => b.onclick = () => { const a = acts[Number(b.dataset.i)]; if (a && a.run) { try { a.run(); } catch (e) {} } close(el); });
    // On peut cliquer la notification elle-même (pas seulement le bouton) pour aller vers l'élément concerné (profil, message, publication).
    const box = el.querySelector('.sysn-box');
    if (box) { box.style.cursor = 'pointer'; box.addEventListener('click', ev => { if (ev.target.closest('.sysn-x, .sysn-actions')) return; const a = acts.find(x => x && x.run); if (a) { try { a.run(); } catch (e) {} close(el); } }); }
    return el;
  }
  function close(el) {
    el._stop = true; el.classList.add('out');
    setTimeout(() => { el.remove(); const left = stack.querySelectorAll('.sysn'); if (left.length) left[left.length - 1].classList.remove('back'); else { count = 0; wrap.classList.remove('show'); } next(); }, 300);
  }
  function typeInto(el, text, done) {
    const msg = el.querySelector('.sysn-msg'), kind = el.querySelector('.sysn-kind'), line = el.querySelector('.sysn-line'), acts = el.querySelector('.sysn-actions');
    const finish = () => { kind.classList.remove('sysn-wait'); line.classList.remove('sysn-wait'); acts.classList.remove('sysn-wait'); done(); };
    if (reduce()) { msg.textContent = text; finish(); return; }
    const cur = document.createElement('span'); cur.className = 'sysn-cur'; msg.appendChild(cur);
    setTimeout(() => kind.classList.remove('sysn-wait'), 120);
    const chars = Array.from(text); let i = 0;
    function step() {
      if (el._stop) { finish(); return; }
      if (i >= chars.length) { cur.remove(); line.classList.remove('sysn-wait'); setTimeout(() => acts.classList.remove('sysn-wait'), 160); done(); return; }
      const ch = chars[i++]; msg.insertBefore(document.createTextNode(ch), cur);
      setTimeout(step, ch === ' ' ? 20 : 34 + Math.random() * 26);
    }
    setTimeout(step, 320);
  }
  function next() {
    if (typing || !queue.length) return;
    if (stack.querySelectorAll('.sysn').length >= 5) return; // max 5 affichées, reste en file
    typing = true; const n = queue.shift(); const el = build(n);
    // Prévient le COMPAGNON qu'une bulle SYSTÈME s'ouvre : il se tait et ne répètera pas cet événement.
    try { window.dispatchEvent(new CustomEvent('mou:sysnotif-open', { detail: { keys: [n.key || n.kind || ''] } })); } catch (e) {}
    const pos = POS[count % POS.length]; count++;
    el.style.setProperty('--x', pos[0] + 'px'); el.style.setProperty('--r', pos[1] + 'deg'); el.style.zIndex = count;
    stack.querySelectorAll('.sysn').forEach(o => o.classList.add('back'));
    stack.appendChild(el); wrap.classList.add('show');
    requestAnimationFrame(() => el.classList.add('in'));
    typeInto(el, n.message, () => { typing = false; setTimeout(next, 240); });
  }
  function enqueue(n) { ensure(); queue.push(n); next(); }

  async function markRead(id) { try { await fetch(API + '/notifications', { method: 'PATCH', headers: auth(true), body: JSON.stringify({ id }) }); } catch (e) {} }

  let polling = false;
  async function sync() {
    if (!token() || polling) return; polling = true;
    try {
      const data = await fetch(API + '/notifications', { headers: auth(), cache: 'no-store' }).then(r => r.json()).catch(() => ({}));
      const list = (data.notifications || []).filter(n => !n.readAt && kindOf(n.key));
      list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      const show = list.slice(0, 5), silence = list.slice(5);
      for (const n of show) {
        if (shown.has(n.id)) continue; shown.add(n.id);
        const type = kindOf(n.key);
        enqueue({ id: n.id, key: n.key, url: n.url, type, kind: LABEL[type] || 'SYSTÈME', message: n.message || n.title || '' });
        markRead(n.id);
      }
      for (const n of silence) { if (!shown.has(n.id)) { shown.add(n.id); markRead(n.id); } } // évite l'accumulation du backlog
    } catch (e) {} finally { polling = false; }
  }

  // --- Préférences de notification (modale) -------------------------------
  const PREF_LABELS = { requests: "Demandes d'ami", messages: 'Messages', tournaments: 'Tournois', guild: 'Guilde', achievements: 'Succès', unblocks: 'Déblocages' };
  async function openSettings() {
    let data = {}; try { data = await fetch(API + '/notifications?settings=1', { headers: auth(), cache: 'no-store' }).then(r => r.json()); } catch (e) {}
    const prefs = data.prefs || {};
    const bd = document.createElement('div'); bd.className = 'sysn-set-bd';
    bd.innerHTML = '<div class="sysn-set"><header><b>Notifications</b><button class="sysn-set-x" aria-label="Fermer">×</button></header>'
      + '<p>Choisis ce que tu veux recevoir. Les annonces de l\'administration restent toujours actives.</p>'
      + Object.keys(PREF_LABELS).map(k => '<label class="sysn-row"><span>' + PREF_LABELS[k] + '</span><input type="checkbox" data-pref="' + k + '"' + (prefs[k] === false ? '' : ' checked') + '></label>').join('')
      + '</div>';
    const style = document.getElementById('sysnSetStyle') || Object.assign(document.createElement('style'), { id: 'sysnSetStyle' });
    style.textContent = '.sysn-set-bd{position:fixed;inset:0;z-index:2147483620;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.7);backdrop-filter:blur(4px)}.sysn-set{width:min(380px,92vw);border:1px solid rgba(226,202,145,.4);border-radius:18px;background:linear-gradient(145deg,#15130c,#070707);color:#f3ead4;padding:18px}.sysn-set header{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}.sysn-set header b{color:#e2ca91;letter-spacing:.1em}.sysn-set-x{background:none;border:0;color:#e2ca91;font-size:22px;cursor:pointer}.sysn-set p{color:#a9a193;font-size:12px;margin:0 0 14px}.sysn-row{display:flex;justify-content:space-between;align-items:center;padding:11px 4px;border-top:1px solid rgba(255,255,255,.06);font-size:14px}.sysn-row input{width:40px;height:22px}';
    if (!style.parentNode) document.head.appendChild(style);
    const save = async () => { const prefsOut = {}; bd.querySelectorAll('[data-pref]').forEach(i => prefsOut[i.dataset.pref] = i.checked); try { await fetch(API + '/notifications', { method: 'POST', headers: auth(true), body: JSON.stringify({ action: 'set-prefs', prefs: prefsOut }) }); } catch (e) {} };
    bd.addEventListener('change', e => { if (e.target.matches('[data-pref]')) save(); });
    bd.addEventListener('click', e => { if (e.target === bd || e.target.closest('.sysn-set-x')) bd.remove(); });
    document.body.appendChild(bd);
  }
  window.MOU_OPEN_NOTIF_SETTINGS = openSettings;
  window.MOU_SYS_SYNC = sync;
  document.addEventListener('click', e => { if (e.target.closest('[data-notif-settings]')) { e.preventDefault(); openSettings(); } });

  // Rafale de synchro : capte une notif fraîchement créée (ex. message de
  // bienvenue juste après la création d'un compte) sans attendre le sondage.
  function burst() { sync(); setTimeout(sync, 2000); setTimeout(sync, 5000); }
  function start() {
    burst();
    setInterval(() => { if (!document.hidden) sync(); }, 7000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  window.addEventListener('focus', () => sync());
  window.addEventListener('pageshow', () => sync());
  window.addEventListener('mou:app-ready', () => sync());
  window.addEventListener('mou:player-auth', burst);
  window.addEventListener('mou:account-created', burst);
  window.addEventListener('mou:refresh-request', () => sync());
  window.MOU_SYS_BURST = burst;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
