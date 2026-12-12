const db=require('../../src/db/index.js');
// Cache guilde Free Fire via la couche d'accès (Airtable/D1). Les records
// reviennent en forme {id, fields} à clés = IDs de champ.
const F={id:'flde1aEl0Rfmt8oEb',name:'fldqXbfYepLyAxtrD',level:'fld0uMiE1PHh3GoAg',region:'fldNGVDjZxHMbaFKM',members:'fldudC5wdD6EZsQnB',capacity:'fldEVWY1R0aInz996',online:'flde3AkNObHR0BusJ',leader:'fld4Um2XwpcgXoySZ',leaderUid:'fldh2AcVScdk5TQEh',leaderJson:'fldXAWYVwscWFxbo4',raw:'fldhImFvhTHv55oPh',synced:'fldcgxLer6bnBKmkL'};
// Joueurs via la couche -> clés = NOMS de champ.
const PN={profile:'Profil Free Fire JSON'};
const headers={'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};
async function cached(guildId){
 if(guildId)return db.findGuildCacheByGuildId(guildId);
 return db.listGuildCache();
}
async function sync(env,guildId){
 const key=env.FREE_FIRE_API_KEY;if(!key)throw new Error('FREE_FIRE_API_KEY absent');
 const u=new URL('http://siambhau69.eu.cc/guild/info');u.searchParams.set('clan_id',guildId);u.searchParams.set('key',key);
 const response=await fetch(u,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok||data.error||String(data.id||data.guild_details?.clan_id||'')!==guildId)throw new Error(data.error||'Réponse /guild/info invalide');
 const detail=data.guild_details||{};
 const payload={id:guildId,name:String(data.clan_name||data.guild_name||'').trim(),level:Number(data.level??data.clanLevel??0)||0,region:data.region||'ME',members:Number(detail.total_members??data.total_members??data.memberNum??0)||0,capacity:Number(data.capacity??detail.capacity??55)||55,online:(()=>{const v=detail.members_online??data.members_online??data.online_members??data.online??null;return v===null||v===undefined||v===''?null:(Number.isFinite(Number(v))?Number(v):null)})(),leader:'',leaderUid:'',leaderJson:'',raw:JSON.stringify(data),synced:new Date().toISOString()};
 const records=await db.listPlayers();
 for(const rec of records){try{const profile=JSON.parse(rec.fields?.[PN.profile]||'{}');if(String(profile.clanBasicInfo?.clanId||'')===guildId){const captain=profile.captainBasicInfo||{},captainUid=String(profile.clanBasicInfo?.captainId||'');if(captainUid&&String(captain.accountId||'')===captainUid){payload.leader=String(captain.nickname||'');payload.leaderUid=captainUid;payload.leaderJson=JSON.stringify(captain);break;}}}catch{}}
 const fields={[F.id]:payload.id,[F.name]:payload.name,[F.level]:payload.level,[F.region]:payload.region,[F.members]:payload.members,[F.capacity]:payload.capacity,[F.online]:payload.online,[F.leader]:payload.leader,[F.leaderUid]:payload.leaderUid,[F.leaderJson]:payload.leaderJson,[F.raw]:payload.raw,[F.synced]:payload.synced};
 const old=await cached(guildId);
 if(old)await db.updateGuildCache(old.id,fields);
 else await db.createGuildCache(fields);
 return payload;
}
function fromRecord(r){const f=r.fields||{};return{id:f[F.id],name:f[F.name],level:Number(f[F.level])||0,region:f[F.region]||'',members:Number(f[F.members])||0,capacity:Number(f[F.capacity])||0,online:f[F.online]===''||f[F.online]===undefined?null:Number(f[F.online]),leader:f[F.leader]||'',leaderUid:f[F.leaderUid]||'',leaderProfile:(()=>{try{return JSON.parse(f[F.leaderJson]||'null')}catch{return null}})(),syncedAt:f[F.synced]||'',cached:true};}
exports.handler=async event=>{
 try{
  if(event.httpMethod==='OPTIONS')return{statusCode:204,headers,body:''};
  if(event.httpMethod!=='GET')return{statusCode:405,headers,body:JSON.stringify({error:'Méthode non autorisée'})};
  const env=globalThis.__MOU_ENV||process.env,guildId=String(event.queryStringParameters?.clanId||'').trim();
  if(guildId&&!/^[0-9]{5,24}$/.test(guildId))return{statusCode:400,headers,body:JSON.stringify({error:'Identifiant de guilde invalide.'})};
  if(guildId){
   let rec=await cached(guildId),age=rec?Date.now()-new Date(rec.fields?.[F.synced]||0).getTime():Infinity;
   if(event.queryStringParameters?.fast!=='1'&&(!rec||age>=12*60*60*1000)){try{const fresh=await sync(env,guildId);return{statusCode:200,headers,body:JSON.stringify(fresh)}}catch(e){console.warn('Guild sync failed:',e.message);if(!rec)return{statusCode:503,headers,body:JSON.stringify({error:e.message})}}}
   return{statusCode:200,headers,body:JSON.stringify(fromRecord(rec))};
  }
  if(event.queryStringParameters?.syncOnly==='1'&&event.isScheduled===true){
   const rows=await db.listGuildCache();
   const stale=rows.filter(r=>{const at=Date.parse(r.fields?.[F.synced]||'');return !Number.isFinite(at)||Date.now()-at>=12*60*60*1000;}).slice(0,20);
   let checked=0;
   for(const row of stale){const id=String(row.fields?.[F.id]||'').trim();if(!id)continue;try{await sync(env,id);checked++;}catch(error){console.warn('Guild scheduled sync:',id,error.message);}}
   return{statusCode:200,headers,body:JSON.stringify({success:true,checked,remaining:Math.max(0,stale.length-checked)})};
  }
  const rows=await cached('');
  return{statusCode:200,headers,body:JSON.stringify({guilds:rows.map(fromRecord)})};
 }catch(e){return{statusCode:500,headers,body:JSON.stringify({error:e.message||'Erreur synchronisation guilde'})};}
};
