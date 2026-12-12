// COMPAGNON HASH — étape 2 : questions à l'IA (Workers AI). Auth joueur obligatoire.
// Offre gratuite 10 000 neurones/jour pour TOUTE l'app : garde-fous stricts, coupure nette.
// On ne stocke JAMAIS le texte des questions ni l'audio — seulement des compteurs.
const { verifyPlayer } = require('./auth');
const db = require('../../src/db/index.js');
const CATALOG = require('../../src/companion/guide-map.js');

const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (code, obj) => ({ statusCode: code, headers, body: JSON.stringify(obj) });

// Modèles Workers AI choisis (voir plan : les moins chers/adaptés FR+MG).
const M_STT = '@cf/openai/whisper-large-v3-turbo';
const M_CHAT = '@cf/meta/llama-3.1-8b-instruct-fp8-fast';
const M_TTS = '@cf/myshell-ai/melotts';

// Estimations de neurones (conservatrices) stockées pour le garde-fou global.
const N_TEXT = 10, N_VOICE = 28, N_TTS = 10;
const GLOBAL_DAILY_CAP = 8000;           // coupure globale (< 10 000 gratuit)
const LIMITS = { free: { text: 10, voice: 5 }, premium: { text: 50, voice: 30 } };

const PERSONAS = {
  maki: 'Maki, un lémurien joyeux et enthousiaste',
  cameleon: 'le Caméléon, calme et posé',
  tortue: 'la Tortue radiée, patiente et sage',
  zebu: 'le Zébu, fort et énergique',
  ayeaye: 'l’Aye-aye, mystérieux et malin',
  fossa: 'le Fossa doré, fier et royal'
};

const today = () => new Date().toISOString().slice(0, 10);
const b64len = s => Math.floor(String(s || '').replace(/^data:[^,]*,/, '').length * 3 / 4);

function compactCatalog() {
  return CATALOG.map(e => '- ' + e.id + ' — ' + e.title + ' (' + (e.keywords || []).slice(0, 4).join(', ') + ')').join('\n');
}
function systemPrompt(petId, ctx) {
  const who = PERSONAS[petId] || PERSONAS.maki;
  return [
    'Tu es ' + who + ', le compagnon de l’application HASH (communauté e-sport Free Fire à Madagascar).',
    'Tu parles à ' + (ctx.pseudo || 'un joueur') + '. Réponds TOUJOURS dans la langue de la question (français ou malgache).',
    'Si la question est en malgache et que tu n’es pas sûr de bien comprendre, demande gentiment de reformuler ou d’écrire.',
    'Réponses TRÈS COURTES : 3 phrases maximum, ton amical, tutoiement, 1 emoji maximum.',
    'Tu connais UNIQUEMENT ces fonctions de l’app (n’en invente JAMAIS d’autres) :',
    compactCatalog(),
    'Si la question correspond à l’une de ces fonctions, explique brièvement ET ajoute à la toute fin, seul sur une nouvelle ligne : [GUIDE:<id>] (l’id exact). Sinon, n’ajoute aucun tag.',
    'Refuse poliment tout ce qui est dangereux, haineux ou sexuel. Pas de conseils médicaux ni juridiques : propose d’en parler à une personne de confiance.',
    ctx.info ? ('Contexte (à n’utiliser que si utile) : ' + ctx.info) : ''
  ].filter(Boolean).join('\n');
}
function extractGuide(text) {
  const m = String(text || '').match(/\[GUIDE:\s*([a-z0-9-]+)\s*\]/i);
  let guideId = null;
  if (m && CATALOG.some(e => e.id === m[1])) guideId = m[1];
  const answer = String(text || '').replace(/\n?\[GUIDE:[^\]]*\]/i, '').trim();
  return { answer, guideId };
}
async function buildContext(playerId, fields) {
  const pseudo = String(fields['Pseudo Free Fire'] || 'joueur');
  const bits = [];
  try { const rels = await db.listRelationsForPlayer(playerId); const pend = (rels || []).filter(r => { const f = r.fields || r; return (f['Statut'] === 'En attente' || f.status === 'En attente'); }).length; if (pend) bits.push(pend + ' demande(s) d’ami en attente'); } catch (e) {}
  try { const sg = await db.listTournamentSignups(); const uid = String(fields['ID Free Fire'] || ''); const mine = (sg || []).some(r => { const f = r.fields || {}; return ['ID joueur 1', 'ID joueur 2', 'ID joueur 3', 'ID joueur 4'].some(k => String(f[k] || '') === uid); }); if (mine) bits.push('inscrit à un tournoi'); } catch (e) {}
  return { pseudo, info: bits.join(' ; ') };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return json(405, { error: 'Méthode non autorisée' });
  const AI = (globalThis.__MOU_ENV || {}).AI;
  try {
    const session = verifyPlayer(event);
    if (!session) return json(401, { error: 'Session joueur expirée. Reconnecte-toi.' });

    const x = JSON.parse(event.body || '{}');
    const mode = x.mode === 'voice' ? 'voice' : x.mode === 'tts' ? 'tts' : x.mode === 'reply' ? 'reply' : x.mode === 'history' ? 'history' : x.mode === 'clear' ? 'clear' : 'ask';
    const day = today();

    // Historique du chat (ne nécessite pas l'IA).
    if (mode === 'history') { const msgs = await db.listCompanionMessages(session.id, 60).catch(() => []); return json(200, { messages: (msgs || []).map(m => ({ role: m.role, text: m.text, guideId: m.guide_id || null, at: m.created_at })) }); }
    if (mode === 'clear') { await db.clearCompanionMessages(session.id).catch(() => {}); return json(200, { success: true }); }
    if (!AI) return json(503, { error: 'tired' });

    const rec = await db.getPlayerById(session.id);
    const fields = (rec && rec.fields) || {};
    const premium = !!(fields['Premium jusquau'] && Date.parse(fields['Premium jusquau']) > Date.now());
    const lim = premium ? LIMITS.premium : LIMITS.free;

    // Garde-fou GLOBAL (toute l'app) — coupure nette.
    let globalN = 0; try { globalN = await db.getGlobalNeurons(day); } catch (e) {}
    if (globalN >= GLOBAL_DAILY_CAP) return json(429, { error: 'tired' });

    const usage = await db.getCompanionUsage(session.id, day).catch(() => ({ text_count: 0, voice_count: 0 }));

    // ---- MeloTTS : lire une réponse à voix haute (à la demande) ----
    if (mode === 'tts') {
      const txt = String(x.text || '').slice(0, 600).trim();
      if (!txt) return json(400, { error: 'Rien à lire.' });
      try {
        const out = await AI.run(M_TTS, { prompt: txt, lang: 'fr' });
        await db.bumpCompanionUsage(session.id, day, { neurons: N_TTS }).catch(() => {});
        return json(200, { audio: out.audio || '', mime: 'audio/mpeg' });
      } catch (e) { return json(429, { error: 'tired' }); }
    }

    // ---- Aide-moi à répondre (vie privée : seulement le dernier message reçu) ----
    if (mode === 'reply') {
      if (usage.text_count >= lim.text) return json(429, { error: 'limit-user', kind: 'text', premium });
      const last = String(x.lastMessage || '').slice(0, 500).trim();
      if (!last) return json(400, { error: 'Aucun message à traiter.' });
      const sys = 'Tu aides un joueur à répondre à un message privé reçu. Propose 2 ou 3 réponses courtes, naturelles et polies, dans la MÊME langue que le message. Donne UNIQUEMENT les réponses, une par ligne, sans numéro ni guillemets.';
      try {
        const r = await AI.run(M_CHAT, { messages: [{ role: 'system', content: sys }, { role: 'user', content: 'Message reçu : "' + last + '"' }], max_tokens: 160, temperature: 0.6 });
        const suggestions = String(r.response || '').split('\n').map(s => s.replace(/^[-*\d.)\s]+/, '').replace(/^["«]|["»]$/g, '').trim()).filter(Boolean).slice(0, 3);
        await db.bumpCompanionUsage(session.id, day, { text: 1, neurons: N_TEXT }).catch(() => {});
        return json(200, { suggestions, remaining: { text: Math.max(0, lim.text - usage.text_count - 1), voice: Math.max(0, lim.voice - usage.voice_count) } });
      } catch (e) { return json(429, { error: 'tired' }); }
    }

    // ---- Question vocale : Whisper puis chat ----
    let question = '', transcript = null, isVoice = false;
    if (mode === 'voice') {
      isVoice = true;
      if (usage.voice_count >= lim.voice) return json(429, { error: 'limit-user', kind: 'voice', premium });
      if (Number(x.dur || 0) > 20) return json(400, { error: 'too-long' });
      const audio = String(x.audio || '').replace(/^data:[^,]*,/, '');
      if (!audio) return json(400, { error: 'Audio manquant.' });
      if (b64len(audio) > 700 * 1024) return json(400, { error: 'too-heavy' });
      try {
        const tr = await AI.run(M_STT, { audio });
        transcript = String(tr.text || '').trim();
      } catch (e) { return json(429, { error: 'tired' }); }
      if (!transcript) return json(200, { answer: 'Je n’ai pas bien entendu 🙉 Tu peux répéter ou écrire ta question ?', guideId: null, transcript: '', remaining: { text: Math.max(0, lim.text - usage.text_count), voice: Math.max(0, lim.voice - usage.voice_count) } });
      question = transcript;
    } else {
      if (usage.text_count >= lim.text) return json(429, { error: 'limit-user', kind: 'text', premium });
      question = String(x.text || '').slice(0, 500).trim();
      if (!question) return json(400, { error: 'Question vide.' });
    }

    // ---- Chat (réponse courte, style du compagnon) ----
    const ctx = await buildContext(session.id, fields);
    const petId = ['maki', 'cameleon', 'tortue', 'zebu', 'ayeaye', 'fossa'].includes(fields['Compagnon']) ? fields['Compagnon'] : 'maki';
    let answer = '', guideId = null;
    // Contexte : les 6 derniers échanges (12 messages) pour une vraie conversation.
    let hist = [];
    try { const prev = await db.listCompanionMessages(session.id, 12); hist = (prev || []).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.text || '') })); } catch (e) {}
    try {
      const r = await AI.run(M_CHAT, { messages: [{ role: 'system', content: systemPrompt(petId, ctx) }, ...hist, { role: 'user', content: question }], max_tokens: 200, temperature: 0.4 });
      const parsed = extractGuide(r.response || '');
      answer = parsed.answer || 'Hmm, je n’ai pas bien compris 🤔 Tu peux reformuler ?';
      guideId = parsed.guideId;
    } catch (e) { return json(429, { error: 'tired' }); }

    await db.bumpCompanionUsage(session.id, day, isVoice ? { voice: 1, neurons: N_VOICE } : { text: 1, neurons: N_TEXT }).catch(() => {});
    // Historique (texte uniquement, jamais l'audio).
    try { await db.addCompanionMessage(session.id, 'user', question); await db.addCompanionMessage(session.id, 'assistant', answer, guideId); } catch (e) {}
    const remaining = {
      text: Math.max(0, lim.text - usage.text_count - (isVoice ? 0 : 1)),
      voice: Math.max(0, lim.voice - usage.voice_count - (isVoice ? 1 : 0))
    };
    return json(200, { answer, guideId, transcript, remaining });
  } catch (e) {
    return json(500, { error: e.message });
  }
};
