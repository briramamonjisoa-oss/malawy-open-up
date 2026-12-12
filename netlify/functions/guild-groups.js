const {verifyPlayer}=require('./auth');
const {queuePlayerEventNotification}=require('./notifications');
const achievements=require('./achievements');
const db=require('../../src/db/index.js');
// Joueurs via la couche -> clés = NOMS de champ Airtable.
const PF={pseudo:'Pseudo Free Fire',uid:'ID Free Fire',profile:'Profil Free Fire JSON',synced:'Profil Free Fire synchronisé le',status:'Statut inscription'};
const APPROVED=['accepte','acceptee','accepted','valide','validee','approved'];
const approved=v=>APPROVED.includes(String(v||'').trim().toLocaleLowerCase('fr').normalize('NFD').replace(/[̀-ͯ]/g,''));
// Cache guilde + groupes via la couche -> clés = IDs de champ.
const CF={id:'flde1aEl0Rfmt8oEb',name:'fldqXbfYepLyAxtrD',level:'fld0uMiE1PHh3GoAg',region:'fldNGVDjZxHMbaFKM',members:'fldudC5wdD6EZsQnB',capacity:'fldEVWY1R0aInz996',online:'flde3AkNObHR0BusJ',leader:'fld4Um2XwpcgXoySZ',leaderUid:'fldh2AcVScdk5TQEh',leaderJson:'fldXAWYVwscWFxbo4',raw:'fldhImFvhTHv55oPh',synced:'fldcgxLer6bnBKmkL'};
const GF={groupId:'fldR1XeGsryaDzlAa',guildId:'fldfLYjJEme1kBMx0',name:'fldr1iPGh1XKgvqMU',level:'fldClrRG6DV8rrGsg',region:'fldOI53lZNVaqEyT3',leaderRecord:'fldKcXZ2Miz5CmKm1',leaderUid:'fldK0983lKd0dFqfH',leaderName:'flddhMQ8z9yVtfzU2',officers:'fld7ca2t1SdIwGo3c',status:'fldBZBT3Vm1aexeXD',created:'fldtKzjWbRofTULEA',updated:'fldafzcYOPNNq5xGc',photo:'fldjoJiutMFR6TNQ7'};
const out=(statusCode,data)=>({statusCode,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'},body:JSON.stringify(data)});
const body=e=>{try{return JSON.parse(e.body||'{}')}catch{return {}}};
const fields=r=>r?.fields||{};
async function playerProfile(record,force=false){
 const f=fields(record),uid=String(f[PF.uid]||'').trim();if(!approved(f[PF.status]))throw new Error('Ton compte HASH doit être accepté et actif.');if(!uid)throw new Error('UID Free Fire absent du compte.');
 let profile=null;try{profile=JSON.parse(f[PF.profile]||'null')}catch{}
 const age=f[PF.synced]?Date.now()-Date.parse(f[PF.synced]):Infinity;
 if(!profile||!Number.isFinite(age)||age>=12*60*60*1000){
  const env=globalThis.__MOU_ENV||process.env,key=env.FREE_FIRE_API_KEY;if(!key)throw new Error('Détecteur Free Fire indisponible : clé API manquante.');
  const u=new URL('https://siambhau69.eu.cc/freefireinfo/bhau');u.searchParams.set('uid',uid);u.searchParams.set('region','ME');u.searchParams.set('key',key);
  const res=await fetch(u,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(8000)}),data=await res.json().catch(()=>({}));
  if(!res.ok||data.error||String(data.basicInfo?.accountId||'')!==uid)throw new Error('Impossible de vérifier le profil Free Fire du joueur.');
  profile=data;await db.updatePlayer(record.id,{[PF.profile]:JSON.stringify(data),[PF.synced]:new Date().toISOString()});
 }
 return {uid,profile,pseudo:String(f[PF.pseudo]||profile.basicInfo?.nickname||'Joueur')};
}
async function guildInfo(guildId,leader){
 const cached=await db.findGuildCacheByGuildId(guildId),cf=fields(cached);
 const cachedAt=Date.parse(cf[CF.synced]||''),cacheAge=Number.isFinite(cachedAt)?Date.now()-cachedAt:Infinity;
 if(cached){
  let raw={};try{raw=JSON.parse(cf[CF.raw]||'{}')}catch{}
  return {id:guildId,name:String(cf[CF.name]||''),level:Number(cf[CF.level])||0,region:String(cf[CF.region]||'ME'),members:Number(cf[CF.members])||0,capacity:Number(cf[CF.capacity])||55,online:Number(cf[CF.online])||0,raw,cached:true};
 }
 const env=globalThis.__MOU_ENV||process.env,key=env.FREE_FIRE_API_KEY;if(!key)throw new Error('Détecteur Free Fire indisponible.');
 const u=new URL('http://siambhau69.eu.cc/guild/info');u.searchParams.set('clan_id',guildId);u.searchParams.set('key',key);
 const res=await fetch(u,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000)}),data=await res.json().catch(()=>({}));
 const returned=String(data.id||data.guild_details?.clan_id||'');
 if(!res.ok||data.error||returned!==guildId)throw new Error('Les informations de cette guilde ne sont pas vérifiables actuellement.');
 const detail=data.guild_details||{};
 const info={id:guildId,name:String(data.clan_name||data.guild_name||'').trim(),level:Number(data.level??data.clanLevel??0)||0,region:String(data.region||'ME'),members:Number(detail.total_members??data.total_members??data.memberNum??0)||0,capacity:Number(data.capacity??detail.capacity??55)||55,online:Number(detail.members_online??data.members_online??data.online_members??0)||0,raw:data};
 if(leader)await syncGuildCache(info,leader);
 return info;
}
async function syncGuildCache(info,leader){
 const old=await db.findGuildCacheByGuildId(info.id);
 const values={[CF.id]:info.id,[CF.name]:info.name,[CF.level]:info.level,[CF.region]:info.region,[CF.members]:info.members,[CF.capacity]:info.capacity,[CF.online]:info.online,[CF.leader]:leader.pseudo,[CF.leaderUid]:leader.uid,[CF.leaderJson]:JSON.stringify(leader.profile.captainBasicInfo||{}),[CF.raw]:JSON.stringify(info.raw),[CF.synced]:new Date().toISOString()};
 if(old)await db.updateGuildCache(old.id,values);
 else await db.createGuildCache(values);
}
async function resolveMe(me,force=false){
 const record=await db.getPlayerById(me.id);
 const player=await playerProfile(record),basic=player.profile.basicInfo||{},clan=player.profile.clanBasicInfo||{},captain=player.profile.captainBasicInfo||{};
 const guildId=String(clan.clanId||'').trim(),captainUid=String(clan.captainId||captain.accountId||'').trim();
 if(!guildId)throw new Error('Aucune guilde détectée sur le profil Free Fire.');
 if(!captainUid)throw new Error('Le détecteur ne fournit pas l’UID du chef de guilde.');
 const isLeader=player.uid===captainUid&&String(captain.accountId||captainUid)===player.uid;
 const guildLeader={uid:captainUid,pseudo:String(captain.nickname||''),profile:player.profile};
 let guildData;try{guildData=await guildInfo(guildId,guildLeader);}catch(error){console.warn('Cache guilde HASH:',error.message);guildData={id:guildId,name:String(clan.clanName||clan.name||''),level:Number(clan.clanLevel)||0,region:'ME',members:Number(clan.memberNum)||0,capacity:Number(clan.capacity)||55};try{await syncGuildCache({...guildData,online:0,raw:{}},guildLeader);}catch(saveError){console.warn('Fallback cache guilde:',saveError.message);}}
 return {record,player,basic,clan,captain,guildId,captainUid,isLeader,guildData};
}
async function getGroup(guildId){return (await db.listGuildGroups()).find(r=>String(fields(r)[GF.guildId]||'')===guildId)||null;}
async function notifyGuildWelcome(player,guild){
 const key='guild-welcome:'+guild.id+':'+player.id;
 const existing=await db.findNotificationHistoryByKey(key);
 if(existing)return false;
 const title='Bienvenue, chef de guilde !';
 const message='Ton groupe '+guild.name+' est prêt dans HASH. Le nom et les informations de ta guilde sont déjà renseignés. Ouvre « Ma guilde » pour choisir sa photo et accueillir tes membres.';
 try{await queuePlayerEventNotification(player.id,title,message,'/#messages',key);}catch(error){console.warn('Push bienvenue guilde:',error.message);}
 const after=await db.findNotificationHistoryByKey(key);
 if(!after){
  try{await db.createNotificationsHistoryBatch([{'Player record ID':player.id,Title:title,Message:message,URL:'/#messages','Created At':new Date().toISOString(),'Notification Key':key}]);}
  catch(error){console.warn('Historique bienvenue guilde:',error.message);}
 }
 return true;
}
function publicGroup(r){const f=fields(r);let officers=[];try{officers=JSON.parse(f[GF.officers]||'[]')}catch{}return {id:r.id,groupId:f[GF.groupId],guildId:f[GF.guildId],name:f[GF.name],level:Number(f[GF.level])||0,region:f[GF.region]||'',leaderPlayerId:f[GF.leaderRecord],leaderUid:f[GF.leaderUid],leaderPseudo:f[GF.leaderName],officers,status:f[GF.status]||'Actif',createdAt:f[GF.created],photo:f[GF.photo]||''};}
exports.handler=async event=>{
 const me=verifyPlayer(event);if(!me)return out(401,{error:'Connecte-toi avec ton compte HASH.'});
 const method=event.httpMethod||'GET',b=body(event),action=String(b.action||event.queryStringParameters?.action||'mine');
 try{
  const resolved=await resolveMe(me,action==='refresh');
  try{if(resolved&&resolved.guildId)await achievements.unlock(me.id,'guild_member');}catch(error){console.warn('Succès guilde:',error.message);}
  if(method==='GET'){
   let group=await getGroup(resolved.guildId),welcomeCreated=false;
   let guild={id:resolved.guildId,name:resolved.clan.clanName||resolved.clan.name||'',level:Number(resolved.clan.clanLevel)||0,leaderPseudo:resolved.captain.nickname||'',leaderUid:resolved.captainUid};
   if(!group&&resolved.isLeader){
    const info=resolved.guildData;
    if(!info.name)return out(502,{error:'Le nom officiel de la guilde est indisponible.'});
    await syncGuildCache(info,resolved.player);
    guild={...guild,name:info.name,level:info.level};
    group=await getGroup(resolved.guildId);
    if(!group){
     const now=new Date().toISOString(),groupId='guild_'+resolved.guildId;
     const created=await db.createGuildGroup({[GF.groupId]:groupId,[GF.guildId]:resolved.guildId,[GF.name]:info.name,[GF.level]:info.level,[GF.region]:info.region,[GF.leaderRecord]:me.id,[GF.leaderUid]:resolved.player.uid,[GF.leaderName]:resolved.player.pseudo,[GF.officers]:'[]',[GF.status]:'Actif',[GF.created]:now,[GF.updated]:now});
     const recordId=created.id;
     if(!recordId)throw new Error('Le groupe de guilde n’a pas pu être créé.');
     group=await db.getGuildGroupById(recordId);
     welcomeCreated=true;
    }
   }
   if(!group)return out(200,{group:null,guild,canCreate:false,role:'member',members:[]});
   let g=publicGroup(group);
   if(resolved.isLeader&&(g.leaderUid!==resolved.player.uid||g.leaderPlayerId!==me.id)){
    const now=new Date().toISOString();
    await db.updateGuildGroup(group.id,{[GF.leaderRecord]:me.id,[GF.leaderUid]:resolved.player.uid,[GF.leaderName]:resolved.player.pseudo,[GF.name]:String(resolved.clan.clanName||resolved.clan.name||g.name),[GF.officers]:'[]',[GF.updated]:now});
    const refreshed=await db.getGuildGroupById(group.id);g=publicGroup(refreshed);
   }
   if(resolved.isLeader){
    const newlyWelcomed=await notifyGuildWelcome({id:me.id,pseudo:resolved.player.pseudo},{id:resolved.guildId,name:g.name||guild.name||'ta guilde'});
    welcomeCreated=welcomeCreated||newlyWelcomed;
   }
   const isOfficer=g.officers.some(x=>x.playerRecordId===me.id);
   const roster=await db.listPlayers();
   const members=roster.flatMap(r=>{
    const f=fields(r);
    if(!approved(f[PF.status]))return [];
    let p=null;try{p=JSON.parse(f[PF.profile]||'null')}catch{}
    if(String(p?.clanBasicInfo?.clanId||'')!==resolved.guildId)return [];
    const uid=String(f[PF.uid]||p?.basicInfo?.accountId||'');
    if(!uid)return [];
    const officer=g.officers.find(x=>x.playerRecordId===r.id);
    return [{playerRecordId:r.id,uid,pseudo:String(p?.basicInfo?.nickname||f[PF.pseudo]||'Joueur'),role:r.id===g.leaderPlayerId?'leader':officer?'officer':'member'}];
   });
   members.sort((a,b)=>(a.role==='leader'?-1:b.role==='leader'?1:a.role==='officer'?-1:b.role==='officer'?1:a.pseudo.localeCompare(b.pseudo,'fr')));
   return out(200,{group:g,guild,canCreate:resolved.isLeader&&g.leaderPlayerId!==me.id,role:resolved.isLeader?'leader':isOfficer?'officer':'member',members,welcomeCreated});
  }
  if(method!=='POST')return out(405,{error:'Méthode non autorisée.'});
  if(action==='create'){
   if(!resolved.isLeader)return out(403,{error:'Seul le chef Free Fire connecté sur HASH peut créer le groupe officiel.'});
   const info=resolved.guildData;if(!info.name)return out(502,{error:'Le nom officiel de la guilde est indisponible.'});
   await syncGuildCache(info,resolved.player);
   const existing=await getGroup(resolved.guildId),now=new Date().toISOString();
   if(existing){
    const ef=fields(existing);
    if(ef[GF.leaderRecord]!==me.id){
     await db.updateGuildGroup(existing.id,{[GF.leaderRecord]:me.id,[GF.leaderUid]:resolved.player.uid,[GF.leaderName]:resolved.player.pseudo,[GF.name]:info.name,[GF.level]:info.level,[GF.region]:info.region,[GF.officers]:'[]',[GF.updated]:now});
     const updated=await db.getGuildGroupById(existing.id);return out(200,{success:true,transferred:true,group:publicGroup(updated)});
    }
    return out(200,{success:true,alreadyExists:true,group:publicGroup(existing)});
   }
   const groupId='guild_'+resolved.guildId;
   const saved=await db.createGuildGroup({[GF.groupId]:groupId,[GF.guildId]:resolved.guildId,[GF.name]:info.name,[GF.level]:info.level,[GF.region]:info.region,[GF.leaderRecord]:me.id,[GF.leaderUid]:resolved.player.uid,[GF.leaderName]:resolved.player.pseudo,[GF.officers]:'[]',[GF.status]:'Actif',[GF.created]:now,[GF.updated]:now});
   const created=await db.getGuildGroupById(saved.id);
   return out(201,{success:true,group:publicGroup(created)});
  }
  const group=await getGroup(resolved.guildId);if(!group)return out(404,{error:'Le groupe officiel de ta guilde n’existe pas encore.'});
  const gf=fields(group),officers=(()=>{try{return JSON.parse(gf[GF.officers]||'[]')}catch{return []}})();
  if(gf[GF.status]!=='Actif')return out(403,{error:'Ce groupe est actuellement suspendu.'});
  if(!resolved.isLeader||gf[GF.leaderRecord]!==me.id)return out(403,{error:'Seul le chef actuellement vérifié par Free Fire peut gérer ce groupe.'});
  if(action==='updatePhoto'){
   const photo=String(b.photo||'').trim();
   if(photo&&!/^https:\/\//i.test(photo))return out(400,{error:'Photo de groupe invalide.'});
   await db.updateGuildGroup(group.id,{[GF.photo]:photo,[GF.updated]:new Date().toISOString()});
   const updated=await db.getGuildGroupById(group.id);
   return out(200,{success:true,group:publicGroup(updated)});
  }
  if(action==='appointOfficer'||action==='removeOfficer'){
   const targetId=String(b.playerRecordId||'').trim();if(!targetId||targetId===me.id)return out(400,{error:'Joueur cible invalide.'});
   let targetProfile=null;
   if(action==='appointOfficer'){
    const target=await db.getPlayerById(targetId);targetProfile=await playerProfile(target);
    const targetClan=targetProfile.profile.clanBasicInfo||{};
    if(String(targetClan.clanId||'')!==resolved.guildId)return out(403,{error:'Un officier doit appartenir à la même guilde.'});
   }
   if(action==='removeOfficer'&&!officers.some(x=>x.playerRecordId===targetId))return out(404,{error:'Ce joueur n’est pas officier de cette guilde.'});
   let next=officers.filter(x=>x.playerRecordId!==targetId);
   if(action==='appointOfficer'){
    if(officers.some(x=>x.playerRecordId===targetId))return out(200,{success:true,officers});
    if(next.length>=4)return out(409,{error:'Tu peux désigner quatre officiers au maximum.'});
    next.push({playerRecordId:targetId,uid:targetProfile.uid,pseudo:targetProfile.pseudo,appointedAt:new Date().toISOString()});
   }
   await db.updateGuildGroup(group.id,{[GF.officers]:JSON.stringify(next),[GF.updated]:new Date().toISOString()});
   return out(200,{success:true,officers:next});
  }
  return out(400,{error:'Action inconnue.'});
 }catch(e){console.error('guild-groups:',e.message);return out(400,{error:e.message||'Erreur groupes de guilde.'});}
};
