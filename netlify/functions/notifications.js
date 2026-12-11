const { verify, verifyPlayer } = require('./auth');
const { sendPush } = require('./push-crypto');
const { sendFcm } = require('./fcm');
const db = require('../../src/db/index.js');

// Toutes les tables lues/écrites ici passent par la couche d'accès
// (Airtable/D1 selon DB_BACKEND) : push, file et historique de notifications,
// joueurs, ainsi que Tournois + Inscriptions tournois (LOT D).
const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS'
};
const response = (status, data) => ({ statusCode: status, headers, body: JSON.stringify(data) });
const clean = value => String(value || '').trim();

// Type de notification (pour préférences) + conversation (pour sourdine), déduits
// du préfixe de la "Notification Key".
function notifMeta(key) {
  key = String(key || '');
  if (key.startsWith('message:')) { const p = key.split(':'); return { type: 'messages', conv: p[1] || '' }; }
  if (key.startsWith('guild-message:')) { const p = key.split(':'); return { type: 'messages', conv: (p[1] && p[2]) ? p[1] + ':' + p[2] : '' }; }
  if (key.startsWith('friend-request:') || key.startsWith('friend-accepted:')) return { type: 'requests', conv: '' };
  if (key.startsWith('tournament:')) return { type: 'tournaments', conv: '' };
  if (key.startsWith('achievement:')) return { type: 'achievements', conv: '' };
  if (key.startsWith('unblocked:')) return { type: 'unblocks', conv: '' };
  if (key.startsWith('guild-')) return { type: 'guild', conv: '' };
  return { type: 'admin', conv: '' };
}
function prefsFor(player) { try { const j = JSON.parse(player?.fields?.['Préférences notifications'] || '{}'); return (j && typeof j === 'object') ? j : {}; } catch { return {}; } }
function prefEnabled(prefs, type) { return type === 'admin' || prefs[type] !== false; }
function buildMuteSet(mutes) {
  const now = Date.now(), set = new Set();
  for (const m of (mutes || [])) {
    const until = m.muted_until;
    if (until === 'always' || (Date.parse(until) || 0) > now) set.add(m.player_airtable_id + '|' + m.conversation_key);
  }
  return set;
}

async function queuePlayerApproval(player) {
  try {
    const queued = await db.listNotificationQueue();
    if (queued.some(record => clean(record.fields?.['Notification Key']) === 'player-approved:' + player.id && clean(record.fields?.Status) !== 'Échec')) return;
    await db.createNotificationQueue({
      Title: 'Inscription acceptée !',
      Message: 'Bonne nouvelle ' + clean(player.pseudo) + ' ! Ton inscription à HASH a été acceptée. Tu peux maintenant accéder à ton profil.',
      URL: '/#profile',
      'Target type': 'player',
      'Target ID': player.id,
      'Scheduled At': new Date().toISOString(),
      Status: 'En attente',
      'Notification Key': 'player-approved:' + player.id
    });
  } catch (error) {
    console.error('Notification acceptation non planifiée:', error);
  }
}

async function queuePlayerEventNotification(playerId, title, message, url, key) {
  const id = clean(playerId), notificationKey = clean(key);
  if (!id || !notificationKey || !clean(title) || !clean(message)) return { queued: false };
  const queued = await db.listNotificationQueue();
  const existing = queued.find(record => clean(record.fields?.['Notification Key']) === notificationKey);
  if (existing && clean(existing.fields?.Status) !== 'Échec') return { queued: false, duplicate: true };
  const created = await db.createNotificationQueue({
    Title: clean(title).slice(0, 80),
    Message: clean(message).slice(0, 500),
    URL: clean(url) || '/#home',
    'Target type': 'player',
    'Target ID': id,
    'Scheduled At': new Date().toISOString(),
    Status: 'En attente',
    'Notification Key': notificationKey
  });
  const env = globalThis.__MOU_ENV || process.env;
  if ((env.VAPID_PRIVATE_KEY && env.VAPID_PUBLIC_KEY) || env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    await processScheduledNotifications(env);
  }
  return { queued: true, id: created.id || '' };
}

async function queuePlayersEventNotification(playerIds, title, message, url, keyPrefix) {
  const ids = [...new Set((playerIds || []).map(clean).filter(Boolean))];
  if (!ids.length || !clean(keyPrefix) || !clean(title) || !clean(message)) return { queued: 0 };
  const queued = await db.listNotificationQueue();
  const existing = new Set(queued
    .filter(record => clean(record.fields?.Status) !== 'Échec')
    .map(record => clean(record.fields?.['Notification Key'])));
  const rows = ids.filter(id => !existing.has(clean(keyPrefix) + ':' + id)).map(id => ({
    Title: clean(title).slice(0, 80),
    Message: clean(message).slice(0, 500),
    URL: clean(url) || '/#messages',
    'Target type': 'player',
    'Target ID': id,
    'Scheduled At': new Date().toISOString(),
    Status: 'En attente',
    'Notification Key': clean(keyPrefix) + ':' + id
  }));
  if (!rows.length) return { queued: 0, duplicate: true };
  await db.createNotificationQueueBatch(rows);
  const env = globalThis.__MOU_ENV || process.env;
  if ((env.VAPID_PRIVATE_KEY && env.VAPID_PUBLIC_KEY) || env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    await processScheduledNotifications(env);
  }
  return { queued: rows.length };
}

function playerIdsFromSignup(fields) {
  const ids = [];
  for (let i = 1; i <= 4; i++) {
    const uid = clean(fields['ID joueur ' + i]);
    if (uid) ids.push(uid);
  }
  for (let i = 1; i <= 2; i++) {
    const uid = clean(fields['ID remplaçant ' + i]);
    if (uid) ids.push(uid);
  }
  return ids;
}

async function tournamentRecipients(tournamentId, players) {
  const signups = await db.listTournamentSignups();
  const uids = new Set();
  for (const signup of signups) {
    const f = signup.fields || {};
    if (clean(f['ID tournoi']) !== tournamentId || f.Statut !== 'Acceptée') continue;
    for (const uid of playerIdsFromSignup(f)) uids.add(uid);
  }
  return players.filter(p => uids.has(clean(p.fields?.['ID Free Fire'])) && clean(p.fields?.['Statut inscription']).toLowerCase().startsWith('accept'));
}

async function dispatchQueueRecord(record, env, subscriptions, players, muteSet) {
  const f = record.fields || {};
  const targetType = clean(f['Target type']);
  const targetId = clean(f['Target ID']);
  const meta = notifMeta(f['Notification Key']);
  let recipients = [];

  if (targetType === 'player') {
    recipients = players.filter(p => p.id === targetId);
  } else if (targetType === 'tournament') {
    recipients = await tournamentRecipients(targetId, players);
  } else if (targetType === 'all') {
    recipients = players.filter(p => ['accepte', 'accepté', 'acceptee', 'acceptée', 'accepted'].includes(clean(p.fields?.['Statut inscription']).toLowerCase()));
  } else {
    throw new Error('Cible de notification inconnue.');
  }

  const recipientIds = new Set(recipients.map(p => p.id));
  const deliveries = subscriptions.filter(s => recipientIds.has(clean(s.fields?.['Player record ID'])) && String(s.fields?.Active) !== 'false' && Number(s.fields?.Active) !== 0);
  const byPlayer = new Map();
  for (const sub of deliveries) {
    const id = clean(sub.fields?.['Player record ID']);
    if (!byPlayer.has(id)) byPlayer.set(id, []);
    byPlayer.get(id).push(sub);
  }

  const historyRows = [];
  let sent = 0, failed = 0;
  const failureDetails = [];
  for (const player of recipients) {
    if (!prefEnabled(prefsFor(player), meta.type)) continue;
    if (meta.conv && muteSet && muteSet.has(player.id + '|' + meta.conv)) continue;
    const playerSubscriptions = byPlayer.get(player.id) || [];
    for (const sub of playerSubscriptions) {
      const endpoint = clean(sub.fields?.Endpoint);
      const isFcm = endpoint.startsWith('https://fcm.googleapis.com/device/');
      const subscription = isFcm
        ? { token: endpoint.slice('https://fcm.googleapis.com/device/'.length) }
        : { endpoint, keys: { p256dh: sub.fields.P256dh, auth: sub.fields.Auth } };
      try {
        const payload = {
          title: clean(f.Title) || 'HASH',
          body: clean(f.Message),
          url: clean(f.URL) || '/',
          tag: clean(f['Notification Key']) || record.id
        };
        const result = isFcm
          ? await sendFcm(subscription, payload, env)
          : await sendPush(subscription, payload, env);
        if (result.ok) {
          sent++;
        } else if (result.invalid || result.status === 404 || result.status === 410) {
          await db.deletePushSubscription(sub.id);
        } else {
          failed++;
          failureDetails.push((isFcm ? 'FCM ' : 'HTTP ') + result.status + ' (' + clean(sub.fields.Pseudo || 'joueur') + ')');
          console.warn('Push provider returned', result.status);
        }
      } catch (error) {
        failed++;
        failureDetails.push(clean(error.message).slice(0, 180));
        console.error('Push delivery failed:', error.message);
      }
    }
    // Historique écrit pour tout destinataire autorisé (fenêtre SYSTÈME en app,
    // même sans abonnement push actif).
    historyRows.push({
      'Player record ID': player.id,
      Title: clean(f.Title) || 'HASH',
      Message: clean(f.Message),
      URL: clean(f.URL) || '/',
      'Created At': new Date().toISOString(),
      'Notification Key': clean(f['Notification Key']) || record.id
    });
  }

  if (historyRows.length) await db.createNotificationsHistoryBatch(historyRows);
  await db.updateNotificationQueue(record.id, {
    Status: failed && !sent ? 'Échec' : 'Envoyée',
    'Sent At': new Date().toISOString(),
    'Recipient Count': sent,
    Error: failed ? failed + ' appareil(s) non notifié(s). ' + failureDetails.slice(0, 3).join(' | ') : ''
  });
  return { sent, failed };
}

async function processScheduledNotifications(env) {
  globalThis.__MOU_ENV = {
    ADMIN_CODE: env.ADMIN_CODE,
    DB: env.DB,
    DB_BACKEND: env.DB_BACKEND,
    AIRTABLE_TOKEN: env.AIRTABLE_TOKEN,
    AIRTABLE_BASE_ID: env.AIRTABLE_BASE_ID,
    VAPID_PRIVATE_KEY: env.VAPID_PRIVATE_KEY,
    VAPID_PUBLIC_KEY: env.VAPID_PUBLIC_KEY,
    VAPID_SUBJECT: env.VAPID_SUBJECT,
    FIREBASE_SERVICE_ACCOUNT_JSON: env.FIREBASE_SERVICE_ACCOUNT_JSON
  };
  const [tournaments, queue, subscriptions, players] = await Promise.all([
    db.listTournaments(), db.listNotificationQueue(), db.listPushSubscriptions(), db.listPlayers()
  ]);
  const now = Date.now();
  const existingKeys = new Set(queue.map(r => clean(r.fields?.['Notification Key'])));
  const reminders = [
    { key: '24h', offset: 24 * 60 * 60 * 1000, title: 'Ton tournoi approche !', message: 'Ton tournoi commence dans 24 heures. Prépare-toi !' },
    { key: '1h', offset: 60 * 60 * 1000, title: 'Plus qu’une heure !', message: 'Ton tournoi commence dans une heure. Prépare ton équipement !' },
    { key: '15m', offset: 15 * 60 * 1000, title: 'Le tournoi commence bientôt !', message: 'Plus que 15 minutes avant le début du tournoi. Rejoins l’arène !' },
    { key: 'start', offset: 0, title: 'C’est l’heure du tournoi !', message: 'Le tournoi commence maintenant. Bonne chance !' }
  ];
  const newRows = [];
  for (const tournament of tournaments) {
    const f = tournament.fields || {};
    const date = new Date(f['Date du tournoi'] || '').getTime();
    if (!Number.isFinite(date) || !clean(f['Nom du tournoi'])) continue;
    for (const reminder of reminders) {
      const due = date - reminder.offset;
      const key = 'tournament:' + tournament.id + ':' + reminder.key;
      if (now >= due && now < due + 16 * 60 * 1000 && !existingKeys.has(key)) {
        newRows.push({
          Title: reminder.title,
          Message: reminder.message + ' Tournoi : ' + clean(f['Nom du tournoi']) + '.',
          URL: '/#tournaments',
          'Target type': 'tournament',
          'Target ID': tournament.id,
          'Scheduled At': new Date(due).toISOString(),
          Status: 'En attente',
          'Notification Key': key
        });
        existingKeys.add(key);
      }
    }
  }
  if (newRows.length) await db.createNotificationQueueBatch(newRows);
  if ((!env.VAPID_PRIVATE_KEY || !env.VAPID_PUBLIC_KEY) && !env.FIREBASE_SERVICE_ACCOUNT_JSON) return;
  const currentQueue = newRows.length ? await db.listNotificationQueue() : queue;
  const muteSet = buildMuteSet(await db.listAllMutes());

  const pending = currentQueue.filter(r =>
    r.id && clean(r.fields?.Status) === 'En attente' &&
    new Date(r.fields?.['Scheduled At'] || 0).getTime() <= now
  );
  for (const item of pending) {
    try {
      await dispatchQueueRecord(item, env, subscriptions, players, muteSet);
    } catch (error) {
      console.error('Notification programmée en échec:', error);
      if (item.id) await db.updateNotificationQueue(item.id, { Status: 'Échec', Error: error.message });
    }
  }
}

exports.queuePlayerApproval = queuePlayerApproval;
exports.queuePlayerEventNotification = queuePlayerEventNotification;
exports.queuePlayersEventNotification = queuePlayersEventNotification;
exports.processScheduledNotifications = processScheduledNotifications;

exports.handler = async event => {
  if (event.httpMethod === 'OPTIONS') return response(200, {});
  try {
    if (event.httpMethod === 'GET') {
      const session = verifyPlayer(event);
      if (!session) return response(401, { error: 'Session joueur requise.' });
      if (event.queryStringParameters?.settings === '1') {
        const [me, mutes] = await Promise.all([db.getPlayerById(session.id), db.listMutesForPlayer(session.id)]);
        const now = Date.now();
        const activeMutes = (mutes || []).filter(m => m.muted_until === 'always' || (Date.parse(m.muted_until) || 0) > now)
          .map(m => ({ conversationKey: m.conversation_key, mutedUntil: m.muted_until }));
        return response(200, { prefs: prefsFor(me), mutes: activeMutes });
      }
      const records = await db.listNotificationsHistory();
      return response(200, {
        notifications: records
          .filter(r => clean(r.fields?.['Player record ID']) === session.id)
          .sort((a, b) => new Date(b.fields?.['Created At'] || 0) - new Date(a.fields?.['Created At'] || 0))
          .slice(0, 100)
          .map(r => ({
            id: r.id,
            title: clean(r.fields?.Title),
            message: clean(r.fields?.Message),
            url: clean(r.fields?.URL) || '/',
            createdAt: r.fields?.['Created At'] || '',
            readAt: r.fields?.['Read At'] || '',
            key: clean(r.fields?.['Notification Key'])
          }))
      });
    }

    if (event.httpMethod === 'PATCH') {
      const session = verifyPlayer(event);
      if (!session) return response(401, { error: 'Session joueur requise.' });
      const x = JSON.parse(event.body || '{}');
      if (x.action === 'read-all') {
        const records = await db.listNotificationsHistory();
        const unread = records.filter(record =>
          clean(record.fields?.['Player record ID']) === session.id &&
          !clean(record.fields?.['Read At'])
        );
        const readAt = new Date().toISOString();
        await db.updateNotificationsHistoryBatch(unread.map(record => ({ id: record.id, fields: { 'Read At': readAt } })));
        return response(200, { success: true, updated: unread.length });
      }
      if (!x.id) return response(400, { error: 'Notification manquante.' });
      const record = await db.getNotificationHistoryById(x.id);
      if (clean(record?.fields?.['Player record ID']) !== session.id) return response(403, { error: 'Accès refusé.' });
      await db.updateNotificationHistory(x.id, { 'Read At': new Date().toISOString() });
      return response(200, { success: true });
    }

    if (event.httpMethod === 'POST') {
      const x = JSON.parse(event.body || '{}');
      if (['mute', 'unmute', 'set-prefs'].includes(x.action)) {
        const session = verifyPlayer(event);
        if (!session) return response(401, { error: 'Session joueur requise.' });
        if (x.action === 'set-prefs') {
          const allowed = ['requests', 'messages', 'tournaments', 'guild', 'achievements', 'unblocks'];
          const prefs = {};
          for (const k of allowed) prefs[k] = !(x.prefs && x.prefs[k] === false);
          await db.updatePlayer(session.id, { 'Préférences notifications': JSON.stringify(prefs) });
          return response(200, { success: true, prefs });
        }
        const conv = clean(x.conversationKey);
        if (!conv) return response(400, { error: 'Conversation manquante.' });
        if (x.action === 'unmute') { await db.deleteMute(session.id, conv); return response(200, { success: true, muted: false }); }
        const map = { '1h': 3600e3, '8h': 8 * 3600e3, '24h': 24 * 3600e3 };
        const until = x.duration === 'always' ? 'always' : new Date(Date.now() + (map[x.duration] || 3600e3)).toISOString();
        await db.setMute(session.id, conv, until);
        return response(200, { success: true, muted: true, mutedUntil: until });
      }
      if (['subscribe', 'unsubscribe', 'subscribe-fcm', 'unsubscribe-fcm'].includes(x.action)) {
        const session = verifyPlayer(event);
        if (!session) return response(401, { error: 'Connecte-toi pour activer les notifications.' });
        const player = await db.getPlayerById(session.id);
        const records = await db.listPushSubscriptions();
        const isFcm = x.action.endsWith('-fcm');
        const endpoint = isFcm
          ? 'https://fcm.googleapis.com/device/' + clean(x.fcmToken)
          : clean(x.subscription?.endpoint || x.endpoint);
        if (isFcm && (!clean(x.fcmToken) || clean(x.fcmToken).length < 40)) {
          return response(400, { error: 'Jeton Firebase invalide.' });
        }
        if (!isFcm && !endpoint.startsWith('https://')) return response(400, { error: 'Abonnement push invalide.' });
        const existing = records.find(r => clean(r.fields?.Endpoint) === endpoint);
        if (x.action === 'unsubscribe' || x.action === 'unsubscribe-fcm') {
          if (existing && clean(existing.fields?.['Player record ID']) === session.id) {
            await db.deletePushSubscription(existing.id);
          }
          return response(200, { success: true });
        }
        const keys = x.subscription?.keys || {};
        if (!isFcm && (!keys.p256dh || !keys.auth)) return response(400, { error: 'Clés push manquantes.' });
        const fields = {
          Endpoint: endpoint,
          P256dh: isFcm ? 'FCM' : clean(keys.p256dh),
          Auth: isFcm ? 'FCM' : clean(keys.auth),
          'Player record ID': session.id,
          Pseudo: clean(player?.fields?.['Pseudo Free Fire']),
          UID: clean(player?.fields?.['ID Free Fire']),
          Active: true,
          'Created At': new Date().toISOString()
        };
        if (existing) await db.updatePushSubscription(existing.id, fields);
        else await db.createPushSubscription(fields);
        return response(200, { success: true, provider: isFcm ? 'fcm' : 'webpush' });
      }

      if (!verify(event)) return response(401, { error: 'Accès administrateur requis.' });
      if (x.action !== 'send') return response(400, { error: 'Action inconnue.' });
      const title = clean(x.title), message = clean(x.message);
      const targetType = clean(x.targetType || 'all');
      const targetId = clean(x.targetId);
      if (!title || !message) return response(400, { error: 'Le titre et le message sont obligatoires.' });
      if (!['all', 'player', 'tournament'].includes(targetType)) return response(400, { error: 'Cible invalide.' });
      if (targetType !== 'all' && !targetId) return response(400, { error: 'Choisis un joueur ou un tournoi.' });
      const scheduledAt = x.scheduledAt ? new Date(x.scheduledAt) : new Date();
      if (Number.isNaN(scheduledAt.getTime())) return response(400, { error: 'Date de programmation invalide.' });
      const created = await db.createNotificationQueue({
        Title: title,
        Message: message,
        URL: clean(x.url) || '/',
        'Target type': targetType,
        'Target ID': targetId,
        'Scheduled At': scheduledAt.toISOString(),
        Status: 'En attente',
        'Notification Key': 'manual:' + Date.now() + ':' + Math.random().toString(36).slice(2, 8)
      });
      if (scheduledAt.getTime() <= Date.now()) {
        try { await processScheduledNotifications(globalThis.__MOU_ENV || process.env); }
        catch (dispatchError) { console.error('Envoi immédiat différé:', dispatchError); }
      }
      return response(200, { success: true, id: created.id, message: scheduledAt.getTime() <= Date.now() ? 'Notification ajoutée à la file d’envoi.' : 'Notification programmée.' });
    }

    return response(405, { error: 'Méthode non autorisée.' });
  } catch (error) {
    console.error('Notifications API:', error);
    return response(500, { error: error.message || 'Erreur de notification.' });
  }
};
