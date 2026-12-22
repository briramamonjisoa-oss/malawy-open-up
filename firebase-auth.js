// HASH — client Firebase Authentication (REST Identity Toolkit), sans SDK lourd.
// Utilisé pour l'inscription/connexion des MEMBRES par e-mail + lien de vérification.
// La clé Web Firebase est PUBLIQUE par nature (protégée côté console par les règles et
// les domaines autorisés). Projet : malawy-open-up-fdb78 (celui de google-services.json).
(() => {
  'use strict';
  if (window.MOU_FB) return;
  // Clé API du projet Firebase. Si la connexion renvoie « API key not valid », mets ici la
  // « Web API Key » (console Firebase → Paramètres du projet → Général) ou définis
  // window.MOU_FIREBASE_API_KEY avant ce script.
  const API_KEY = window.MOU_FIREBASE_API_KEY || 'AIzaSyClg89cyzdGPyEmFVklfrr_j3OQqLL6AMA';
  const IDP = 'https://identitytoolkit.googleapis.com/v1/accounts';
  const SECURE = 'https://securetoken.googleapis.com/v1/token';

  function message(code) {
    code = String(code || '');
    const map = [
      ['EMAIL_EXISTS', 'Un compte existe déjà avec cet e-mail. Connecte-toi.'],
      ['INVALID_LOGIN_CREDENTIALS', 'E-mail ou mot de passe incorrect.'],
      ['INVALID_PASSWORD', 'Mot de passe incorrect.'],
      ['EMAIL_NOT_FOUND', 'Aucun compte avec cet e-mail.'],
      ['INVALID_EMAIL', 'Adresse e-mail invalide.'],
      ['WEAK_PASSWORD', 'Mot de passe trop court (8 caractères minimum).'],
      ['TOO_MANY_ATTEMPTS_TRY_LATER', 'Trop d’essais. Réessaie plus tard.'],
      ['USER_DISABLED', 'Ce compte est désactivé.'],
      ['OPERATION_NOT_ALLOWED', 'Connexion par e-mail non activée côté Firebase.'],
      ['CONFIGURATION_NOT_FOUND', 'Authentification Firebase non activée. Dans la console Firebase (projet malawy-open-up-fdb78) : Authentication → Commencer, puis active le fournisseur « E-mail/Mot de passe ».'],
      ['API key not valid', 'Configuration Firebase à finaliser (clé Web / domaine autorisé).']
    ];
    for (const [k, v] of map) if (code.indexOf(k) === 0 || code.includes(k)) return v;
    return 'Erreur Firebase : ' + code;
  }

  async function call(path, body, base) {
    const r = await fetch((base || IDP) + path + '?key=' + API_KEY, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store'
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(message(d.error && d.error.message));
    return d;
  }

  window.MOU_FB = {
    signUp: (email, password) => call(':signUp', { email, password, returnSecureToken: true }),
    signIn: (email, password) => call(':signInWithPassword', { email, password, returnSecureToken: true }),
    sendVerify: (idToken) => call(':sendOobCode', { requestType: 'VERIFY_EMAIL', idToken }),
    sendReset: (email) => call(':sendOobCode', { requestType: 'PASSWORD_RESET', email }),
    lookup: (idToken) => call(':lookup', { idToken }),
    // true si l'e-mail du compte est vérifié (état serveur en direct).
    async isVerified(idToken) { try { const d = await call(':lookup', { idToken }); return !!(d.users && d.users[0] && d.users[0].emailVerified); } catch { return false; } },
    refresh: (refreshToken) => call('', { grant_type: 'refresh_token', refresh_token: refreshToken }, SECURE)
  };
})();
