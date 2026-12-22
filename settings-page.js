// HASH — Vraie page Paramètres (plein écran, style natif).
// Remplace l'ancien menu déroulant #settingsMenu (conservé caché pour ses handlers hérités) :
//  • en-tête « Paramètres » + flèche retour (intégré au retour Android) ;
//  • carte compte en haut (photo, pseudo, type) -> ouvre le profil ;
//  • groupes de lignes fines (icône, titre, valeur/desc, chevron › ou interrupteur) ;
//  • chaque « › » ouvre une SOUS-PAGE (même overlay, retour) : Photo, Couverture, Nom, PIN.
// Expose : MOU_SETTINGS_OPEN(), MOU_SETTINGS_ACTIVE, MOU_SETTINGS_BACK(), MOU_SETTINGS_REFRESH().
(() => {
  'use strict';
  if (window.__MOU_SETTINGS_PAGE__) return;
  window.__MOU_SETTINGS_PAGE__ = true;

  const API = /^(localhost|127\.0\.0\.1|\[::1\]?)$/.test(location.hostname) ? '' : 'https://malawy-open-up.briramamonjisoa.workers.dev';
  const PLAYER_ACCOUNT = API + '/.netlify/functions/player-account';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const token = () => localStorage.getItem('mou_player_token') || '';
  const self = () => { try { return (window.MOU_SELF && window.MOU_SELF()) || null; } catch (e) { return null; } };
  const isMember = () => { const s = self(); return !!(s && s.accountType === 'member'); };

  const IC = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    photo: '<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 7l1.5-2.5h5L16 7"/>',
    cover: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 16 5-4 4 3 3-4 6 5"/><circle cx="9" cy="9" r="1.4"/>',
    name: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="12" r="2.2"/><path d="M13 10h5M13 14h3"/>',
    companion: '<circle cx="5.5" cy="12" r="1.6"/><circle cx="9.5" cy="8" r="1.6"/><circle cx="14.5" cy="8" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/><path d="M12 12c-2.2 0-4 1.8-4 3.6S9.3 19 12 19s4-1.6 4-3.4S14.2 12 12 12z"/>',
    sensi: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>',
    theme: '<circle cx="12" cy="12" r="4"/><path d="M12 3v1M12 20v1M3 12h1M20 12h1M5.6 5.6l.7.7M17.7 17.7l.7.7M18.4 5.6l-.7.7M6.3 17.7l-.7.7"/>',
    accent: '<circle cx="12" cy="12" r="4"/><path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-4-4 4 4 0 0 1-4-4 2 2 0 0 0-2-2z"/>',
    bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    blocked: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
    presence: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 20 3M17 6l2 2M14 9l2 2"/>'
  };
  const svg = (name, cls) => '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (IC[name] || '') + '</svg>';

  function injectStyle() {
    if ($('#mouSettingsStyle')) return;
    const s = document.createElement('style');
    s.id = 'mouSettingsStyle';
    s.textContent = `
    #settingsMenu{display:none!important}
    .mset-ov{position:fixed;inset:0;z-index:120450;display:none;flex-direction:column;background:radial-gradient(ellipse at 50% 0%,#16130c 0%,#050506 55%);color:#f3ead4;font-family:Inter,Arial,sans-serif}
    .mset-ov.open{display:flex}
    .mset-top{display:flex;align-items:center;gap:8px;padding:calc(13px + env(safe-area-inset-top)) 14px 10px;border-bottom:1px solid rgba(216,189,122,.14)}
    .mset-back{width:40px;height:40px;min-width:40px;border-radius:12px;border:1px solid #51452f;background:transparent;color:var(--gold,#d8bd7a);display:grid;place-items:center;cursor:pointer}
    .mset-back svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    .mset-title{flex:1;font-weight:900;font-size:18px;color:#fff}
    .mset-views{position:relative;flex:1;overflow:hidden}
    .mset-view{position:absolute;inset:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 14px calc(30px + env(safe-area-inset-bottom));transform:translateX(100%);opacity:0;transition:transform .34s cubic-bezier(.2,.8,.2,1),opacity .24s;pointer-events:none}
    .mset-view.cur{transform:none;opacity:1;pointer-events:auto}
    .mset-view.past{transform:translateX(-26%);opacity:0}
    .mset-acct{display:flex;align-items:center;gap:13px;width:100%;padding:14px;border-radius:18px;border:1px solid rgba(216,189,122,.22);background:rgba(255,255,255,.035);color:inherit;cursor:pointer;margin-bottom:18px;text-align:left}
    .mset-acct .av{width:56px;height:56px;min-width:56px;border-radius:50%;overflow:hidden;background:#17140d;display:grid;place-items:center;color:var(--gold,#d8bd7a);font-weight:900;font-size:22px}
    .mset-acct .av img{width:100%;height:100%;object-fit:cover}
    .mset-acct b{display:block;color:#fff;font-size:17px}
    .mset-acct small{color:#9d957f;font-size:13px}
    .mset-acct .chev{margin-left:auto;width:20px;height:20px;fill:none;stroke:#9d957f;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    .mset-grp{font-size:11px;letter-spacing:.13em;color:#8f8775;font-weight:800;margin:20px 4px 8px}
    .mset-grp:first-of-type{margin-top:0}
    .mset-list{border-radius:16px;overflow:hidden;border:1px solid rgba(216,189,122,.16);background:rgba(20,18,14,.5)}
    .mset-row{display:flex;align-items:center;gap:13px;width:100%;padding:14px 14px;background:transparent;border:0;border-bottom:1px solid rgba(216,189,122,.1);color:#f3ead4;font-size:15px;font-weight:600;cursor:pointer;text-align:left}
    .mset-row:last-child{border-bottom:0}
    .mset-row .ic{width:34px;height:34px;min-width:34px;border-radius:10px;display:grid;place-items:center;background:rgba(216,189,122,.12)}
    .mset-row .ic svg{width:19px;height:19px;fill:none;stroke:var(--gold,#d8bd7a);stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
    .mset-row .lbl{flex:1;min-width:0}
    .mset-row .lbl small{display:block;color:#9d957f;font-size:12px;font-weight:500;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .mset-row .val{color:#9d957f;font-size:13px;margin-left:auto}
    .mset-row .chev{width:18px;height:18px;min-width:18px;fill:none;stroke:#8f8775;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    .mset-row.danger{color:#ff8080}.mset-row.danger .ic{background:rgba(255,120,120,.14)}.mset-row.danger .ic svg{stroke:#ff8080}
    .mset-sw{position:relative;width:46px;height:28px;min-width:46px;border-radius:999px;background:#3a342a;transition:.2s;margin-left:auto}
    .mset-sw::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:.2s}
    .mset-sw.on{background:linear-gradient(145deg,var(--gold,#d8bd7a),var(--gold2,#c9972e))}.mset-sw.on::after{transform:translateX(18px)}
    .mset-seg{display:flex;gap:7px;margin-left:auto}
    .mset-seg button{min-height:40px;padding:10px 12px;border-radius:10px;border:1px solid #51452f;background:#121214;color:#ddd;font:700 12px Inter,Arial;cursor:pointer}
    .mset-seg button.on{border-color:var(--gold,#d8bd7a);color:#1a1206;background:linear-gradient(145deg,var(--gold,#d8bd7a),var(--gold2,#c9972e))}
    .mset-sub h2{margin:4px 0 4px;font-size:21px;color:#fff}
    .mset-sub p.hint{color:#9d957f;font-size:13.5px;line-height:1.5;margin:0 0 16px}
    .mset-sub label{display:block;font-size:11px;letter-spacing:.11em;color:#a99f87;margin:14px 0 6px;font-weight:800}
    .mset-sub input[type=text],.mset-sub input[type=password]{width:100%;padding:13px 14px;border-radius:12px;border:1px solid #51452f;background:#121214;color:#fff;font-size:15px;outline:none}
    .mset-sub input:focus{border-color:var(--gold,#d8bd7a)}
    .mset-cropbox{position:relative;width:100%;background:#0c0b09;border:1px solid #51452f;border-radius:16px;overflow:hidden;margin-top:6px}
    .mset-cropbox.cover{aspect-ratio:16/10}.mset-cropbox.square{width:190px;height:190px;border-radius:50%;margin:6px auto 0}
    .mset-cropbox canvas,.mset-cropbox img{display:block;width:100%;height:100%;object-fit:cover}
    .mset-rng{display:flex;align-items:center;gap:10px;font-size:12px;color:#9d957f;margin-top:12px}
    .mset-rng input[type=range]{flex:1}
    .mset-rng b{min-width:52px;text-align:right;color:#d8bd7a}
    .mset-pick{display:block;width:100%;text-align:center;padding:12px;border-radius:12px;border:1px dashed #6b5937;background:#111;color:var(--gold,#d8bd7a);font-weight:700;cursor:pointer;margin-top:14px}
    .mset-pick input{display:none}
    .mset-save{width:100%;padding:15px;border:0;border-radius:14px;background:linear-gradient(145deg,var(--gold,#d8bd7a),var(--gold2,#c9972e));color:#1a1206;font-weight:900;font-size:15px;cursor:pointer;margin-top:18px}
    .mset-save:disabled{opacity:.5;cursor:default}
    .mset-del{width:100%;padding:12px;border:1px solid rgba(255,120,120,.4);border-radius:14px;background:transparent;color:#ff8080;font-weight:800;cursor:pointer;margin-top:10px}
    .mset-msg{min-height:18px;margin-top:12px;font-size:13px;color:#8fe39a}
    .mset-msg.err{color:#ff8080}
    `;
    document.head.appendChild(s);
  }

  let ov, views, titleEl, backEl, stack = [];

  function ensureDom() {
    if (ov) return;
    injectStyle();
    ov = document.createElement('div');
    ov.className = 'mset-ov';
    ov.id = 'mouSettingsPage';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Paramètres');
    ov.innerHTML = '<div class="mset-top"><button type="button" class="mset-back" data-sback aria-label="Retour"><svg viewBox="0 0 24 24">' + IC.back + '</svg></button><div class="mset-title" data-stitle>Paramètres</div></div><div class="mset-views" data-sviews></div>';
    document.body.appendChild(ov);
    views = ov.querySelector('[data-sviews]');
    titleEl = ov.querySelector('[data-stitle]');
    backEl = ov.querySelector('[data-sback]');
    // Délégation au niveau document, avec test de contenance DOM direct (ov.contains) —
    // robuste quel que soit le moment où le DOM est (re)construit.
    document.addEventListener('click', e => {
      if (!ov || !ov.classList.contains('open')) return;
      const t = e.target;
      if (!(t && ov.contains(t))) return;
      if (t.closest && t.closest('[data-sback]')) { e.preventDefault(); back(); return; }
      onClick(e);
    });
  }

  // ------------------------- Liste principale -------------------------
  function row(opts) {
    // opts: {icon,label,sub,val,action,right} right = 'chev'|'switch:on/off'|html
    let right = '<svg class="chev" viewBox="0 0 24 24">' + IC.chev + '</svg>';
    if (opts.right === 'none') right = '';
    else if (typeof opts.right === 'string' && opts.right.startsWith('switch')) right = '<span class="mset-sw' + (opts.right === 'switch:on' ? ' on' : '') + '"></span>';
    else if (opts.right) right = opts.right;
    else if (opts.val != null) right = '<span class="val">' + esc(opts.val) + '</span>';
    // <div role="button"> et non <button> : certaines lignes contiennent des boutons (segment
    // de couleur) et les boutons imbriqués sont invalides en HTML (le navigateur les réordonne).
    return '<div role="button" tabindex="0" class="mset-row' + (opts.danger ? ' danger' : '') + '" data-act="' + esc(opts.action || '') + '"><span class="ic">' + svg(opts.icon) + '</span><span class="lbl">' + esc(opts.label) + (opts.sub ? '<small>' + esc(opts.sub) + '</small>' : '') + '</span>' + right + '</div>';
  }

  function listHtml() {
    const s = self(), logged = !!token(), member = isMember();
    const accentName = { gold: 'Or', blue: 'Bleu', violet: 'Violet' }[document.body.dataset.accent || 'gold'] || 'Or';
    const dark = (document.body.dataset.theme || 'dark') !== 'light';
    let h = '';

    if (logged && s) {
      const av = s.photo ? '<img src="' + esc(s.photo) + '" alt="">' : esc(String(s.pseudo || '?').slice(0, 1).toUpperCase());
      h += '<button type="button" class="mset-acct" data-act="profile"><span class="av">' + av + '</span><span><b>' + esc(s.pseudo || 'Mon profil') + '</b><small>' + (member ? 'Compte Membre' : 'Compte Joueur') + '</small></span><svg class="chev" viewBox="0 0 24 24">' + IC.chev + '</svg></button>';
    }

    if (logged) {
      h += '<div class="mset-grp">MON PROFIL</div><div class="mset-list">';
      h += row({ icon: 'photo', label: 'Photo de profil', action: 'sub:photo' });
      h += row({ icon: 'cover', label: 'Photo de couverture', sub: (s && s.coverUrl) ? 'Définie' : 'Aucune', action: 'sub:cover' });
      h += row({ icon: 'name', label: 'Nom / pseudo', val: s ? (s.pseudo || '') : '', action: 'sub:name' });
      h += row({ icon: 'companion', label: 'Mon compagnon', action: 'companion', right: 'chev' });
      if (!member) h += row({ icon: 'sensi', label: 'Trouver mon Sensi', action: 'sensi', right: 'chev' });
      h += '</div>';
    }

    h += '<div class="mset-grp">APPARENCE</div><div class="mset-list">';
    h += row({ icon: 'theme', label: 'Mode sombre', action: 'theme', right: dark ? 'switch:on' : 'switch:off' });
    h += row({ icon: 'accent', label: 'Couleur de l’interface', val: accentName, action: 'accent', right: '<span class="mset-seg">' + ['gold:Or', 'blue:Bleu', 'violet:Violet'].map(x => { const [k, l] = x.split(':'); return '<button type="button" data-accent="' + k + '" class="' + ((document.body.dataset.accent || 'gold') === k ? 'on' : '') + '">' + l + '</button>'; }).join('') + '</span>' });
    h += '</div>';

    h += '<div class="mset-grp">NOTIFICATIONS</div><div class="mset-list">';
    h += row({ icon: 'bell', label: 'Notifications', sub: 'Alertes et sons', action: 'notif', right: 'chev' });
    h += '</div>';

    if (logged) {
      h += '<div class="mset-grp">CONFIDENTIALITÉ ET SÉCURITÉ</div><div class="mset-list">';
      if (member) h += row({ icon: 'key', label: 'Mot de passe', sub: 'Recevoir un lien de réinitialisation', action: 'password', right: 'chev' });
      else h += row({ icon: 'key', label: 'Code PIN', sub: 'Changer ton code PIN', action: 'sub:pin' });
      h += row({ icon: 'blocked', label: 'Comptes bloqués', action: 'blocked', right: 'chev' });
      const presOn = localStorage.getItem('mou_presence_on') !== '0';
      h += row({ icon: 'presence', label: 'Présence en ligne', action: 'presence', right: presOn ? 'switch:on' : 'switch:off' });
      h += '</div>';
    }

    if (logged || state.admin) {
      h += '<div class="mset-grp">COMPTE</div><div class="mset-list">';
      h += row({ icon: 'logout', label: 'Déconnexion', action: 'logout', danger: true, right: 'none' });
      h += '</div>';
    }
    return '<div class="mset-view cur" data-view="list">' + h + '</div>';
  }
  // accès lecture seule à l'état admin de app.js
  const state = { get admin() { return !!(window.MOU_IS_ADMIN && window.MOU_IS_ADMIN()); } };

  function renderList() {
    titleEl.textContent = 'Paramètres';
    views.innerHTML = listHtml();
    stack = ['list'];
    updateBack();
  }
  function updateBack() { backEl.style.visibility = 'visible'; }

  // ------------------------- Navigation sous-pages -------------------------
  function pushView(id, title, html, after) {
    const old = views.querySelector('.mset-view.cur');
    const sec = document.createElement('div');
    sec.className = 'mset-view cur mset-sub';
    sec.dataset.view = id;
    sec.innerHTML = html;
    if (old) { old.classList.remove('cur'); old.classList.add('past'); setTimeout(() => { if (old.parentNode) old.remove(); }, 360); }
    views.appendChild(sec);
    sec.getBoundingClientRect();
    titleEl.textContent = title;
    stack.push(id);
    if (typeof after === 'function') after(sec);
  }
  function back() {
    if (stack.length > 1) { stack.pop(); renderList(); return; }
    close();
  }

  // ------------------------- Actions -------------------------
  function onClick(e) {
    // NB : <body> porte data-accent (thème global) — on cible donc uniquement le segment
    // de couleur de la page, sinon chaque clic serait capté comme un changement d'accent.
    const accent = e.target.closest('.mset-seg [data-accent]');
    if (accent) { document.body.dataset.accent = accent.dataset.accent; localStorage.setItem('mou_accent', accent.dataset.accent); renderList(); return; }
    const r = e.target.closest('[data-act]');
    if (!r) return;
    const act = r.dataset.act;
    if (act === 'profile') { close(); if (window.MOU_TAB) window.MOU_TAB('profile'); return; }
    if (act === 'companion') { close(); if (window.MOU_COMPANION_OPEN) window.MOU_COMPANION_OPEN(); return; }
    if (act === 'sensi') { close(); if (window.MOU_openSensi) window.MOU_openSensi(); return; }
    if (act === 'blocked') { close(); const b = document.getElementById('mouBlockedBtn'); if (b) b.click(); return; }
    if (act === 'notif') { close(); const n = document.querySelector('[data-notif-settings]'); if (n) n.click(); return; }
    if (act === 'theme') { const next = (document.body.dataset.theme || 'dark') === 'light' ? 'dark' : 'light'; document.body.dataset.theme = next; localStorage.setItem('mou_theme', next); renderList(); return; }
    if (act === 'presence') { const on = localStorage.getItem('mou_presence_on') !== '0'; localStorage.setItem('mou_presence_on', on ? '0' : '1'); window.dispatchEvent(new CustomEvent('mou:presence-pref', { detail: { on: !on } })); renderList(); return; }
    if (act === 'password') { close(); sendPasswordReset(); return; }
    if (act === 'logout') { if (window.MOU_LOGOUT) window.MOU_LOGOUT(); else close(); return; }
    if (act === 'sub:photo') { openPhotoSub(); return; }
    if (act === 'sub:cover') { openCoverSub(); return; }
    if (act === 'sub:name') { openNameSub(); return; }
    if (act === 'sub:pin') { openPinSub(); return; }
  }

  async function sendPasswordReset() {
    const s = self();
    if (!s || !s.email || !window.MOU_FB) { toast('Réinitialisation indisponible.'); return; }
    try { await window.MOU_FB.sendReset(s.email); toast('Lien de réinitialisation envoyé à ' + s.email + '.'); }
    catch (e) { toast('Envoi impossible. Réessaie plus tard.'); }
  }

  // ------------------------- Sous-page : Nom / pseudo -------------------------
  function openNameSub() {
    const s = self() || {};
    const nx = s.nextNameChange ? new Date(s.nextNameChange) : null;
    const info = (nx && nx.getTime() > Date.now()) ? ('Prochain changement possible le ' + nx.toLocaleDateString('fr-FR') + '.') : 'Tu peux changer ton pseudo maintenant (ensuite 1 fois toutes les 2 semaines).';
    pushView('name', 'Nom / pseudo',
      '<h2>Changer mon pseudo</h2><p class="hint">' + esc(info) + '</p>' +
      '<label>NOUVEAU PSEUDO</label><input type="text" data-f="pseudo" maxlength="20" placeholder="3 à 20 caractères" value="' + esc(s.pseudo || '') + '">' +
      '<button type="button" class="mset-save" data-save="name">Enregistrer</button><p class="mset-msg" data-msg></p>',
      sec => sec.querySelector('[data-save="name"]').addEventListener('click', () => saveName(sec)));
  }
  async function saveName(sec) {
    const pseudo = (sec.querySelector('[data-f="pseudo"]').value || '').trim();
    const msg = sec.querySelector('[data-msg]'), btn = sec.querySelector('[data-save="name"]');
    if (!/^[A-Za-z0-9_.À-ÿ ]{3,20}$/.test(pseudo)) { return setMsg(msg, 'Pseudo : 3 à 20 caractères (lettres, chiffres, _ ou .).', true); }
    btn.disabled = true; setMsg(msg, 'Mise à jour…');
    try { const d = await patch({ action: 'changeName', pseudo }); setMsg(msg, 'Pseudo mis à jour !'); reloadProfile(); setTimeout(back, 700); }
    catch (e) { setMsg(msg, e.message, true); } finally { btn.disabled = false; }
  }

  // ------------------------- Sous-page : Code PIN -------------------------
  function openPinSub() {
    pushView('pin', 'Code PIN',
      '<h2>Changer mon code PIN</h2><p class="hint">4 à 8 chiffres. Il te sert à te reconnecter avec ton UID.</p>' +
      '<label>ANCIEN PIN</label><input type="password" data-f="cur" inputmode="numeric" maxlength="8">' +
      '<label>NOUVEAU PIN</label><input type="password" data-f="new" inputmode="numeric" maxlength="8">' +
      '<button type="button" class="mset-save" data-save="pin">Enregistrer</button><p class="mset-msg" data-msg></p>',
      sec => sec.querySelector('[data-save="pin"]').addEventListener('click', () => savePin(sec)));
  }
  async function savePin(sec) {
    const cur = sec.querySelector('[data-f="cur"]').value || '', nw = sec.querySelector('[data-f="new"]').value || '';
    const msg = sec.querySelector('[data-msg]'), btn = sec.querySelector('[data-save="pin"]');
    if (!/^[0-9]{4,8}$/.test(nw)) return setMsg(msg, 'Le nouveau PIN doit contenir 4 à 8 chiffres.', true);
    btn.disabled = true; setMsg(msg, 'Mise à jour…');
    try { await patch({ action: 'changePin', currentPin: cur, newPin: nw }); setMsg(msg, 'Code PIN modifié.'); setTimeout(back, 700); }
    catch (e) { setMsg(msg, e.message, true); } finally { btn.disabled = false; }
  }

  // ------------------------- Sous-page : Photo de profil -------------------------
  function openPhotoSub() {
    const s = self() || {};
    pushView('photo', 'Photo de profil',
      '<h2>Ma photo de profil</h2><p class="hint">Choisis une image, recadre-la (curseur), puis enregistre.</p>' +
      '<div class="mset-cropbox square" data-box>' + (s.photo ? '<img src="' + esc(s.photo) + '" alt="">' : '') + '</div>' +
      '<div class="mset-rng" data-rng hidden>Recadrer <input type="range" min="0" max="100" value="50" data-pos><b>centre</b></div>' +
      '<label class="mset-pick">Choisir une photo<input type="file" accept="image/*" data-file></label>' +
      '<button type="button" class="mset-save" data-save disabled>Enregistrer ma photo</button><p class="mset-msg" data-msg></p>',
      sec => setupCropper(sec, { ratio: 1, round: true, onSave: (blob, msg, btn) => saveImage('photo', blob, msg, btn) }));
  }

  // ------------------------- Sous-page : Couverture -------------------------
  function openCoverSub() {
    const s = self() || {};
    const curBlur = Number(s.coverBlur == null ? 3 : s.coverBlur) || 0, curDim = Number(s.coverDim || 0) || 0;
    pushView('cover', 'Photo de couverture',
      '<h2>Ma couverture</h2><p class="hint">Elle remplit le fond de ton profil. Choisis, recadre, règle le flou et l’assombrissement.</p>' +
      '<div class="mset-cropbox cover" data-box>' + (s.coverUrl ? '<img src="' + esc(s.coverUrl) + '" alt="">' : '') + '</div>' +
      '<div class="mset-rng" data-rng hidden>Position <input type="range" min="0" max="100" value="50" data-pos><b>centre</b></div>' +
      '<div class="mset-rng">Flou <input type="range" min="0" max="12" value="' + curBlur + '" data-blur><b data-bv>' + curBlur + ' px</b></div>' +
      '<div class="mset-rng">Assombrir <input type="range" min="0" max="80" value="' + curDim + '" data-dim><b data-dv>' + curDim + ' %</b></div>' +
      '<label class="mset-pick">Choisir une image<input type="file" accept="image/*" data-file></label>' +
      '<button type="button" class="mset-save" data-save' + (s.coverUrl ? '' : ' disabled') + '>Enregistrer la couverture</button>' +
      (s.coverUrl ? '<button type="button" class="mset-del" data-del>Supprimer la couverture</button>' : '') +
      '<p class="mset-msg" data-msg></p>',
      sec => {
        const box = sec.querySelector('[data-box]'), img = box.querySelector('img');
        const applyFilter = () => { const b = sec.querySelector('[data-blur]').value, d = sec.querySelector('[data-dim]').value; const el = box.querySelector('canvas,img'); if (el) el.style.filter = 'blur(' + b + 'px) brightness(' + (1 - d / 100) + ')'; sec.querySelector('[data-bv]').textContent = b + ' px'; sec.querySelector('[data-dv]').textContent = d + ' %'; };
        if (img) img.style.filter = 'blur(' + curBlur + 'px) brightness(' + (1 - curDim / 100) + ')';
        sec.querySelector('[data-blur]').addEventListener('input', applyFilter);
        sec.querySelector('[data-dim]').addEventListener('input', applyFilter);
        const del = sec.querySelector('[data-del]');
        if (del) del.addEventListener('click', () => saveCover(sec, '', 0, 0, true));
        setupCropper(sec, {
          ratio: 16 / 10, round: false, keepFilter: applyFilter,
          onSave: (blob, msg, btn) => coverUpload(sec, blob, msg, btn)
        });
      });
  }
  async function coverUpload(sec, blob, msg, btn) {
    const blur = Number(sec.querySelector('[data-blur]').value) || 0, dim = Number(sec.querySelector('[data-dim]').value) || 0;
    if (!blob) { // pas de nouvelle image : enregistre juste flou/assombri sur l'URL existante
      const s = self() || {}; return saveCover(sec, s.coverUrl || '', blur, dim, false, msg, btn);
    }
    btn.disabled = true; setMsg(msg, 'Envoi de la couverture…');
    try { const url = await uploadBlob(blob); await saveCover(sec, url, blur, dim, false, msg, btn); }
    catch (e) { setMsg(msg, e.message, true); btn.disabled = false; }
  }
  async function saveCover(sec, url, blur, dim, isDelete, msg, btn) {
    msg = msg || sec.querySelector('[data-msg]'); btn = btn || sec.querySelector('[data-save]');
    try { setMsg(msg, isDelete ? 'Suppression…' : 'Enregistrement…'); await patch({ cover: { url, blur, dim } }); setMsg(msg, isDelete ? 'Couverture supprimée.' : 'Couverture enregistrée !'); reloadProfile(); window.dispatchEvent(new Event('mou:cover-updated')); setTimeout(back, 700); }
    catch (e) { setMsg(msg, e.message, true); if (btn) btn.disabled = false; }
  }

  // ------------------------- Cropper partagé -------------------------
  // Charge l'image choisie dans un <canvas> à ratio fixe, curseur de position verticale,
  // compression JPEG (max 1600 px) à l'enregistrement.
  function setupCropper(sec, cfg) {
    const box = sec.querySelector('[data-box]'), fileInput = sec.querySelector('[data-file]');
    const rng = sec.querySelector('[data-rng]'), posInput = rng ? rng.querySelector('[data-pos]') : null;
    const saveBtn = sec.querySelector('[data-save]'), msg = sec.querySelector('[data-msg]');
    let imgEl = null, posY = 0.5;
    const draw = () => {
      if (!imgEl) return;
      const ratio = cfg.ratio, iw = imgEl.naturalWidth, ih = imgEl.naturalHeight;
      let sw = iw, sh = Math.round(iw / ratio), sx = 0, sy;
      if (sh > ih) { sh = ih; sw = Math.round(ih * ratio); }
      sx = Math.round((iw - sw) / 2);
      sy = Math.round((ih - sh) * posY);
      const maxW = 1600, ow = Math.min(sw, maxW), oh = Math.round(ow * (sh / sw));
      const cv = box.querySelector('canvas') || document.createElement('canvas');
      cv.width = ow; cv.height = oh;
      cv.getContext('2d').drawImage(imgEl, sx, sy, sw, sh, 0, 0, ow, oh);
      if (!cv.parentNode) { box.innerHTML = ''; box.appendChild(cv); }
      if (cfg.keepFilter) cfg.keepFilter();
    };
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      imgEl = new Image();
      imgEl.onload = () => { if (rng) rng.hidden = false; posY = 0.5; if (posInput) posInput.value = 50; draw(); saveBtn.disabled = false; URL.revokeObjectURL(url); };
      imgEl.onerror = () => setMsg(msg, 'Image illisible.', true);
      imgEl.src = url;
    });
    if (posInput) posInput.addEventListener('input', () => { posY = posInput.value / 100; rng.querySelector('b').textContent = posInput.value < 40 ? 'haut' : posInput.value > 60 ? 'bas' : 'centre'; draw(); });
    saveBtn.addEventListener('click', () => {
      const cv = box.querySelector('canvas');
      if (!cv) { cfg.onSave(null, msg, saveBtn); return; } // pas de nouvelle image
      cv.toBlob(blob => cfg.onSave(blob, msg, saveBtn), 'image/jpeg', 0.85);
    });
  }

  async function uploadBlob(blob) {
    if (window.MOU_UPLOAD_PHOTO) return window.MOU_UPLOAD_PHOTO(blob);
    const fd = new FormData(); fd.append('file', blob); fd.append('upload_preset', 'malawy_photos');
    const r = await fetch('https://api.cloudinary.com/v1_1/owc0mtlg/image/upload', { method: 'POST', body: fd });
    const d = await r.json().catch(() => ({})); if (!r.ok || !d.secure_url) throw new Error('Envoi de l’image impossible.'); return d.secure_url;
  }
  async function saveImage(kind, blob, msg, btn) {
    if (!blob) { setMsg(msg, 'Choisis d’abord une image.', true); return; }
    btn.disabled = true; setMsg(msg, 'Envoi…');
    try { const url = await uploadBlob(blob); await patch({ photo: url }); setMsg(msg, 'Photo mise à jour !'); reloadProfile(); setTimeout(back, 700); }
    catch (e) { setMsg(msg, e.message, true); btn.disabled = false; }
  }

  // ------------------------- Réseau + utils -------------------------
  async function patch(body) {
    const r = await fetch(PLAYER_ACCOUNT, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() }, body: JSON.stringify(body), cache: 'no-store' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw new Error(d.error || 'Erreur serveur (' + r.status + ').');
    return d;
  }
  function reloadProfile() { if (window.MOU_RELOAD_PROFILE) window.MOU_RELOAD_PROFILE(); }
  function setMsg(el, text, err) { if (!el) return; el.textContent = text; el.classList.toggle('err', !!err); }
  function toast(t) { if (window.MOU_TOAST) return window.MOU_TOAST(t); let el = document.getElementById('mouSetToast'); if (!el) { el = document.createElement('div'); el.id = 'mouSetToast'; el.style.cssText = 'position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483641;background:rgba(8,8,8,.92);border:1px solid rgba(226,202,145,.5);color:#e2ca91;font:700 13px Inter,Arial;padding:11px 18px;border-radius:999px;max-width:86%;text-align:center'; document.body.appendChild(el); } el.textContent = t; el.style.opacity = '1'; clearTimeout(toast._t); toast._t = setTimeout(() => { el.style.opacity = '0'; }, 2600); }

  // ------------------------- Ouverture / fermeture -------------------------
  function open() {
    ensureDom();
    renderList();
    ov.classList.add('open');
    document.body.classList.add('mou-panel-open');
    window.MOU_SETTINGS_ACTIVE = true;
  }
  function close() {
    if (ov) ov.classList.remove('open');
    document.body.classList.remove('mou-panel-open');
    window.MOU_SETTINGS_ACTIVE = false;
    stack = [];
  }

  // Intercepte le bouton ☰ (capture) avant le handler hérité du menu déroulant.
  document.addEventListener('click', e => {
    if (e.target.closest('#settingsToggle')) { e.preventDefault(); e.stopImmediatePropagation(); open(); }
  }, true);

  // Rafraîchit la liste si elle est ouverte quand le profil change.
  const refresh = () => { if (window.MOU_SETTINGS_ACTIVE && stack.length === 1) renderList(); };
  window.addEventListener('mou:player-auth', refresh);
  window.addEventListener('mou:profile-updated', refresh);

  window.MOU_SETTINGS_OPEN = open;
  window.MOU_SETTINGS_BACK = back;
  window.MOU_SETTINGS_REFRESH = refresh;
  window.MOU_SETTINGS_ACTIVE = false;
})();
