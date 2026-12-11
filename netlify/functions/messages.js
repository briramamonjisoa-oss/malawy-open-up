const crypto=require('crypto');
const {verifyPlayer}=require('./auth');
const {queuePlayerEventNotification,queuePlayersEventNotification}=require('./notifications');
const db=require('../../src/db/index.js');
// Messages + réactions : lues/écrites via la couche d'accès (Airtable/D1). Les
// enregistrements reviennent en forme {id, fields} à clés = IDs de champ.
const F={id:'fldBfRkQQLeYnV9ti',key:'fldaRDVwnflWRAR0L',from:'fldV3hCY47mznFBfu',fromName:'fldO6V4B8zA2QGNfW',to:'fld1Kaj1hVyHDPeb0',toName:'fld6MjPNGRqATQDmD',content:'fldOMcUM8kSHFz3ML',created:'fldbLOwXN5hSzieoD',read:'fldtXgb1lWgzNBc0E',status:'fldiPm5xI7CBgEq5q'};
const XR={message:'fldGfsp1SMu06bScV',player:'fld4GON2r9U35rOuE',emoji:'fldBNVtRerpvuTDKt'};
const R={from:'fldV969gNKryDledy',to:'fldbn9UWoDNNZPpS6',status:'fldV1k5nClaf3CT9M'};
// Groupes de guilde via la couche -> clés = IDs de champ.
const G={guildId:'fldfLYjJEme1kBMx0',name:'fldr1iPGh1XKgvqMU',status:'fldBZBT3Vm1aexeXD'};
// Joueurs via la couche -> clés = NOMS de champ Airtable.
const PN={pseudo:'Pseudo Free Fire',displayPseudo:'Nom affiché MALAWY',photo:'Photo',profile:'Profil Free Fire JSON',status:'Statut inscription'};
const approved=v=>['accepte','acceptee','accepted','valide','validee','approved'].includes(String(v||'').trim().toLocaleLowerCase('fr').normalize('NFD').replace(/[̀-ͯ]/g,''));
async function verifyGuildMember(playerId,guildId){
 if(!/^[0-9]{5,24}$/.test(guildId))return null;
 const [player,groups]=await Promise.all([db.getPlayerById(playerId),db.listGuildGroups()]);
 const pf=(player&&player.fields)||{};if(!approved(pf[PN.status]))return null;
 let profile={};try{profile=JSON.parse(pf[PN.profile]||'{}')}catch{}
 if(String(profile.clanBasicInfo?.clanId||'')!==guildId)return null;
 const group=groups.find(row=>String(row.fields?.[G.guildId]||'')===guildId&&row.fields?.[G.status]==='Actif');
 if(!group)return null;
 return {groupId:guildId,groupName:String(group.fields?.[G.name]||'Groupe de guilde'),pseudo:String(pf[PN.displayPseudo]||pf[PN.pseudo]||profile.basicInfo?.nickname||'Joueur')};
}
const out=(statusCode,data)=>({statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify(data)});
const body=e=>{try{return JSON.parse(e.body||'{}')}catch{return {}}};
async function guildMemberIds(guildId) {
 const players=await db.listPlayers(),members=[];
 for(const row of players){
  const f=row.fields||{};
  if(!approved(f[PN.status]))continue;
  let profile={};try{profile=JSON.parse(f[PN.profile]||'{}')}catch{}
  if(String(profile.clanBasicInfo?.clanId||'')===guildId)members.push({id:row.id,pseudo:String(f[PN.pseudo]||profile.basicInfo?.nickname||'Joueur')});
 }
 return members;
}
async function accepted(a,b){return db.areAccepted(a,b);}
async function reactionsFor(messageIds){const map={};try{const ids=[...new Set(messageIds.filter(Boolean))].slice(-80);if(!ids.length)return map;const rows=await db.listReactionsForMessages(ids);rows.forEach(rr=>{const mid=rr.fields?.[XR.message];if(mid)(map[mid]=map[mid]||[]).push({playerId:rr.fields?.[XR.player]||'',emoji:rr.fields?.[XR.emoji]||''});});}catch(e){}return map;}
exports.handler=async event=>{
 const me=verifyPlayer(event);if(!me)return out(401,{error:'Connecte-toi pour accéder à la messagerie.'});
 const b=body(event),method=event.httpMethod||'GET';
 try{
  if(method==='GET'){
   const groupId=String(event.queryStringParameters?.group||'');
   if(groupId){
    const membership=await verifyGuildMember(me.id,groupId);
    if(!membership)return out(403,{error:'Tu dois appartenir à cette guilde et son groupe officiel doit être actif.'});
    const key='group:'+groupId,rows=await db.listMessagesByConversation(key);
    const visible=rows.filter(r=>r.fields?.[F.key]===key&&r.fields?.[F.status]!=='Supprimé');
    const grpReactions=await reactionsFor(visible.map(r=>r.fields?.[F.id]));
    return out(200,{group:{id:membership.groupId,name:membership.groupName},messages:visible.sort((a,b)=>String(a.fields?.[F.created]||'').localeCompare(String(b.fields?.[F.created]||''))).map(r=>{const f=r.fields||{};return{id:r.id,messageId:f[F.id],senderId:f[F.from],senderPseudo:f[F.fromName],recipientId:key,recipientPseudo:membership.groupName,content:f[F.content],created:f[F.created],readAt:'',mine:f[F.from]===me.id,reactions:grpReactions[f[F.id]]||[]};})});
   }

   const withId=String(event.queryStringParameters?.with||'');
   if(withId&&withId!==me.id&&!await accepted(me.id,withId))return out(403,{error:'La messagerie privée est réservée aux amis acceptés.'});
   let rows;
   if(withId){const key=[me.id,withId].sort().join('_');rows=await db.listMessagesByConversation(key);}
   else rows=await db.listInboxMessages(me.id);
   let visible=rows.filter(r=>r.fields?.[F.status]!=='Supprimé'&&!String(r.fields?.[F.key]||'').startsWith('group:'));
   if(!withId){const brows=await db.listRelationsForPlayer(me.id);const blk=new Set(brows.filter(r=>r.fields?.[R.status]==='Bloquée').map(r=>r.fields?.[R.from]===me.id?r.fields?.[R.to]:r.fields?.[R.from]).filter(Boolean));if(blk.size)visible=visible.filter(r=>{const o=r.fields?.[F.from]===me.id?r.fields?.[F.to]:r.fields?.[F.from];return !blk.has(o);});}
   if(withId){
    const unread=visible.filter(r=>r.fields?.[F.to]===me.id&&!r.fields?.[F.read]);
    const readAt=new Date().toISOString();await db.markMessagesRead(unread.slice(0,20).map(r=>r.id),readAt);
   }
   const senderIds=[...new Set(visible.map(r=>r.fields?.[F.from]).filter(Boolean))];
   const profileMap=new Map();
   if(senderIds.length){const players=await db.listPlayers();for(const p of players)profileMap.set(p.id,p.fields||{});}
   const privReactions=await reactionsFor(visible.map(r=>r.fields?.[F.id]));
   return out(200,{messages:visible.sort((a,b)=>String(a.fields?.[F.created]||'').localeCompare(String(b.fields?.[F.created]||''))).map(r=>{const f=r.fields||{},p=profileMap.get(f[F.from])||{};return{id:r.id,messageId:f[F.id],senderId:f[F.from],senderPseudo:p[PN.displayPseudo]||p[PN.pseudo]||f[F.fromName],senderPhoto:p[PN.photo]||'',recipientId:f[F.to],recipientPseudo:f[F.toName],content:f[F.content],created:f[F.created],readAt:withId&&f[F.to]===me.id&&!f[F.read]?new Date().toISOString():(f[F.read]||''),mine:f[F.from]===me.id,reactions:privReactions[f[F.id]]||[]};})});
  }
  if(method==='POST'&&b.action==='sendGroup'){
   const groupId=String(b.groupId||''),content=String(b.content||'').trim();
   if(!content||content.length>3000)return out(400,{error:'Le message doit contenir entre 1 et 3 000 caractères.'});
   const membership=await verifyGuildMember(me.id,groupId);
   if(!membership)return out(403,{error:'Tu dois appartenir à cette guilde et son groupe officiel doit être actif.'});
   const id='msg_'+crypto.randomUUID(),created=new Date().toISOString(),key='group:'+groupId;
   const fields={[F.id]:id,[F.key]:key,[F.from]:me.id,[F.fromName]:membership.pseudo,[F.to]:key,[F.toName]:membership.groupName,[F.content]:content,[F.created]:created,[F.status]:'Envoyé'};
   const saved=await db.createMessage(fields);
   try{
    const recipients=(await guildMemberIds(groupId)).filter(player=>player.id!==me.id);
    await queuePlayersEventNotification(recipients.map(player=>player.id),'Nouveau message dans ta guilde',membership.pseudo+' a écrit dans le groupe '+membership.groupName+'.','/#messages','guild-message:group:'+groupId+':'+id);
   }catch(error){console.warn('Notifications du groupe de guilde non envoyées:',error.message);}
   return out(201,{success:true,id:saved.id,message:{id,senderId:me.id,senderPseudo:membership.pseudo,recipientId:key,recipientPseudo:membership.groupName,content,created,mine:true}});
  }
  if(method!=='POST'||b.action!=='send')return out(400,{error:'Action inconnue.'});
  const target=String(b.targetId||''),content=String(b.content||'').trim();
  if(!target||target===me.id)return out(400,{error:'Destinataire invalide.'});
  if(!content||content.length>1300)return out(400,{error:'Le message doit contenir entre 1 et 1 300 caractères.'});
  if(!await accepted(me.id,target))return out(403,{error:'Tu dois être ami avec ce joueur pour lui envoyer un message privé.'});
  const [sender,recipient]=await Promise.all([db.getPlayerById(me.id),db.getPlayerById(target)]);
  const senderPseudo=String(sender?.fields?.[PN.displayPseudo]||sender?.fields?.[PN.pseudo]||me.pseudo||'Joueur'),recipientPseudo=String(recipient?.fields?.[PN.displayPseudo]||recipient?.fields?.[PN.pseudo]||'Joueur');
  const id='msg_'+crypto.randomUUID(),created=new Date().toISOString(),key=[me.id,target].sort().join('_');
  const fields={[F.id]:id,[F.key]:key,[F.from]:me.id,[F.fromName]:senderPseudo,[F.to]:target,[F.toName]:recipientPseudo,[F.content]:content,[F.created]:created,[F.status]:'Envoyé'};
  const saved=await db.createMessage(fields);
  try{await queuePlayerEventNotification(target,'Nouveau message',senderPseudo+' t’a envoyé un message.','/#messages','message:'+key+':'+id);}catch(error){console.warn('Notification de message non envoyée:',error.message);}
  return out(201,{success:true,id:saved.id,message:{id,senderId:me.id,senderPseudo,senderPhoto:sender?.fields?.[PN.photo]||'',recipientId:target,recipientPseudo,content,created,mine:true}});
 }catch(e){return out(500,{error:e.message||'Erreur messagerie.'});}
};
