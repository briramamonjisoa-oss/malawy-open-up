// HASH — comptes par e-mail : code de vérification, inscription Joueur/Membre, connexion,
// mot de passe oublié, et ajout e-mail aux anciens comptes UID+PIN. Mots de passe hachés (scrypt+sel).
const crypto = require('crypto');
const db = require('../../src/db/index.js');
const { verifyPlayer } = require('./auth');
const { sendCode } = require('./_mailer');
const achievements = require('./achievements');
const { queuePlayerEventNotification } = require('./notifications');

const env = () => globalThis.__MOU_ENV || process.env;
const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (c, o) => ({ statusCode: c, headers, body: JSON.stringify(o) });

const sign = data => { const payload = Buffer.from(JSON.stringify(data)).toString('base64url'); const s = env().ADMIN_CODE; if (!s) throw new Error('ADMIN_CODE absent du Worker.'); return payload + '.' + crypto.createHmac('sha256', s).update(payload).digest('base64url'); };
const verifyToken = (token, role) => { try { const s = env().ADMIN_CODE; const [p, sig] = String(token || '').split('.'); if (!p || !sig) return null; const exp = crypto.createHmac('sha256', s).update(p).digest('base64url'); const a = Buffer.from(sig), b = Buffer.from(exp); if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null; const d = JSON.parse(Buffer.from(p, 'base64url').toString()); return (d.role === role && d.exp > Date.now()) ? d : null; } catch { return null; } };
const scrypt = (v, salt) => crypto.scryptSync(v, salt, 64).toString('hex');
const makeHash = v => { const salt = crypto.randomBytes(16).toString('hex'); return salt + '$' + scrypt(v, salt); };
const checkHash = (v, stored) => { try { const [s, h] = String(stored || '').split('$'); if (!s || !h) return false; const a = Buffer.from(scrypt(v, s), 'hex'), b = Buffer.from(h, 'hex'); return a.length === b.length && crypto.timingSafeEqual(a, b); } catch { return false; } };
const normEmail = e => String(e || '').trim().toLowerCase();
const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const sessionToken = id => sign({ role: 'player', pinAuth: 1, id, exp: Date.now() + 10 * 365 * 24 * 60 * 60 * 1000 });
const clientIp = event => (String(event.headers?.['cf-connecting-ip'] || event.headers?.['x-forwarded-for'] || '').split(',')[0].trim()) || 'ip';

async function verifyFF(uid) {
  const key = env().FREE_FIRE_API_KEY; if (!key) return { error: 'FF indisponible' };
  const u = new URL('https://siambhau69.eu.cc/freefireinfo/bhau'); u.searchParams.set('uid', uid); u.searchParams.set('region', 'ME'); u.searchParams.set('key', key);
  try { const r = await fetch(u.toString(), { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) }); const d = await r.json().catch(() => ({})); if (!r.ok || d.error || String(d.basicInfo?.accountId || '') !== uid) return { error: 'UID introuvable' }; return { profile: d }; } catch (e) { return { error: 'FF indisponible' }; }
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return json(405, { error: 'Méthode non autorisée' });
  try {
    const x = JSON.parse(event.body || '{}'), action = x.action, ip = clientIp(event);

    if (action === 'send-code') {
      const email = normEmail(x.email), purpose = ['signup', 'reset', 'add-email'].includes(x.purpose) ? x.purpose : 'signup';
      if (!emailOk(email)) return json(400, { error: 'Adresse e-mail invalide.' });
      if (await db.incrAuthAttempt('send:' + ip, 3600000) > 20) return json(429, { error: 'Trop de demandes. Réessaie plus tard.' });
      const existing = await db.findPlayerByEmail(email);
      if (purpose === 'signup' && existing) return json(409, { error: 'Un compte existe déjà avec cet e-mail. Connecte-toi.' });
      if (purpose === 'reset' && !existing) return json(200, { success: true }); // on ne révèle pas l'absence de compte
      const last = await db.getLatestEmailCode(email, purpose);
      if (last && Date.now() - (Date.parse(last.created_at || 0) || 0) < 45000) return json(429, { error: 'Attends un instant avant de redemander un code.' });
      const code = '' + Math.floor(100000 + Math.random() * 900000);
      await db.deleteEmailCodes(email, purpose);
      await db.createEmailCode({ email, codeHash: makeHash(code), purpose, expiresAt: new Date(Date.now() + 10 * 60000).toISOString(), ip });
      try { await sendCode(email, code, purpose); } catch (e) { return json(502, { error: 'Impossible d’envoyer l’e-mail pour le moment. Réessaie.', detail: String(e && e.message || e).slice(0, 180) }); }
      return json(200, { success: true });
    }

    if (action === 'verify-code') {
      const email = normEmail(x.email), purpose = ['signup', 'reset', 'add-email'].includes(x.purpose) ? x.purpose : 'signup', code = String(x.code || '').trim();
      const rec = await db.getLatestEmailCode(email, purpose);
      if (!rec) return json(400, { error: 'Demande un nouveau code.' });
      if ((Date.parse(rec.expires_at || 0) || 0) < Date.now()) return json(400, { error: 'Code expiré, demande-en un nouveau.' });
      if (Number(rec.attempts || 0) >= 5) return json(429, { error: 'Trop d’essais. Demande un nouveau code.' });
      if (!checkHash(code, rec.code_hash)) { await db.bumpEmailCodeAttempt(rec.airtable_id); return json(400, { error: 'Code incorrect.' }); }
      return json(200, { success: true, verifiedToken: sign({ role: 'verified', email, purpose, exp: Date.now() + 15 * 60000 }) });
    }

    if (action === 'signup') {
      const v = verifyToken(x.verifiedToken, 'verified'); if (!v || v.purpose !== 'signup') return json(401, { error: 'Vérification e-mail requise.' });
      const email = normEmail(v.email);
      if (await db.findPlayerByEmail(email)) return json(409, { error: 'Compte déjà existant.' });
      const accountType = x.accountType === 'member' ? 'member' : 'player';
      const password = String(x.password || ''); if (password.length < 8) return json(400, { error: 'Mot de passe : 8 caractères minimum.' });
      const pseudo = String(x.pseudo || '').trim(); if (!/^[A-Za-z0-9_À-ɏ ]{3,20}$/.test(pseudo)) return json(400, { error: 'Pseudo : 3 à 20 caractères.' });
      if (await db.isPseudoTaken(pseudo, '')) return json(409, { error: 'Ce pseudo est déjà pris.' });
      const bd = String(x.birthDate || ''); const age = bd ? ((Date.now() - (Date.parse(bd) || Date.now())) / (365.25 * 86400000)) : 0;
      if (!bd || !(age >= 13)) return json(400, { error: 'Tu dois avoir au moins 13 ans.' });
      const interests = Array.isArray(x.interests) ? x.interests.filter(s => typeof s === 'string').slice(0, 12) : [];
      if (interests.length < 3) return json(400, { error: 'Choisis au moins 3 centres d’intérêt.' });
      const fields = {
        'Type de compte': accountType, 'Email': email, 'Email vérifié': 1, 'Mot de passe hash': makeHash(password),
        'Nom affiché MALAWY': pseudo, 'Pseudo Free Fire': pseudo, 'Prénom': String(x.firstName || '').slice(0, 40), 'Nom': String(x.lastName || '').slice(0, 40),
        'Genre': ['f', 'h', 'n'].includes(x.gender) ? x.gender : 'n', 'Date de naissance': bd, 'Ville': String(x.city || '').slice(0, 60),
        'Centres intérêt': JSON.stringify(interests), 'Bio': String(x.bio || '').slice(0, 300),
        'Photo': /^https:\/\//i.test(x.photo || '') ? x.photo : '', 'Statut inscription': 'Accepté',
        'Pseudo changé le': new Date().toISOString()
      };
      if (accountType === 'player') {
        const uid = String(x.uid || '').trim(); if (!/^[0-9]{5,40}$/.test(uid)) return json(400, { error: 'UID Free Fire invalide.' });
        if ((await db.findPlayersByUid(uid)).length) return json(409, { error: 'Cet UID a déjà un compte.' });
        const ff = await verifyFF(uid); if (ff.error) return json(422, { error: 'Profil Free Fire introuvable. Vérifie ton UID.' });
        fields['ID Free Fire'] = uid; fields['Profil Free Fire JSON'] = JSON.stringify(ff.profile); fields['Profil Free Fire synchronisé le'] = new Date().toISOString();
      }
      const player = await db.createPlayer(fields);
      if (!player || !player.id) throw new Error('Création du compte impossible.');
      await db.deleteEmailCodes(email, 'signup');
      try { await achievements.unlock(player.id, 'welcome'); } catch (e) {}
      try { await queuePlayerEventNotification(player.id, 'Bienvenue sur HASH !', 'Ton compte est créé. Bonne découverte !', '/#profile', 'welcome-acct:' + player.id); } catch (e) {}
      return json(200, { success: true, token: sessionToken(player.id), accountType });
    }

    if (action === 'login') {
      const email = normEmail(x.email), password = String(x.password || '');
      if (await db.incrAuthAttempt('login:' + email, 900000) > 10) return json(429, { error: 'Trop d’essais. Réessaie dans 15 minutes.' });
      if (await db.incrAuthAttempt('login-ip:' + ip, 900000) > 50) return json(429, { error: 'Trop d’essais. Réessaie plus tard.' });
      const rec = await db.findPlayerByEmail(email), f = (rec && rec.fields) || {};
      if (!rec || !f['Mot de passe hash'] || !checkHash(password, f['Mot de passe hash'])) return json(401, { error: 'E-mail ou mot de passe incorrect.' });
      return json(200, { success: true, token: sessionToken(rec.id), accountType: f['Type de compte'] || 'player' });
    }

    if (action === 'reset') {
      const v = verifyToken(x.verifiedToken, 'verified'); if (!v || v.purpose !== 'reset') return json(401, { error: 'Vérification requise.' });
      const email = normEmail(v.email), np = String(x.newPassword || ''); if (np.length < 8) return json(400, { error: 'Mot de passe : 8 caractères minimum.' });
      const rec = await db.findPlayerByEmail(email); if (!rec) return json(404, { error: 'Compte introuvable.' });
      await db.updatePlayer(rec.id, { 'Mot de passe hash': makeHash(np) });
      await db.deleteEmailCodes(email, 'reset');
      return json(200, { success: true, token: sessionToken(rec.id) });
    }

    if (action === 'add-email') {
      const session = verifyPlayer(event); if (!session) return json(401, { error: 'Session expirée.' });
      const v = verifyToken(x.verifiedToken, 'verified'); if (!v || v.purpose !== 'add-email') return json(401, { error: 'Vérifie ton e-mail.' });
      const email = normEmail(v.email), password = String(x.password || ''); if (password.length < 8) return json(400, { error: 'Mot de passe : 8 caractères minimum.' });
      if (await db.findPlayerByEmail(email)) return json(409, { error: 'Cet e-mail est déjà utilisé.' });
      await db.updatePlayer(session.id, { 'Email': email, 'Email vérifié': 1, 'Mot de passe hash': makeHash(password) });
      await db.deleteEmailCodes(email, 'add-email');
      return json(200, { success: true });
    }

    return json(400, { error: 'Action inconnue' });
  } catch (e) { return json(500, { error: e.message }); }
};
