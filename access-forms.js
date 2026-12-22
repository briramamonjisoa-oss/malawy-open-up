// HASH — contrôleur de l'écran d'accès : connexion e-mail + mot de passe, mot de passe oublié,
// ancien compte (UID + PIN), lancement de l'assistant d'inscription (signup-wizard.js), et
// proposition douce d'ajouter un e-mail aux anciens comptes UID+PIN. Réutilise les classes de style.css.
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const API = /^(localhost|127\.0\.0\.1|\[::1\]?)$/.test(location.hostname) ? '' : 'https://malawy-open-up.briramamonjisoa.workers.dev';
  const ACCOUNT = API + '/.netlify/functions/account';
  const PLAYER = API + '/.netlify/functions/player-account';

  const login = $('#playerLoginForm');       // e-mail + mot de passe
  const legacy = $('#legacyLoginForm');       // UID + PIN (ancien compte)
  const forgot = $('#forgotForm');            // mot de passe oublié
  if (!login) return;

  function show(form) {
    [login, legacy, forgot].forEach(f => { if (f) f.hidden = f !== form; });
    if (form === forgot) resetForgot();
  }

  // ------- bascules de vue -------
  document.addEventListener('click', e => {
    const b = e.target.closest('#showSignup, #mouForgotLink, #mouLegacyLink, #mouLegacyBack, #mouForgotBack, #mouTogglePw, #mouTogglePin');
    if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (b.id === 'showSignup') { if (window.MOU_OPEN_SIGNUP) window.MOU_OPEN_SIGNUP(); return; }
    if (b.id === 'mouForgotLink') return show(forgot);
    if (b.id === 'mouLegacyLink') return show(legacy);
    if (b.id === 'mouLegacyBack' || b.id === 'mouForgotBack') return show(login);
    if (b.id === 'mouTogglePw') { const i = $('#mouLoginPw'); if (i) i.type = i.type === 'password' ? 'text' : 'password'; return; }
    if (b.id === 'mouTogglePin') { const i = $('#mouLoginPin'); if (i) i.type = i.type === 'password' ? 'text' : 'password'; return; }
  }, true);

  // ------- soumissions (capture + stopImmediatePropagation : prioritaire sur les anciens handlers) -------
  document.addEventListener('submit', async e => {
    const form = e.target;
    if (form !== login && form !== legacy && form !== forgot) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      if (form === login) await doEmailLogin(form);
      else if (form === legacy) await doLegacyLogin(form);
      else if (form === forgot) await doForgot(form);
    } catch (err) {
      const msg = form.querySelector('.mou-auth-message');
      if (msg) msg.textContent = err.message || 'Erreur réseau. Vérifie ta connexion et réessaie.';
    } finally { if (btn) btn.disabled = false; }
  }, true);

  async function post(url, body, auth) {
    const headers = { 'Content-Type': 'application/json' };
    if (auth) headers.Authorization = 'Bearer ' + (localStorage.getItem('mou_player_token') || '');
    const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), cache: 'no-store' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw new Error(d.error || 'Erreur serveur (' + r.status + ').');
    return d;
  }

  async function doEmailLogin(form) {
    const msg = $('#gateMsg'); msg.textContent = 'Connexion en cours…';
    const f = new FormData(form);
    const out = await post(ACCOUNT, { action: 'login', email: String(f.get('email') || '').trim(), password: String(f.get('password') || '') });
    localStorage.setItem('mou_player_token', out.token);
    msg.textContent = 'Connexion réussie. Ouverture de ton profil…';
    window.dispatchEvent(new Event('mou:player-auth'));
  }

  async function doLegacyLogin(form) {
    const msg = $('#legacyMsg'); msg.textContent = 'Vérification…';
    const f = new FormData(form);
    const out = await post(PLAYER, { playerId: String(f.get('playerId') || '').trim(), pin: String(f.get('pin') || '') });
    localStorage.setItem('mou_player_token', out.token);
    sessionStorage.setItem('mou_offer_addemail', '1'); // proposer d'ajouter un e-mail (migration douce)
    msg.textContent = 'Connexion réussie.';
    window.dispatchEvent(new Event('mou:player-auth'));
  }

  // ------- mot de passe oublié : e-mail -> (code + nouveau mot de passe) -------
  function resetForgot() {
    forgot.dataset.stage = 'email';
    forgot.querySelector('[data-forgot-step="reset"]').hidden = true;
    forgot.querySelector('[data-forgot-step="email"]').hidden = false;
    $('#mouForgotSubmit').textContent = 'Recevoir un code';
    $('#forgotMsg').textContent = '';
  }
  async function doForgot(form) {
    const msg = $('#forgotMsg'); const f = new FormData(form);
    const email = String(f.get('email') || '').trim();
    if (forgot.dataset.stage !== 'reset') {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Adresse e-mail invalide.');
      msg.textContent = 'Envoi du code…';
      await post(ACCOUNT, { action: 'send-code', email, purpose: 'reset' });
      forgot.dataset.stage = 'reset';
      forgot.querySelector('[data-forgot-step="reset"]').hidden = false;
      $('#mouForgotSubmit').textContent = 'Réinitialiser le mot de passe';
      msg.textContent = 'Si un compte existe, un code vient d\'être envoyé. Regarde aussi tes spams.';
      return;
    }
    const code = String(f.get('code') || '').trim();
    const np = String(f.get('newPassword') || '');
    if (code.length !== 6) throw new Error('Entre le code à 6 chiffres.');
    if (np.length < 8) throw new Error('Mot de passe : 8 caractères minimum.');
    msg.textContent = 'Vérification…';
    const v = await post(ACCOUNT, { action: 'verify-code', email, code, purpose: 'reset' });
    const out = await post(ACCOUNT, { action: 'reset', verifiedToken: v.verifiedToken, newPassword: np });
    localStorage.setItem('mou_player_token', out.token);
    msg.textContent = 'Mot de passe mis à jour. Connexion…';
    window.dispatchEvent(new Event('mou:player-auth'));
  }

  // ------- migration douce : proposer un e-mail aux anciens comptes UID+PIN -------
  window.addEventListener('mou:player-auth', () => {
    if (sessionStorage.getItem('mou_offer_addemail') !== '1') return;
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      const self = window.MOU_SELF && window.MOU_SELF();
      if (self) {
        clearInterval(timer);
        if (!self.email) offerAddEmail();            // aucun e-mail encore -> proposer
        else sessionStorage.removeItem('mou_offer_addemail');
      } else if (tries > 30) clearInterval(timer);   // ~6 s max
    }, 200);
  });

  let addEmailOv = null;
  function offerAddEmail() {
    if (addEmailOv) { addEmailOv.classList.add('open'); return; }
    const ov = document.createElement('div');
    ov.id = 'mouAddEmailOverlay';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.style.cssText = 'position:fixed;inset:0;z-index:120450;display:grid;place-items:center;padding:20px;background:rgba(5,5,6,.82)';
    ov.innerHTML = '<div class="mou-auth-card" style="max-width:380px;width:100%"><p class="mou-auth-kicker">SÉCURISE TON COMPTE</p>' +
      '<h1 style="font-size:22px">Ajoute un e-mail</h1>' +
      '<p class="mou-auth-subtitle">Relie un e-mail et un mot de passe à ton compte pour te connecter plus facilement et récupérer ton accès si tu perds ton PIN.</p>' +
      '<form id="mouAddEmailForm" class="form access-form mou-auth-form">' +
      '<div data-ae="email"><label class="mou-auth-field"><span>ADRESSE E-MAIL</span><input name="email" type="email" required placeholder="exemple@gmail.com"></label></div>' +
      '<div data-ae="code" hidden><label class="mou-auth-field"><span>CODE REÇU</span><input name="code" inputmode="numeric" maxlength="6" placeholder="6 chiffres"></label>' +
      '<label class="mou-auth-field"><span>MOT DE PASSE</span><input name="password" type="password" minlength="8" placeholder="8 caractères minimum"></label></div>' +
      '<button class="primary mou-auth-submit" type="submit" id="mouAddEmailSubmit">Recevoir un code</button>' +
      '<p id="mouAddEmailMsg" class="message mou-auth-message" aria-live="polite"></p>' +
      '<p class="mou-auth-create"><button type="button" id="mouAddEmailLater">Plus tard</button></p></form></div>';
    document.body.appendChild(ov);
    ov.classList.add('open'); addEmailOv = ov;
    const closeLater = () => { ov.remove(); addEmailOv = null; sessionStorage.removeItem('mou_offer_addemail'); };
    ov.querySelector('#mouAddEmailLater').onclick = closeLater;
    const f = ov.querySelector('#mouAddEmailForm');
    f.dataset.stage = 'email';
    f.addEventListener('submit', async ev => {
      ev.preventDefault();
      const msg = ov.querySelector('#mouAddEmailMsg'); const fd = new FormData(f);
      const email = String(fd.get('email') || '').trim();
      const btn = ov.querySelector('#mouAddEmailSubmit'); btn.disabled = true;
      try {
        if (f.dataset.stage !== 'code') {
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Adresse e-mail invalide.');
          msg.textContent = 'Envoi du code…';
          await post(ACCOUNT, { action: 'send-code', email, purpose: 'add-email' });
          f.dataset.stage = 'code';
          ov.querySelector('[data-ae="code"]').hidden = false;
          btn.textContent = 'Enregistrer';
          msg.textContent = 'Code envoyé. Regarde aussi tes spams.';
        } else {
          const code = String(fd.get('code') || '').trim(), pw = String(fd.get('password') || '');
          if (code.length !== 6) throw new Error('Entre le code à 6 chiffres.');
          if (pw.length < 8) throw new Error('Mot de passe : 8 caractères minimum.');
          msg.textContent = 'Vérification…';
          const v = await post(ACCOUNT, { action: 'verify-code', email, code, purpose: 'add-email' });
          await post(ACCOUNT, { action: 'add-email', verifiedToken: v.verifiedToken, password: pw }, true);
          msg.textContent = 'E-mail ajouté ! Tu peux maintenant te connecter par e-mail.';
          sessionStorage.removeItem('mou_offer_addemail');
          setTimeout(closeLater, 1400);
        }
      } catch (err) { msg.textContent = err.message || 'Erreur. Réessaie.'; }
      finally { btn.disabled = false; }
    });
  }

  // vue par défaut : connexion e-mail
  show(login);
  $('#mouAdminToggle')?.addEventListener('click', () => { const p = $('#mouAdminPanel'); if (p) p.hidden = !p.hidden; });
})();
