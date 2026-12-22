// HASH — comptes MEMBRE via Firebase Authentication.
// Le client (firebase-auth.js) crée/valide l'utilisateur Firebase (e-mail + lien de
// vérification) et envoie l'ID token. Ici on VÉRIFIE l'ID token (RS256, clés publiques
// Google), on exige email_verified, puis on crée/relie le joueur en D1 via firebase_uid.
// Les Joueurs gardent l'ancienne inscription UID+PIN (register.js) — non géré ici.
const crypto = require('crypto');
const db = require('../../src/db/index.js');
const { verifyPlayer } = require('./auth');
const achievements = require('./achievements');
const { queuePlayerEventNotification } = require('./notifications');

const env = () => globalThis.__MOU_ENV || process.env;
const FIREBASE_PROJECT_ID = 'malawy-open-up-fdb78';
const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (c, o) => ({ statusCode: c, headers, body: JSON.stringify(o) });

const sign = data => { const payload = Buffer.from(JSON.stringify(data)).toString('base64url'); const s = env().ADMIN_CODE; if (!s) throw new Error('ADMIN_CODE absent du Worker.'); return payload + '.' + crypto.createHmac('sha256', s).update(payload).digest('base64url'); };
const sessionToken = id => sign({ role: 'player', pinAuth: 1, id, exp: Date.now() + 10 * 365 * 24 * 60 * 60 * 1000 });
const normEmail = e => String(e || '').trim().toLowerCase();

// ---- Vérification de l'ID token Firebase (JWT RS256, JWK Google, en cache 1 h) ----
let jwkCache = { keys: null, exp: 0 };
async function firebaseJwks() {
  if (jwkCache.keys && Date.now() < jwkCache.exp) return jwkCache.keys;
  const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  const d = await r.json();
  jwkCache = { keys: d.keys || [], exp: Date.now() + 3600 * 1000 };
  return jwkCache.keys;
}
function b64urlToBytes(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
function jsonFromB64url(s) { return JSON.parse(new TextDecoder().decode(b64urlToBytes(s))); }
async function verifyFirebaseIdToken(idToken) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) throw new Error('Jeton Firebase invalide.');
  const header = jsonFromB64url(parts[0]);
  const payload = jsonFromB64url(parts[1]);
  if (header.alg !== 'RS256') throw new Error('Algorithme de jeton non supporté.');
  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) throw new Error('Jeton Firebase : audience invalide.');
  if (payload.iss !== 'https://securetoken.google.com/' + FIREBASE_PROJECT_ID) throw new Error('Jeton Firebase : émetteur invalide.');
  if (!payload.sub) throw new Error('Jeton Firebase sans utilisateur.');
  if (payload.exp && payload.exp < now - 60) throw new Error('Jeton Firebase expiré. Reconnecte-toi.');
  const jwks = await firebaseJwks();
  const jwk = jwks.find(k => k.kid === header.kid);
  if (!jwk) throw new Error('Clé de signature Firebase introuvable.');
  const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  if (!ok) throw new Error('Signature du jeton Firebase invalide.');
  return payload; // { sub, email, email_verified, ... }
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return json(405, { error: 'Méthode non autorisée' });
  try {
    const x = JSON.parse(event.body || '{}'), action = x.action;

    if (action === 'signup') {
      let fb; try { fb = await verifyFirebaseIdToken(x.idToken); } catch (e) { return json(401, { error: e.message }); }
      if (!fb.email_verified) return json(403, { error: 'Vérifie d’abord ton e-mail (clique sur le lien reçu).' });
      const email = normEmail(fb.email), firebaseUid = fb.sub;
      if (await db.findPlayerByFirebaseUid(firebaseUid)) return json(409, { error: 'Ton compte est déjà créé. Connecte-toi.' });
      if (await db.findPlayerByEmail(email)) return json(409, { error: 'Un compte existe déjà avec cet e-mail.' });
      const pseudo = String(x.pseudo || '').trim(); if (!/^[A-Za-z0-9_.À-ÿ ]{3,20}$/.test(pseudo)) return json(400, { error: 'Pseudo : 3 à 20 caractères.' });
      if (await db.isPseudoTaken(pseudo, '')) return json(409, { error: 'Ce pseudo est déjà pris.' });
      const bd = String(x.birthDate || ''); const age = bd ? ((Date.now() - (Date.parse(bd) || Date.now())) / (365.25 * 86400000)) : 0;
      if (!bd || !(age >= 13)) return json(400, { error: 'Tu dois avoir au moins 13 ans.' });
      const interests = Array.isArray(x.interests) ? x.interests.filter(s => typeof s === 'string').slice(0, 12) : [];
      if (interests.length < 3) return json(400, { error: 'Choisis au moins 3 centres d’intérêt.' });
      const fields = {
        'Type de compte': 'member', 'Email': email, 'Email vérifié': 1, 'Firebase UID': firebaseUid,
        'Nom affiché MALAWY': pseudo, 'Pseudo Free Fire': pseudo, 'Prénom': String(x.firstName || '').slice(0, 40), 'Nom': String(x.lastName || '').slice(0, 40),
        'Genre': ['f', 'h', 'n'].includes(x.gender) ? x.gender : 'n', 'Date de naissance': bd, 'Ville': String(x.city || '').slice(0, 60),
        'Centres intérêt': JSON.stringify(interests), 'Bio': String(x.bio || '').slice(0, 300),
        'Photo': /^https:\/\//i.test(x.photo || '') ? x.photo : '', 'Statut inscription': 'Accepté', 'Pseudo changé le': new Date().toISOString()
      };
      const player = await db.createPlayer(fields);
      if (!player || !player.id) throw new Error('Création du compte impossible.');
      try { await achievements.unlock(player.id, 'welcome'); } catch (e) {}
      try { await queuePlayerEventNotification(player.id, 'Bienvenue sur HASH !', 'Ton compte est créé. Bonne découverte !', '/#profile', 'welcome-acct:' + player.id); } catch (e) {}
      return json(200, { success: true, token: sessionToken(player.id), accountType: 'member' });
    }

    if (action === 'login') {
      let fb; try { fb = await verifyFirebaseIdToken(x.idToken); } catch (e) { return json(401, { error: e.message }); }
      if (!fb.email_verified) return json(403, { error: 'Vérifie ton e-mail avant de te connecter.' });
      const email = normEmail(fb.email);
      let rec = await db.findPlayerByFirebaseUid(fb.sub);
      if (!rec) rec = await db.findPlayerByEmail(email);
      if (!rec) return json(404, { error: 'Aucun compte Membre lié à cet e-mail. Crée ton compte.' });
      const f = rec.fields || {};
      if (!f['Firebase UID'] || f['Email vérifié'] != 1) await db.updatePlayer(rec.id, { 'Firebase UID': fb.sub, 'Email': email, 'Email vérifié': 1 });
      return json(200, { success: true, token: sessionToken(rec.id), accountType: f['Type de compte'] || 'member' });
    }

    // Ancien compte UID+PIN : relier un e-mail Firebase vérifié au compte existant.
    if (action === 'add-email') {
      const session = verifyPlayer(event); if (!session) return json(401, { error: 'Session expirée.' });
      let fb; try { fb = await verifyFirebaseIdToken(x.idToken); } catch (e) { return json(401, { error: e.message }); }
      if (!fb.email_verified) return json(403, { error: 'Vérifie ton e-mail (clique sur le lien reçu).' });
      const email = normEmail(fb.email);
      const other = await db.findPlayerByFirebaseUid(fb.sub) || await db.findPlayerByEmail(email);
      if (other && other.id !== session.id) return json(409, { error: 'Cet e-mail est déjà utilisé par un autre compte.' });
      await db.updatePlayer(session.id, { 'Email': email, 'Email vérifié': 1, 'Firebase UID': fb.sub });
      return json(200, { success: true });
    }

    return json(400, { error: 'Action inconnue' });
  } catch (e) { return json(500, { error: e.message }); }
};
