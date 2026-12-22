// HASH — écran d'accès.
//  • Connexion MEMBRE : e-mail + mot de passe via Firebase (firebase-auth.js) → ID token
//    vérifié par le Worker (/account login).
//  • « Mot de passe oublié » : lien Firebase (sendPasswordResetEmail).
//  • Inscription JOUEUR : ancienne fiche (UID Free Fire + PIN + photo), NOTIFICATIONS
//    OBLIGATOIRES (bouton « Activer les notifications » à cliquer avant d'envoyer), via
//    /.netlify/functions/register — comportement d'origine.
//  • Connexion JOUEUR : UID + PIN (ancien compte) via /player-account.
//  • Migration douce : un ancien compte UID+PIN peut relier un e-mail Firebase vérifié.
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const API = /^(localhost|127\.0\.0\.1|\[::1\]?)$/.test(location.hostname) ? '' : 'https://malawy-open-up.briramamonjisoa.workers.dev';
  const ACCOUNT = API + '/.netlify/functions/account';
  const PLAYER = API + '/.netlify/functions/player-account';
  const REGISTER = API + '/.netlify/functions/register';

  const login = $('#playerLoginForm');    // e-mail + mot de passe (Membre)
  const legacy = $('#legacyLoginForm');    // UID + PIN (ancien compte Joueur)
  const forgot = $('#forgotForm');         // mot de passe oublié (Firebase)
  const signup = $('#playerSignupForm');   // inscription Joueur (ancienne fiche)
  if (!login) return;

  function show(form) { [login, legacy, forgot, signup].forEach(f => { if (f) f.hidden = f !== form; }); }

  async function post(url, body, auth) {
    const headers = { 'Content-Type': 'application/json' };
    if (auth) headers.Authorization = 'Bearer ' + (localStorage.getItem('mou_player_token') || '');
    const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), cache: 'no-store' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw new Error(d.error || 'Erreur serveur (' + r.status + ').');
    return d;
  }

  // ---------------- bascules de vue ----------------
  document.addEventListener('click', e => {
    const b = e.target.closest('#showSignup, #showLogin, #mouForgotLink, #mouLegacyLink, #mouLegacyBack, #mouForgotBack, #mouTogglePw, #mouTogglePin');
    if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (b.id === 'showSignup') { if (window.MOU_OPEN_SIGNUP) window.MOU_OPEN_SIGNUP(); return; }
    if (b.id === 'mouForgotLink') return show(forgot);
    if (b.id === 'mouLegacyLink') return show(legacy);
    if (b.id === 'mouLegacyBack' || b.id === 'mouForgotBack' || b.id === 'showLogin') return show(login);
    if (b.id === 'mouTogglePw') { const i = $('#mouLoginPw'); if (i) i.type = i.type === 'password' ? 'text' : 'password'; return; }
    if (b.id === 'mouTogglePin') { const i = $('#mouLoginPin'); if (i) i.type = i.type === 'password' ? 'text' : 'password'; return; }
  }, true);

  // ---------------- notifications obligatoires (inscription Joueur) ----------------
  // Case à cocher OBLIGATOIRE : la cocher déclenche la demande d'autorisation + l'abonnement
  // push. Si l'autorisation OS est refusée, on la décoche (impossible d'envoyer sans token).
  let signupNotification = null;
  const notifChk = $('#mouSignupEnableNotifications');
  const notifStatus = $('#mouSignupNotificationStatus');
  const NOTIF_HINT = 'Coche la case pour activer les notifications avant d’envoyer ta demande.';
  function appKey() { const k = 'BBpVJbMZlNL6Zf9zNlaU7MuWUFqPKGJFEVmxCq9Oe86W1UpfoYo-Ql4YoyUt8P_RhLVGAiDtl1kXHisuyAGINwI'.replace(/-/g, '+').replace(/_/g, '/'); const raw = atob(k + '='.repeat((4 - k.length % 4) % 4)); return Uint8Array.from(raw, c => c.charCodeAt(0)); }
  function waitFcm() { const g = window.MalawyNotifications && window.MalawyNotifications.getAndroidFcmToken; if (typeof g !== 'function') return Promise.reject(new Error('Service Firebase non prêt. Ferme puis rouvre HASH.')); return g(); }
  async function prepareBrowserNotifications() {
    if (!window.isSecureContext || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('Notifications non prises en charge ici. Ouvre HASH dans Chrome ou l’appli Android.');
    if (await Notification.requestPermission() !== 'granted') throw new Error('Autorisation refusée. Autorise les notifications pour HASH puis réessaie.');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appKey() });
    return { subscription: sub.toJSON() };
  }
  async function prepareSignupNotifications() {
    if (window.MalawyAndroid && typeof window.MalawyAndroid.requestFcmToken === 'function') return { fcmToken: await waitFcm() };
    return prepareBrowserNotifications();
  }
  async function activateNotifications() {
    if (notifStatus) notifStatus.textContent = 'Activation des notifications…';
    try {
      if (window.MalawyAndroid && window.MalawyAndroid.areNotificationsEnabled && !window.MalawyAndroid.areNotificationsEnabled()) throw new Error('Notifications désactivées pour HASH. Autorise-les dans les paramètres Android.');
      signupNotification = await prepareSignupNotifications();
      if (notifChk) notifChk.checked = true;
      if (notifStatus) notifStatus.textContent = '✓ Notifications activées. Tu peux envoyer ta demande.';
    } catch (err) {
      signupNotification = null;
      if (notifChk) notifChk.checked = false;
      if (notifStatus) notifStatus.textContent = err.message || 'Activation impossible. Recoche la case pour réessayer.';
    }
  }
  if (notifChk) notifChk.addEventListener('change', () => {
    if (notifChk.checked) activateNotifications();
    else { signupNotification = null; if (notifStatus) notifStatus.textContent = NOTIF_HINT; }
  });
  async function uploadPhoto(file) {
    if (!file || !file.size) throw new Error('Ajoute une photo de profil pour continuer.');
    const fd = new FormData(); fd.append('file', file); fd.append('upload_preset', 'malawy_photos');
    const r = await fetch('https://api.cloudinary.com/v1_1/owc0mtlg/image/upload', { method: 'POST', body: fd });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.secure_url) throw new Error('La photo n’a pas pu être envoyée. Vérifie ta connexion.');
    return d.secure_url;
  }

  // ---------------- soumissions (capture, prioritaire) ----------------
  document.addEventListener('submit', async e => {
    const form = e.target;
    if (form !== login && form !== legacy && form !== forgot && form !== signup) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      if (form === login) await doEmailLogin(form);
      else if (form === legacy) await doLegacyLogin(form);
      else if (form === forgot) await doForgot(form);
      else if (form === signup) await doPlayerSignup(form);
    } catch (err) { const msg = form.querySelector('.mou-auth-message'); if (msg) msg.textContent = err.message || 'Erreur réseau. Réessaie.'; }
    finally { if (btn) btn.disabled = false; }
  }, true);

  async function doEmailLogin(form) {
    const msg = $('#gateMsg'); const f = new FormData(form);
    if (!window.MOU_FB) throw new Error('Service de connexion indisponible. Réessaie plus tard.');
    msg.textContent = 'Connexion en cours…';
    const cred = await window.MOU_FB.signIn(String(f.get('email') || '').trim(), String(f.get('password') || ''));
    if (!(await window.MOU_FB.isVerified(cred.idToken))) {
      try { await window.MOU_FB.sendVerify(cred.idToken); } catch (e) {}
      throw new Error('Ton e-mail n’est pas encore vérifié. On vient de te renvoyer le lien — clique-le puis reconnecte-toi.');
    }
    const out = await post(ACCOUNT, { action: 'login', idToken: cred.idToken });
    localStorage.setItem('mou_player_token', out.token);
    msg.textContent = 'Connexion réussie. Ouverture de ton profil…';
    window.dispatchEvent(new Event('mou:player-auth'));
  }

  async function doLegacyLogin(form) {
    const msg = $('#legacyMsg'); const f = new FormData(form);
    msg.textContent = 'Vérification…';
    const out = await post(PLAYER, { playerId: String(f.get('playerId') || '').trim(), pin: String(f.get('pin') || '') });
    localStorage.setItem('mou_player_token', out.token);
    sessionStorage.setItem('mou_offer_addemail', '1');
    msg.textContent = 'Connexion réussie.';
    window.dispatchEvent(new Event('mou:player-auth'));
  }

  async function doForgot(form) {
    const msg = $('#forgotMsg'); const email = String(new FormData(form).get('email') || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Adresse e-mail invalide.');
    if (!window.MOU_FB) throw new Error('Service indisponible. Réessaie plus tard.');
    msg.textContent = 'Envoi du lien…';
    try { await window.MOU_FB.sendReset(email); } catch (e) { /* on ne révèle pas si le compte existe */ }
    msg.textContent = 'Si un compte existe, un lien de réinitialisation vient d’être envoyé. Regarde aussi tes spams.';
  }

  async function doPlayerSignup(form) {
    const msg = $('#signupMsg'); const f = new FormData(form);
    if (!signupNotification) throw new Error('Coche la case « recevoir les notifications » et autorise-les avant d’envoyer ta demande.');
    const uid = String(f.get('playerId') || '').trim(), pin = String(f.get('pin') || '');
    if (!/^[0-9]{5,40}$/.test(uid)) throw new Error('Entre un UID Free Fire valide.');
    if (!/^[0-9]{4,8}$/.test(pin)) throw new Error('Le PIN doit contenir 4 à 8 chiffres.');
    msg.textContent = 'Envoi de ta photo…';
    const photo = await uploadPhoto(f.get('photo'));
    msg.textContent = 'Vérification de ton UID Free Fire…';
    const out = await post(REGISTER, { playerId: uid, pin, photo, ...signupNotification });
    if (!out.token) throw new Error('Compte créé. Connecte-toi avec ton UID et ton PIN.');
    localStorage.setItem('mou_player_token', out.token);
    msg.textContent = out.message || 'Profil vérifié ! Bienvenue sur HASH.';
    window.dispatchEvent(new Event('mou:player-auth'));
    window.dispatchEvent(new Event('mou:signup-success'));
    form.reset(); signupNotification = null;
    if (notifChk) notifChk.checked = false;
    if (notifStatus) notifStatus.textContent = NOTIF_HINT;
  }

  // ---------------- migration douce : relier un e-mail (Firebase) à un ancien compte ----------------
  window.addEventListener('mou:player-auth', () => {
    if (sessionStorage.getItem('mou_offer_addemail') !== '1') return;
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      const self = window.MOU_SELF && window.MOU_SELF();
      if (self) { clearInterval(timer); if (!self.email) offerAddEmail(); else sessionStorage.removeItem('mou_offer_addemail'); }
      else if (tries > 30) clearInterval(timer);
    }, 200);
  });

  let aeOv = null;
  function offerAddEmail() {
    if (aeOv) { aeOv.classList.add('open'); return; }
    const ov = document.createElement('div');
    ov.id = 'mouAddEmailOverlay'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.style.cssText = 'position:fixed;inset:0;z-index:120450;display:grid;place-items:center;padding:20px;background:rgba(5,5,6,.82)';
    ov.innerHTML = '<div class="mou-auth-card" style="max-width:380px;width:100%"><p class="mou-auth-kicker">SÉCURISE TON COMPTE</p>' +
      '<h1 style="font-size:22px">Ajoute un e-mail</h1>' +
      '<p class="mou-auth-subtitle">Relie un e-mail et un mot de passe à ton compte pour te connecter plus facilement.</p>' +
      '<form id="mouAddEmailForm" class="form access-form mou-auth-form">' +
      '<label class="mou-auth-field"><span>ADRESSE E-MAIL</span><input name="email" type="email" required placeholder="exemple@gmail.com"></label>' +
      '<label class="mou-auth-field"><span>MOT DE PASSE</span><input name="password" type="password" minlength="8" placeholder="8 caractères minimum"></label>' +
      '<p id="mouAddEmailHint" class="access-note" style="display:none">Ouvre le lien de vérification reçu par e-mail, puis touche « J’ai cliqué sur le lien ».</p>' +
      '<button class="primary mou-auth-submit" type="submit" id="mouAddEmailSubmit">Envoyer le lien de vérification</button>' +
      '<p id="mouAddEmailMsg" class="message mou-auth-message" aria-live="polite"></p>' +
      '<p class="mou-auth-create"><button type="button" id="mouAddEmailLater">Plus tard</button></p></form></div>';
    document.body.appendChild(ov); ov.classList.add('open'); aeOv = ov;
    const done = () => { ov.remove(); aeOv = null; sessionStorage.removeItem('mou_offer_addemail'); };
    ov.querySelector('#mouAddEmailLater').onclick = done;
    const form = ov.querySelector('#mouAddEmailForm'); form.dataset.stage = 'create'; let idToken = '';
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const msg = ov.querySelector('#mouAddEmailMsg'), btn = ov.querySelector('#mouAddEmailSubmit'), fd = new FormData(form);
      const email = String(fd.get('email') || '').trim(), pw = String(fd.get('password') || '');
      btn.disabled = true;
      try {
        if (!window.MOU_FB) throw new Error('Service indisponible.');
        if (form.dataset.stage === 'create') {
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Adresse e-mail invalide.');
          if (pw.length < 8) throw new Error('Mot de passe : 8 caractères minimum.');
          msg.textContent = 'Création et envoi du lien…';
          const u = await window.MOU_FB.signUp(email, pw); idToken = u.idToken;
          try { await window.MOU_FB.sendVerify(idToken); } catch (e) {}
          form.dataset.stage = 'verify';
          ov.querySelector('#mouAddEmailHint').style.display = '';
          btn.textContent = 'J’ai cliqué sur le lien';
          msg.textContent = 'Lien envoyé. Regarde aussi tes spams.';
        } else {
          msg.textContent = 'Vérification…';
          const fresh = await window.MOU_FB.signIn(email, pw);
          if (!(await window.MOU_FB.isVerified(fresh.idToken))) throw new Error('Pas encore vérifié. Ouvre le lien reçu puis réessaie.');
          await post(ACCOUNT, { action: 'add-email', idToken: fresh.idToken }, true);
          msg.textContent = 'E-mail ajouté ! Tu peux maintenant te connecter par e-mail.';
          sessionStorage.removeItem('mou_offer_addemail');
          setTimeout(done, 1400);
        }
      } catch (err) { msg.textContent = err.message || 'Erreur. Réessaie.'; }
      finally { btn.disabled = false; }
    });
  }

  show(login);
  $('#mouAdminToggle') && $('#mouAdminToggle').addEventListener('click', () => { const p = $('#mouAdminPanel'); if (p) p.hidden = !p.hidden; });
})();
