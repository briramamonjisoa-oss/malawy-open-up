const TABLE_ID = 'tblz0rJpaQBpafBN2';
const db = require('../../src/db/index.js');
const APPROVED=['accepte','acceptee','accepted','valide','validee','approved'];
const normalizeStatus=v=>String(v||'').trim().toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const syncRank=async record=>{const f=record.fields||{},uid=String(f['ID Free Fire']||'').trim(),at=f['Profil Free Fire synchronisé le'];if(!uid)return false;if(at&&Date.now()-new Date(at).getTime()<5*60*1000&&f['Profil Free Fire JSON'])return true;const env=globalThis.__MOU_ENV||process.env,key=env.FREE_FIRE_API_KEY;if(!key)return false;const u=new URL('https://siambhau69.eu.cc/freefireinfo/bhau');u.searchParams.set('uid',uid);u.searchParams.set('region','ME');u.searchParams.set('key',key);try{const r=await fetch(u.toString(),{headers:{Accept:'application/json'},signal:AbortSignal.timeout(6000)}),d=await r.json().catch(()=>({}));if(!r.ok||d.error||String(d.basicInfo?.accountId||'')!==uid)return false;const syncedAt=new Date().toISOString();try{await db.updatePlayer(record.id,{'Profil Free Fire JSON':JSON.stringify(d),'Profil Free Fire synchronisé le':syncedAt});}catch(saveErr){console.warn('Profile save failed:',uid,saveErr.message);return false;}f['Profil Free Fire JSON']=JSON.stringify(d);f['Profil Free Fire synchronisé le']=syncedAt;return true;}catch(e){console.warn('Free Fire rank sync:',uid,e.message);return false;}};

exports.handler = async (event) => {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0'
  };

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Méthode non autorisée' }) };
  }

  try {
    const env = globalThis.__MOU_ENV || process.env;
    const token = env.AIRTABLE_TOKEN;
    const baseId = env.AIRTABLE_BASE_ID;
    if (!baseId) throw new Error('AIRTABLE_BASE_ID absent du Worker Cloudflare.');
    if (!token) throw new Error('AIRTABLE_TOKEN absent du Worker Cloudflare.');

    const records = await db.listPlayers();

    // Tous les inscrits avec UID sont éligibles, pas seulement les inscriptions déjà acceptées.
    const registered=records.filter(r=>String(r.fields?.['ID Free Fire']||'').trim());
    // La synchronisation Free Fire est réservée au cron interne quotidien.
    // Une consultation normale de la liste des joueurs ne consomme jamais le quota API.
    if(event.queryStringParameters?.syncOnly==='1' && event.isScheduled===true){
      const stale=registered.filter(r=>{
        const f=r.fields||{};
        const synced=f['Profil Free Fire synchronisé le']?new Date(f['Profil Free Fire synchronisé le']).getTime():0;
        const age=synced?Date.now()-synced:Infinity;
        return !f['Profil Free Fire JSON']||!Number.isFinite(age)||age>=12*60*60*1000;
      }).sort((a,b)=>{
        const ta=Date.parse(a.fields?.['Profil Free Fire synchronisé le']||'')||0;
        const tb=Date.parse(b.fields?.['Profil Free Fire synchronisé le']||'')||0;
        return ta-tb;
      });
      const batch=stale.slice(0,50);
      for(let i=0;i<batch.length;i+=2){
        await Promise.allSettled(batch.slice(i,i+2).map(syncRank));
      }
      return {statusCode:200,headers,body:JSON.stringify({success:true,checked:batch.length,remaining:Math.max(0,stale.length-batch.length)})};
    }

    let blockedSet = new Set();
    try {
      const { verifyPlayer } = require('./auth');
      const me = verifyPlayer(event);
      if (me && me.id) {
        const rels = await db.listRelations();
        rels.forEach(r => { const f = r.fields || {}; if (f.fldV1k5nClaf3CT9M === 'Bloquée') { const a = f.fldV969gNKryDledy, b = f.fldbn9UWoDNNZPpS6; if (a === me.id && b) blockedSet.add(b); if (b === me.id && a) blockedSet.add(a); } });
      }
    } catch (e) {}

    const players = records.filter(r => !blockedSet.has(r.id)).map(record => {
      const fields = record.fields || {};
      const rawStatus = String(fields['Statut inscription'] || 'En attente').trim();
      const normalized = rawStatus.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const status = ['accepte', 'acceptee', 'accepted', 'valide', 'validee', 'approved'].includes(normalized)
        ? 'Accepté'
        : rawStatus;

      let interests = [];
      try { interests = fields['Centres intérêt'] ? JSON.parse(fields['Centres intérêt']) : []; } catch {}
      return {
        id: record.id,
        pseudo: fields['Nom affiché MALAWY'] || fields['Pseudo Free Fire'] || 'Joueur',
        freeFirePseudo: fields['Pseudo Free Fire'] || 'Joueur',
        playerId: fields['ID Free Fire'] || '',
        mode: fields['Mode de combat'] || 'Inscrit',
        accountType: fields['Type de compte'] === 'member' ? 'member' : 'player',
        firstName: fields['Prénom'] || '',
        lastName: fields['Nom'] || '',
        city: fields['Ville'] || '',
        bio: fields['Bio'] || '',
        interests: Array.isArray(interests) ? interests : [],
        memberSince: fields['Pseudo changé le'] || null,
        status,
        points: Number(fields.Points) || 0,
        wins: Number(fields.Victoires) || 0,
        losses: Number(fields.Défaites) || 0,
        matchesPlayed: (Number(fields.Victoires) || 0) + (Number(fields.Défaites) || 0),
        photo: fields.Photo || '',
        couleur: fields['Couleur profil'] || '',
        coverUrl: fields['Couverture URL'] || '',
        coverBlur: Number(fields['Couverture flou'] == null ? 3 : fields['Couverture flou']) || 0,
        coverDim: Number(fields['Couverture assombri'] || 0) || 0,
        postLayout: ['grid1','grid2','grid3'].includes(fields['Disposition publications']) ? fields['Disposition publications'] : 'grid1',
        companion: ['maki','cameleon','tortue','zebu','ayeaye','fossa'].includes(fields['Compagnon']) ? fields['Compagnon'] : 'maki',
        companionWelcome: fields['Message accueil'] || '',
        companionWelcomeOn: Number(fields['Accueil actif'] == null ? 1 : fields['Accueil actif']) ? true : false,
        freeFireProfile: (()=>{try{return fields['Profil Free Fire JSON']?JSON.parse(fields['Profil Free Fire JSON']):null;}catch{return null;}})(),
        freeFireSyncedAt: fields['Profil Free Fire synchronisé le'] || null,
        participant: false
      };
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(players)
    };
  } catch (error) {
    console.error('Erreur chargement inscriptions Airtable:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: error.message || 'Impossible de lire les inscriptions Airtable.' })
    };
  }
};
