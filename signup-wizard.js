// HASH — Assistant d'inscription par e-mail (Joueur / Membre).
// Déroulé inspiré de design/hash-inscription.html mais DESIGN HASH (couleurs/boutons/champs
// de style.css) et ICÔNES SVG (aucun emoji comme icône). Réutilise l'endpoint
// /.netlify/functions/account (Phase A). Expose, pour le retour Android (back-navigation) :
//   window.MOU_SIGNUP_ACTIVE  -> true si l'assistant est ouvert
//   window.MOU_SIGNUP_STEP_BACK() -> recule d'une étape (ou ferme à l'étape 1)
//   window.MOU_OPEN_SIGNUP()  -> ouvre l'assistant
(() => {
  'use strict';
  if (window.__MOU_SIGNUP_WIZARD__) return;
  window.__MOU_SIGNUP_WIZARD__ = true;

  // Même origine en local (wrangler dev) ; URL de prod sinon (comme le reste de l'app / l'APK).
  const API = /^(localhost|127\.0\.0\.1|\[::1\]?)$/.test(location.hostname) ? '' : 'https://malawy-open-up.briramamonjisoa.workers.dev';
  const ACCOUNT = API + '/.netlify/functions/account';

  // ------- Icônes SVG (trait doré du thème, même style que la navbar) -------
  const ICON = {
    player: '<path d="M6 11h4M8 9v4"/><circle cx="15.5" cy="10.5" r="1"/><circle cx="18" cy="13" r="1"/><rect x="2.5" y="6.5" width="19" height="11" rx="4"/>',
    member: '<path d="M12 3l1.9 4.9L19 9l-4.3 2.6L16 17l-4-2.8L8 17l1.3-5.4L5 9l5.1-1.1z"/>',
    music: '<path d="M9 18V5l10-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    foot: '<circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 5h-5L8 10z"/>',
    etudes: '<path d="m3 8 9-4 9 4-9 4z"/><path d="M7 10v5c0 1.5 2.5 2.5 5 2.5s5-1 5-2.5v-5M21 8v5"/>',
    business: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    mode: '<path d="M8 3 5 6 3 9l3 2v9h12v-9l3-2-2-3-3-3-2 2a2 2 0 0 1-4 0z"/>',
    cuisine: '<path d="M6 13h12v3a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4z"/><path d="M8 10V4M12 10V4M16 10V4"/>',
    jeux: ICON_PLACEHOLDER(),
    voyage: '<path d="M10 16 3 14v-2l7 1 4-7 2 .5-2 7 5 1.5v2l-6-1-2 4-1.5-.5z"/>',
    photo: '<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 7l1.5-2.5h5L16 7"/>',
    sport: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6"/><path d="M7 12h10"/>',
    eglise: '<path d="M12 3v6M9 6h6"/><path d="M6 12 12 9l6 3v9H6z"/><path d="M10 21v-4h4v4"/>',
    art: '<path d="M12 3a9 9 0 0 0 0 18 2 2 0 0 0 2-2c0-1 .8-1.5 1.8-1.5H18a3 3 0 0 0 3-3A8.5 8.5 0 0 0 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16.5" cy="11" r="1"/>',
    films: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M7 5v4M12 5v4M17 5v4M7 19v-4M12 19v-4M17 19v-4"/>',
    tech: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/>',
    animaux: '<circle cx="5.5" cy="12" r="1.6"/><circle cx="9.5" cy="8" r="1.6"/><circle cx="14.5" cy="8" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/><path d="M12 12c-2.2 0-4 1.8-4 3.6S9.3 19 12 19s4-1.6 4-3.4S14.2 12 12 12z"/>',
    nature: '<path d="M11 20c0-7 2-11 9-13-1 8-4 11-9 11z"/><path d="M11 20c0-4-1-6-4-7"/>',
    femme: '<circle cx="12" cy="8" r="5"/><path d="M12 13v8M9 18h6"/>',
    homme: '<circle cx="10" cy="14" r="5"/><path d="M15 9l5-5M15 4h5v5"/>',
    neutre: '<circle cx="12" cy="12" r="4"/><path d="M12 16v5M9 19h6"/>',
    check: '<path d="m5 13 4 4L19 7"/>',
    eye: '<path d="M1.5 12S5 5 12 5s10.5 7 10.5 7S19 19 12 19 1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/>'
  };
  function ICON_PLACEHOLDER() { return '<rect x="4" y="7" width="16" height="10" rx="3"/><path d="M8 12h3M9.5 10.5v3"/><circle cx="15" cy="11.5" r="1"/><circle cx="16.5" cy="13.5" r="1"/>'; }
  const svg = (name, cls) => '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICON[name] || '') + '</svg>';

  const INTERESTS = [
    ['music', 'Musique'], ['foot', 'Foot'], ['etudes', 'Études'], ['business', 'Business'],
    ['mode', 'Mode'], ['cuisine', 'Cuisine'], ['jeux', 'Jeux'], ['voyage', 'Voyage'],
    ['photo', 'Photo'], ['sport', 'Sport'], ['eglise', 'Église'], ['art', 'Art'],
    ['films', 'Films'], ['tech', 'Tech'], ['animaux', 'Animaux'], ['nature', 'Nature']
  ];
  const CITIES = ['Antananarivo', 'Toamasina', 'Antsirabe', 'Fianarantsoa', 'Mahajanga', 'Toliara', 'Antsiranana', 'Autre'];

  // ------------------------- Styles (thème HASH) -------------------------
  function injectStyle() {
    if (document.getElementById('mouSignupWizardStyle')) return;
    const s = document.createElement('style');
    s.id = 'mouSignupWizardStyle';
    s.textContent = `
    .msw-ov{position:fixed;inset:0;z-index:120400;display:none;flex-direction:column;background:radial-gradient(ellipse at 50% 0%,#17140c 0%,#050506 55%);color:#f3ead4;font-family:Inter,Arial,sans-serif}
    .msw-ov.open{display:flex}
    .msw-top{display:flex;align-items:center;gap:10px;padding:calc(14px + env(safe-area-inset-top)) 18px 6px}
    .msw-back{width:38px;height:38px;min-width:38px;border-radius:12px;border:1px solid #51452f;background:transparent;color:var(--gold,#d8bd7a);font-size:20px;line-height:1;cursor:pointer;visibility:hidden}
    .msw-back.on{visibility:visible}
    .msw-brand{flex:1;text-align:center;font-weight:900;letter-spacing:.3em;color:var(--gold,#d8bd7a)}
    .msw-stepn{width:40px;text-align:right;font:400 12px 'Commit Mono',monospace;color:#8f8775}
    .msw-bar{height:4px;margin:8px 18px 0;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden}
    .msw-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--gold,#d8bd7a),var(--gold-soft,#f0dfb4));transition:width .4s}
    .msw-track{position:relative;flex:1;overflow:hidden}
    .msw-step{position:absolute;inset:0;padding:24px 22px calc(22px + env(safe-area-inset-bottom));display:flex;flex-direction:column;overflow-y:auto;transform:translateX(100%);opacity:0;transition:transform .42s cubic-bezier(.2,.8,.2,1),opacity .3s;pointer-events:none}
    .msw-step.cur{transform:none;opacity:1;pointer-events:auto}
    .msw-step.past{transform:translateX(-28%);opacity:0}
    .msw-step h2{margin:0 0 6px;font-size:25px;line-height:1.15;color:#fff}
    .msw-step h2 em{font-style:normal;color:var(--gold,#d8bd7a)}
    .msw-sub{margin:0 0 20px;color:#9d957f;font-size:14px;line-height:1.45}
    .msw-step label{display:block;font-size:11px;letter-spacing:.11em;color:#a99f87;margin:14px 0 6px;font-weight:800}
    .msw-step input,.msw-step select,.msw-step textarea{width:100%;padding:13px 14px;border-radius:12px;border:1px solid #51452f;background:#121214;color:#fff;font-size:15px;outline:none;font-family:inherit}
    .msw-step input:focus,.msw-step select:focus,.msw-step textarea:focus{border-color:var(--gold,#d8bd7a)}
    .msw-row{display:flex;gap:10px}.msw-row>div{flex:1}
    .msw-choice{display:flex;flex-direction:column;gap:14px;margin-top:4px}
    .msw-card{display:flex;gap:14px;align-items:center;padding:18px;border-radius:16px;border:1px solid #51452f;background:#111113;cursor:pointer;transition:border-color .2s,box-shadow .2s;text-align:left}
    .msw-card .ic{width:52px;height:52px;min-width:52px;border-radius:14px;display:grid;place-items:center;background:#1a160b;border:1px solid #51452f}
    .msw-card .ic svg{width:28px;height:28px;fill:none;stroke:var(--gold,#d8bd7a);stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
    .msw-card b{display:block;color:#fff;font-size:17px}
    .msw-card small{color:#9d957f;font-size:13px}
    .msw-card.sel{border-color:var(--gold,#d8bd7a);box-shadow:0 0 0 1px var(--gold,#d8bd7a) inset,0 8px 24px rgba(216,189,122,.14)}
    .msw-code{display:flex;gap:8px;justify-content:space-between}
    .msw-code input{width:46px;height:56px;text-align:center;font-size:22px;font-weight:800;padding:0}
    .msw-hint{font-size:12px;color:#8f8775;margin-top:12px}
    .msw-hint button{background:none;border:0;color:var(--gold,#d8bd7a);cursor:pointer;font:inherit;padding:0;text-decoration:underline}
    .msw-hint button:disabled{color:#6a634f;text-decoration:none;cursor:default}
    .msw-chips{display:flex;flex-wrap:wrap;gap:9px}
    .msw-chip{display:inline-flex;align-items:center;gap:7px;padding:9px 13px;border-radius:999px;border:1px solid #51452f;background:#121214;color:#ddd;font-size:13px;cursor:pointer;user-select:none;transition:.18s}
    .msw-chip svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
    .msw-chip.on{background:linear-gradient(145deg,var(--gold,#d8bd7a),var(--gold2,#c9972e));color:#1a1206;border-color:transparent;font-weight:700}
    .msw-seg{display:flex;gap:8px}
    .msw-seg button{flex:1;padding:12px 6px;border-radius:12px;border:1px solid #51452f;background:#121214;color:#ddd;cursor:pointer;font-size:13px;display:flex;flex-direction:column;align-items:center;gap:6px}
    .msw-seg button svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
    .msw-seg button.on{border-color:var(--gold,#d8bd7a);color:var(--gold,#d8bd7a);background:#1a160b}
    .msw-ava{width:112px;height:112px;margin:4px auto 10px;border-radius:50%;border:2px dashed #6b5937;display:grid;place-items:center;color:var(--gold,#d8bd7a);font-size:12px;text-align:center;cursor:pointer;overflow:hidden;background:#111}
    .msw-ava img{width:100%;height:100%;object-fit:cover}
    .msw-eye{position:relative}.msw-eye button{position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:0;color:#9d957f;cursor:pointer;padding:6px}
    .msw-eye button svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8}
    .msw-meter{height:4px;border-radius:4px;background:#222;margin-top:8px;overflow:hidden}.msw-meter i{display:block;height:100%;width:0;transition:.3s}
    .msw-grow{flex:1 1 auto;min-height:12px}
    .msw-err{color:#ff7b7b;font-size:12.5px;min-height:16px;margin-top:8px}
    .msw-next{width:100%;padding:15px;border:0;border-radius:14px;background:linear-gradient(145deg,var(--gold,#d8bd7a),var(--gold2,#c9972e));color:#1a1206;font-weight:900;font-size:15px;letter-spacing:.03em;cursor:pointer;margin-top:4px}
    .msw-next:disabled{opacity:.45;cursor:default}
    .msw-skip{display:block;margin:10px auto 0;background:none;border:0;color:#9d957f;font-size:13px;cursor:pointer}
    .msw-done{align-items:center;text-align:center;justify-content:center}
    .msw-done .seal{width:84px;height:84px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;background:#1a160b;border:1px solid var(--gold,#d8bd7a)}
    .msw-done .seal svg{width:44px;height:44px;fill:none;stroke:var(--gold,#d8bd7a);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    @media(prefers-reduced-motion:reduce){.msw-step{transition:none}}
    `;
    document.head.appendChild(s);
  }

  // ------------------------- Construction du DOM -------------------------
  let ov, track, barI, stepnEl, backEl;
  const state = { i: 0, type: null, email: '', verifiedToken: '', gender: null, photo: '', resendAt: 0, order: [] };

  const STEPS = {
    type: () => `<h2>Bienvenue sur <em>HASH</em></h2><p class="msw-sub">Comment veux-tu utiliser l'appli ? Tu pourras compléter plus tard.</p>
      <div class="msw-choice">
        <button type="button" class="msw-card" data-type="player"><span class="ic">${svg('player')}</span><span><b>Joueur</b><small>Free Fire, tournois, guilde, sensi</small></span></button>
        <button type="button" class="msw-card" data-type="member"><span class="ic">${svg('member')}</span><span><b>Membre</b><small>Partager, discuter, rencontrer, découvrir</small></span></button>
      </div><div class="msw-grow"></div><div class="msw-err" data-err></div><button type="button" class="msw-next" data-next>Continuer</button>`,
    email: () => `<h2>Ton <em>adresse e-mail</em></h2><p class="msw-sub">On t'enverra un lien pour vérifier que c'est bien toi.</p>
      <label>E-MAIL</label><input data-f="email" type="email" inputmode="email" autocomplete="email" placeholder="exemple@gmail.com" value="${esc(state.email)}">
      <div class="msw-grow"></div><div class="msw-err" data-err></div><button type="button" class="msw-next" data-next>Continuer</button>`,
    verify: () => `<h2>Vérifie ta <em>boîte mail</em></h2><p class="msw-sub">On a envoyé un lien de vérification à <b style="color:#fff">${esc(state.email)}</b>. Ouvre-le, puis reviens ici.</p>
      <p class="msw-hint">Pas reçu ? Regarde dans les <b>spams</b>, ou <button type="button" data-resend disabled>renvoyer l'e-mail</button>.</p>
      <div class="msw-grow"></div><div class="msw-err" data-err></div><button type="button" class="msw-next" data-next>J'ai cliqué sur le lien</button>`,
    pass: () => `<h2>Choisis un <em>mot de passe</em></h2><p class="msw-sub">Au moins 8 caractères. Il te servira pour te connecter.</p>
      <label>MOT DE PASSE</label><div class="msw-eye"><input data-f="pw" type="password" placeholder="••••••••" autocomplete="new-password"><button type="button" data-eye>${svg('eye')}</button></div>
      <div class="msw-meter"><i data-meter></i></div>
      <label>CONFIRMER</label><input data-f="pw2" type="password" placeholder="••••••••" autocomplete="new-password">
      <div class="msw-grow"></div><div class="msw-err" data-err></div><button type="button" class="msw-next" data-next>Continuer</button>`,
    name: () => `<h2>Comment tu <em>t'appelles</em> ?</h2><p class="msw-sub">Ton pseudo est visible par tous. Il pourra être changé une fois toutes les 2 semaines.</p>
      <div class="msw-row"><div><label>PRÉNOM</label><input data-f="fn" placeholder="Aina" autocomplete="given-name"></div><div><label>NOM</label><input data-f="ln" placeholder="Rakoto" autocomplete="family-name"></div></div>
      <label>PSEUDO</label><input data-f="ps" placeholder="aina_rk" autocomplete="off">
      <div class="msw-grow"></div><div class="msw-err" data-err></div><button type="button" class="msw-next" data-next>Continuer</button>`,
    about: () => `<h2>Un peu <em>sur toi</em></h2><p class="msw-sub">Ça nous aide à te proposer des personnes et des publications qui te plaisent.</p>
      <label>GENRE</label><div class="msw-seg" data-gender>
        <button type="button" data-g="f">${svg('femme')}Femme</button>
        <button type="button" data-g="h">${svg('homme')}Homme</button>
        <button type="button" data-g="n">${svg('neutre')}Ne pas dire</button></div>
      <label>DATE DE NAISSANCE</label><input data-f="bd" type="date">
      <label>VILLE / RÉGION</label><select data-f="city"><option value="">Choisir…</option>${CITIES.map(c => '<option>' + c + '</option>').join('')}</select>
      <div class="msw-grow"></div><div class="msw-err" data-err></div><button type="button" class="msw-next" data-next>Continuer</button>`,
    interests: () => `<h2>Tes <em>centres d'intérêt</em></h2><p class="msw-sub">Choisis-en au moins 3.</p>
      <div class="msw-chips" data-chips>${INTERESTS.map(([ic, lbl]) => `<button type="button" class="msw-chip" data-int="${lbl}">${svg(ic)}${lbl}</button>`).join('')}</div>
      <div class="msw-grow"></div><div class="msw-err" data-err></div><button type="button" class="msw-next" data-next>Continuer</button>`,
    uid: () => `<h2>Ton <em>UID Free Fire</em></h2><p class="msw-sub">On vérifie que ce profil existe bien pour lier ton compte Joueur.</p>
      <label>UID FREE FIRE</label><input data-f="uid" inputmode="numeric" placeholder="Ex. 123456789">
      <div class="msw-grow"></div><div class="msw-err" data-err></div><button type="button" class="msw-next" data-next>Continuer</button>`,
    photo: () => `<h2>Ta <em>photo</em> et ta bio</h2><p class="msw-sub">Facultatif, tu pourras le faire plus tard dans les Paramètres.</p>
      <label class="msw-ava" data-ava>${state.photo ? '<img src="' + esc(state.photo) + '">' : '＋<br>Ajouter<br>une photo'}<input data-f="photo" type="file" accept="image/*" hidden></label>
      <label>BIO</label><textarea data-f="bio" rows="3" maxlength="150" placeholder="Quelques mots sur toi…"></textarea>
      <div class="msw-grow"></div><div class="msw-err" data-err></div>
      <button type="button" class="msw-next" data-next data-final>Créer mon compte</button>
      <button type="button" class="msw-skip" data-next data-skip data-final>Passer cette étape</button>`,
    done: () => `<div class="msw-done">
      <div class="seal">${svg('check')}</div>
      <h2>Bienvenue, <em>${esc(state.firstName || 'toi')}</em> !</h2>
      <p class="msw-sub">Ton compte ${state.type === 'member' ? 'Membre' : 'Joueur'} est prêt. Ton compagnon va te faire visiter l'appli.</p>
      <button type="button" class="msw-next" data-finish>Commencer</button></div>`
  };

  // L'assistant e-mail ne sert qu'aux MEMBRES. Un Joueur est redirigé vers l'ancienne
  // fiche d'inscription (UID Free Fire + PIN + photo, vérifiée), cf. showPlayerSignup().
  function buildOrder() {
    // Membre : e-mail → mot de passe (crée le compte Firebase + envoie le lien) → vérification → profil.
    state.order = ['type', 'email', 'pass', 'verify', 'name', 'about', 'interests', 'photo', 'done'];
  }
  function showPlayerSignup() {
    close();
    const gate = document.getElementById('accessGate'); if (gate) gate.hidden = false;
    ['playerLoginForm', 'legacyLoginForm', 'forgotForm'].forEach(id => { const f = document.getElementById(id); if (f) f.hidden = true; });
    const sf = document.getElementById('playerSignupForm'); if (sf) sf.hidden = false;
  }

  function ensureDom() {
    if (ov) return;
    injectStyle();
    ov = document.createElement('div');
    ov.className = 'msw-ov';
    ov.id = 'mouSignupWizard';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="msw-top"><button type="button" class="msw-back" data-back aria-label="Étape précédente">‹</button><div class="msw-brand">HASH</div><div class="msw-stepn" data-stepn></div></div>' +
      '<div class="msw-bar"><i data-bar></i></div><div class="msw-track" data-track></div>';
    document.body.appendChild(ov);
    track = ov.querySelector('[data-track]');
    barI = ov.querySelector('[data-bar]');
    stepnEl = ov.querySelector('[data-stepn]');
    backEl = ov.querySelector('[data-back]');
    backEl.addEventListener('click', stepBack);
    ov.addEventListener('click', onClick);
    ov.addEventListener('input', onInput);
  }

  // ------------------------- Rendu d'étape -------------------------
  let cur = null;
  function renderStep() {
    const name = state.order[state.i];
    const sec = document.createElement('section');
    sec.className = 'msw-step cur';
    sec.dataset.s = name;
    sec.innerHTML = STEPS[name]();
    // retire l'ancienne étape après transition
    if (cur) { const old = cur; old.classList.remove('cur'); old.classList.add('past'); setTimeout(() => old.remove(), 450); }
    track.appendChild(sec);
    // reflow pour déclencher la transition d'entrée
    sec.getBoundingClientRect();
    cur = sec;
    const total = state.order.length - 1;
    barI.style.width = (Math.min(state.i, total) / total * 100) + '%';
    stepnEl.textContent = name === 'done' ? '' : (state.i + 1) + '/' + total;
    backEl.classList.toggle('on', state.i > 0 && name !== 'done');
    afterRender(name, sec);
  }

  function afterRender(name, sec) {
    if (name === 'type' && state.type) sec.querySelector('[data-type="' + state.type + '"]')?.classList.add('sel');
    if (name === 'verify') startResendTimer(sec);
    if (name === 'about') {
      if (state.gender) sec.querySelector('[data-g="' + state.gender + '"]')?.classList.add('on');
      if (state.birthDate) sec.querySelector('[data-f="bd"]').value = state.birthDate;
      if (state.city) sec.querySelector('[data-f="city"]').value = state.city;
    }
    if (name === 'interests') (state.interests || []).forEach(v => sec.querySelector('[data-int="' + CSS.escape(v) + '"]')?.classList.add('on'));
    if (name === 'name') { if (state.firstName) sec.querySelector('[data-f="fn"]').value = state.firstName; if (state.lastName) sec.querySelector('[data-f="ln"]').value = state.lastName; if (state.pseudo) sec.querySelector('[data-f="ps"]').value = state.pseudo; }
    if (name === 'done') startCompanionTour();
  }

  // ------------------------- Interactions -------------------------
  function onInput(e) {
    const t = e.target;
    if (t.matches('[data-f="pw"]')) {
      const v = t.value; let s = 0;
      if (v.length >= 8) s++; if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++; if (/\d/.test(v)) s++; if (/[^\w]/.test(v)) s++;
      const m = cur.querySelector('[data-meter]'); if (m) { m.style.width = (s * 25) + '%'; m.style.background = ['#ff6b6b', '#ff9f43', '#f5c518', '#5ad17a', '#5ad17a'][s]; }
    }
    if (t.matches('[data-code] input')) {
      t.value = t.value.replace(/\D/g, '');
      if (t.value && t.nextElementSibling) t.nextElementSibling.focus();
    }
    if (t.matches('[data-f="photo"]')) handlePhoto(t);
  }

  function onClick(e) {
    const card = e.target.closest('[data-type]');
    if (card) { cur.querySelectorAll('[data-type]').forEach(x => x.classList.remove('sel')); card.classList.add('sel'); state.type = card.dataset.type; clearErr(); return; }
    const g = e.target.closest('[data-gender] button');
    if (g) { cur.querySelectorAll('[data-gender] button').forEach(x => x.classList.remove('on')); g.classList.add('on'); state.gender = g.dataset.g; return; }
    const chip = e.target.closest('[data-int]');
    if (chip) { chip.classList.toggle('on'); return; }
    if (e.target.closest('[data-eye]')) { const inp = cur.querySelector('[data-f="pw"]'); if (inp) inp.type = inp.type === 'password' ? 'text' : 'password'; return; }
    if (e.target.closest('[data-ava]') && !e.target.closest('[data-f="photo"]')) { cur.querySelector('[data-f="photo"]')?.click(); return; }
    if (e.target.closest('[data-resend]')) { resendCode(e.target.closest('[data-resend]')); return; }
    if (e.target.closest('[data-finish]')) { finish(); return; }
    const next = e.target.closest('[data-next]');
    if (next) { e.preventDefault(); goNext(next.hasAttribute('data-skip')); }
  }

  const codeDigits = () => [...cur.querySelectorAll('[data-code] input')].map(x => x.value).join('');
  const fv = sel => (cur.querySelector(sel)?.value || '').trim();

  async function goNext(skip) {
    const name = state.order[state.i];
    const nextBtn = cur.querySelector('[data-next]:not([data-skip])') || cur.querySelector('[data-next]');
    const lock = v => cur.querySelectorAll('[data-next]').forEach(b => b.disabled = v);
    clearErr();
    try {
      if (name === 'type') {
        if (!state.type) return err('Choisis Joueur ou Membre.');
        if (state.type === 'player') { showPlayerSignup(); return; } // Joueur = ancienne fiche (UID + PIN)
      }
      else if (name === 'email') {
        const v = fv('[data-f="email"]'); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return err('Adresse e-mail invalide.');
        state.email = v;
      }
      else if (name === 'pass') {
        const a = fv('[data-f="pw"]'), b = fv('[data-f="pw2"]');
        if (a.length < 8) return err('8 caractères minimum.'); if (a !== b) return err('Les deux mots de passe ne sont pas identiques.');
        state.password = a;
        if (!window.MOU_FB) return err('Service d’inscription indisponible. Réessaie plus tard.');
        if (!state.idToken) { // crée le compte Firebase + envoie le lien de vérification
          lock(true);
          const u = await window.MOU_FB.signUp(state.email, a);
          state.idToken = u.idToken; state.refreshToken = u.refreshToken; state.firebaseUid = u.localId;
          try { await window.MOU_FB.sendVerify(state.idToken); } catch (e) {}
          state.resendAt = Date.now() + 45000;
        }
      }
      else if (name === 'verify') {
        lock(true);
        const fresh = await window.MOU_FB.signIn(state.email, state.password);
        const verified = await window.MOU_FB.isVerified(fresh.idToken);
        if (!verified) return err('Pas encore vérifié. Ouvre le lien reçu par e-mail (ou les spams), puis réessaie.');
        state.idToken = fresh.idToken; state.refreshToken = fresh.refreshToken || state.refreshToken;
      }
      else if (name === 'name') {
        const fn = fv('[data-f="fn"]'), ps = fv('[data-f="ps"]');
        if (!fn) return err('Indique ton prénom.');
        if (!/^[A-Za-z0-9_.À-ÿ ]{3,20}$/.test(ps)) return err('Pseudo : 3 à 20 caractères (lettres, chiffres, _ ou .).');
        state.firstName = fn; state.lastName = fv('[data-f="ln"]'); state.pseudo = ps;
      }
      else if (name === 'about') {
        if (!state.gender) return err('Choisis une option pour le genre.');
        const d = fv('[data-f="bd"]'); if (!d) return err('Indique ta date de naissance.');
        if ((Date.now() - new Date(d)) / 31557600000 < 13) return err('Il faut avoir au moins 13 ans.');
        const city = fv('[data-f="city"]'); if (!city) return err('Choisis ta ville.');
        state.birthDate = d; state.city = city;
      }
      else if (name === 'interests') {
        const sel = [...cur.querySelectorAll('[data-int].on')].map(x => x.dataset.int);
        if (sel.length < 3) return err('Choisis au moins 3 centres d\'intérêt.');
        state.interests = sel;
      }
      else if (name === 'uid') {
        const uid = fv('[data-f="uid"]'); if (!/^[0-9]{5,40}$/.test(uid)) return err('Entre un UID Free Fire valide.');
        state.uid = uid;
      }
      else if (name === 'photo') {
        state.bio = fv('[data-f="bio"]');
        lock(true); await doSignup(); // crée le compte puis avance vers "done"
        advance(); lock(false); return;
      }
      advance();
    } catch (e2) { err(e2.message || 'Une erreur est survenue.'); }
    finally { lock(false); }
  }

  function advance() { state.i = Math.min(state.i + 1, state.order.length - 1); renderStep(); }

  function stepBack() {
    if (state.order[state.i] === 'done') return; // pas de retour depuis l'écran final
    if (state.i > 0) { state.i--; renderStep(); }
    else close();
  }

  // ------------------------- Réseau -------------------------
  async function api(action, body) {
    const r = await fetch(ACCOUNT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...body }), cache: 'no-store' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw new Error(d.error || 'Erreur serveur (' + r.status + ').');
    return d;
  }
  async function doSignup() {
    // L'ID token Firebase peut avoir expiré depuis l'étape de vérification : on le rafraîchit.
    try { const fresh = await window.MOU_FB.signIn(state.email, state.password); if (fresh && fresh.idToken) state.idToken = fresh.idToken; } catch (e) {}
    const payload = {
      idToken: state.idToken, accountType: 'member',
      firstName: state.firstName, lastName: state.lastName, pseudo: state.pseudo,
      gender: state.gender, birthDate: state.birthDate, city: state.city,
      interests: state.interests, bio: state.bio || '', photo: state.photo || ''
    };
    const d = await api('signup', payload);
    if (!d.token) throw new Error('Le serveur n\'a pas renvoyé de session. Réessaie.');
    localStorage.setItem('mou_player_token', d.token);
    state.created = true;
  }

  async function handlePhoto(input) {
    const file = input.files && input.files[0];
    if (!file || !file.size) return;
    const ava = cur.querySelector('[data-ava]');
    try {
      if (ava) ava.innerHTML = 'Envoi…' + '<input data-f="photo" type="file" accept="image/*" hidden>';
      const fd = new FormData(); fd.append('file', file); fd.append('upload_preset', 'malawy_photos');
      const r = await fetch('https://api.cloudinary.com/v1_1/owc0mtlg/image/upload', { method: 'POST', body: fd });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.secure_url) throw new Error('Envoi de la photo impossible.');
      state.photo = d.secure_url;
      if (ava) ava.innerHTML = '<img src="' + esc(state.photo) + '"><input data-f="photo" type="file" accept="image/*" hidden>';
    } catch (e) { err(e.message); if (ava) ava.innerHTML = '＋<br>Ajouter<br>une photo<input data-f="photo" type="file" accept="image/*" hidden>'; }
  }

  // ------------------------- Renvoi de code (45 s) -------------------------
  let resendTimer = 0;
  function startResendTimer(sec) {
    clearInterval(resendTimer);
    const btn = sec.querySelector('[data-resend]');
    if (!btn) return;
    const tick = () => {
      const left = Math.ceil((state.resendAt - Date.now()) / 1000);
      if (left > 0) { btn.disabled = true; btn.textContent = 'renvoyer l\'e-mail (' + left + ' s)'; }
      else { btn.disabled = false; btn.textContent = 'renvoyer l\'e-mail'; clearInterval(resendTimer); }
    };
    tick(); resendTimer = setInterval(tick, 1000);
  }
  async function resendCode(btn) {
    if (btn.disabled || !state.idToken || !window.MOU_FB) return;
    btn.disabled = true; clearErr();
    try { await window.MOU_FB.sendVerify(state.idToken); state.resendAt = Date.now() + 45000; startResendTimer(cur); }
    catch (e) { err(e.message); }
  }

  // ------------------------- Fin / visite compagnon -------------------------
  function startCompanionTour() {
    // Le compte neuf a tourDone=0 → le compagnon lance sa visite guidée à l'ouverture.
    // On recharge le profil pour que l'app et le compagnon prennent le nouvel état.
    window.dispatchEvent(new Event('mou:account-created'));
  }
  function finish() {
    close();
    document.getElementById('accessGate')?.setAttribute('hidden', '');
    document.body.classList.remove('access-locked');
    window.dispatchEvent(new Event('mou:player-auth'));
  }

  // ------------------------- Ouverture / fermeture -------------------------
  function open() {
    ensureDom();
    Object.assign(state, { i: 0, type: null, email: '', idToken: '', refreshToken: '', firebaseUid: '', gender: null, photo: '', firstName: '', lastName: '', pseudo: '', interests: [], password: '', bio: '', created: false });
    buildOrder();
    if (track) track.innerHTML = ''; cur = null;
    ov.classList.add('open');
    window.MOU_SIGNUP_ACTIVE = true;
    renderStep();
  }
  function close() {
    clearInterval(resendTimer);
    if (ov) ov.classList.remove('open');
    window.MOU_SIGNUP_ACTIVE = false;
  }

  // Rebuild order when the type changes mid-flow (player gains the UID step).
  function clearErr() { cur?.querySelector('[data-err]') && (cur.querySelector('[data-err]').textContent = ''); }
  function err(msg) { const e = cur?.querySelector('[data-err]'); if (e) e.textContent = msg; return false; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  // Quand on quitte l'étape "type", on (re)construit l'ordre pour insérer/retirer l'UID.
  const _advance = advance;
  advance = function () {
    if (state.order[state.i] === 'type') { const names = state.order.slice(0, state.i + 1); buildOrder(); state.i = names.length - 1; }
    _advance();
  };

  window.MOU_OPEN_SIGNUP = open;
  window.MOU_SIGNUP_STEP_BACK = stepBack;
  window.MOU_SIGNUP_ACTIVE = false;
})();
