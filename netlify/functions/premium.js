// HASH — Premium : soumission de paiement (joueur), essai gratuit 3 j (1×/compte),
// et validation/refus côté admin. Prod D1. Aucune carte stockée, juste la référence.
const { verify, verifyPlayer } = require('./auth');
const db = require('../../src/db/index.js');
const { queuePlayerEventNotification } = require('./notifications');

const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (c, o) => ({ statusCode: c, headers, body: JSON.stringify(o) });
const PRICES = { month: 5000, year: 50000 };
// Cumulable : on part de la fin de Premium si elle est dans le futur, sinon de maintenant.
const addDays = (base, days) => { const t = base && Date.parse(base) > Date.now() ? Date.parse(base) : Date.now(); return new Date(t + days * 86400000).toISOString(); };
const mapRow = r => ({ id: r.airtable_id, playerId: r.player_airtable_id, plan: r.plan, method: r.method, payerNumber: r.payer_number, reference: r.reference, amount: r.amount, status: r.status, reason: r.reason, createdAt: r.created_at, validatedAt: r.validated_at });

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return json(405, { error: 'Méthode non autorisée' });
  try {
    const x = JSON.parse(event.body || '{}');
    const action = x.action;

    // ---------- ADMIN ----------
    if (action === 'list' || action === 'validate' || action === 'refuse') {
      if (!verify(event)) return json(401, { error: 'Session administrateur expirée.' });
      if (action === 'list') {
        const rows = await db.listPremiumPayments(x.status || null);
        const out = [];
        for (const r of rows) { let pseudo = ''; try { const p = await db.getPlayerById(r.player_airtable_id); pseudo = (p && p.fields && (p.fields['Pseudo Free Fire'] || p.fields['Nom affiché MALAWY'])) || ''; } catch (e) {} out.push({ ...mapRow(r), pseudo }); }
        return json(200, { payments: out });
      }
      const pay = await db.getPremiumPaymentById(x.id);
      if (!pay) return json(404, { error: 'Paiement introuvable.' });
      if (action === 'refuse') {
        await db.updatePremiumPayment(pay.airtable_id, { status: 'Refusé', reason: String(x.reason || '').slice(0, 200), validated_at: new Date().toISOString(), validated_by: 'admin' });
        try { await queuePlayerEventNotification(pay.player_airtable_id, 'Premium', 'Ton paiement Premium n’a pas pu être validé' + (x.reason ? (' : ' + x.reason) : '') + '. Contacte-nous si besoin.', '/#profile', 'premium-refuse:' + pay.airtable_id); } catch (e) {}
        return json(200, { success: true });
      }
      // validate
      if (pay.status === 'Validé') return json(200, { success: true, already: true });
      const days = pay.plan === 'year' ? 365 : 30;
      const rec = await db.getPlayerById(pay.player_airtable_id);
      const until = addDays((rec && rec.fields && rec.fields['Premium jusquau']) || '', days);
      await db.updatePlayer(pay.player_airtable_id, { 'Premium jusquau': until });
      await db.updatePremiumPayment(pay.airtable_id, { status: 'Validé', validated_at: new Date().toISOString(), validated_by: 'admin' });
      const d = new Date(until).toLocaleDateString('fr-FR');
      try { await queuePlayerEventNotification(pay.player_airtable_id, 'Premium activé ✨', 'Ton Premium est activé jusqu’au ' + d + '. Merci !', '/#profile', 'premium-ok:' + pay.airtable_id); } catch (e) {}
      return json(200, { success: true, until });
    }

    // ---------- JOUEUR ----------
    const session = verifyPlayer(event);
    if (!session) return json(401, { error: 'Session joueur expirée. Reconnecte-toi.' });
    const rec = await db.getPlayerById(session.id);
    const f = (rec && rec.fields) || {};

    if (action === 'status') {
      const until = f['Premium jusquau'] || '';
      return json(200, { premiumActive: !!(until && Date.parse(until) > Date.now()), premiumUntil: until, trialUsed: !!Number(f['Essai premium utilisé'] || 0), prices: PRICES, mvola: '034 03 266 26', orange: '037 73 491 08' });
    }
    if (action === 'trial') {
      if (Number(f['Essai premium utilisé'] || 0)) return json(409, { error: 'trial-used' });
      const until = addDays(f['Premium jusquau'] || '', 3);
      await db.updatePlayer(session.id, { 'Premium jusquau': until, 'Essai premium utilisé': 1 });
      return json(200, { success: true, until });
    }
    if (action === 'submit') {
      const plan = x.plan === 'year' ? 'year' : 'month';
      const method = ['MVola', 'Orange'].includes(x.method) ? x.method : '';
      const payer = String(x.payerNumber || '').replace(/\s+/g, '').slice(0, 20);
      const reference = String(x.reference || '').trim().slice(0, 60);
      const amount = Number(x.amount) || 0;
      if (!method || !payer || !reference) return json(400, { error: 'Remplis le moyen de paiement, le numéro payeur et la référence.' });
      if (await db.getPremiumPaymentByReference(reference)) return json(409, { error: 'reference-used' });
      const id = await db.createPremiumPayment({ playerId: session.id, plan, method, payerNumber: payer, reference, amount });
      return json(200, { success: true, id, status: 'En attente' });
    }
    return json(400, { error: 'Action inconnue' });
  } catch (e) { return json(500, { error: e.message }); }
};
