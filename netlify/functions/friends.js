const {verifyPlayer}=require('./auth');
const {queuePlayerEventNotification}=require('./notifications');
const achievements=require('./achievements');
const db=require('../../src/db/index.js');
// Joueurs via la couche -> clés = NOMS de champ Airtable.
const F={pseudo:'Pseudo Free Fire',displayPseudo:'Nom affiché MALAWY',uid:'ID Free Fire',status:'Statut inscription',photo:'Photo',lastSeen:'Dernière activité',circleSeen:'Dernière activité Cercle',accountType:'Type de compte',city:'Ville',interests:'Centres intérêt'};
// Relations via la couche -> clés = IDs de champ.
const R={key:'fldv1Zlsgkl0YQDHR',from:'fldV969gNKryDledy',fromName:'fldZnm4SNGHBE04cz',to:'fldbn9UWoDNNZPpS6',toName:'fldsPztDNdzkcBdh6',status:'fldV1k5nClaf3CT9M',created:'fldXjv0WpwBUiBFW9',updated:'fldh9cgvKYYYfHnGh'};
const out=(statusCode,data)=>({statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify(data)});
const body=e=>{try{return JSON.parse(e.body||'{}')}catch{return {}}};
const fields=r=>r.fields||{};
exports.handler=async event=>{
 const me=verifyPlayer(event);if(!me)return out(401,{error:'Connecte-toi avec ton compte joueur.'});
 const method=event.httpMethod||'GET';const b=body(event);const now=new Date().toISOString();
 try{
  const mine=await db.getPlayerById(me.id);
  const myPseudo=String(fields(mine)[F.pseudo]||me.pseudo||'Joueur').slice(0,32);
  if(method==='GET'){
   const action=event.queryStringParameters?.action||'list';
   if(action==='suggestions'){
    const [players,allRelations]=await Promise.all([db.listPlayers(),db.listRelations()]);
    const accepted=allRelations.filter(r=>fields(r)[R.status]==='Acceptée');
    const myFriends=new Set();
    const excluded=new Set();
    for(const r of allRelations){const f=fields(r);if(f[R.from]===me.id)excluded.add(f[R.to]);if(f[R.to]===me.id)excluded.add(f[R.from]);}
    for(const r of accepted){const f=fields(r);if(f[R.from]===me.id)myFriends.add(f[R.to]);if(f[R.to]===me.id)myFriends.add(f[R.from]);}
    const friendSets=new Map();
    for(const r of accepted){const f=fields(r),a=f[R.from],z=f[R.to];if(!friendSets.has(a))friendSets.set(a,new Set());if(!friendSets.has(z))friendSets.set(z,new Set());friendSets.get(a).add(z);friendSets.get(z).add(a);}
    // Suggestions orientées par le rôle : un Joueur voit surtout des Joueurs (~80 %),
    // un Membre surtout des Membres partageant sa ville ou ses centres d'intérêt.
    const myF=fields(mine);
    const myType=myF[F.accountType]==='member'?'member':'player';
    const myCity=String(myF[F.city]||'').trim().toLowerCase();
    let myInt=[];try{myInt=JSON.parse(myF[F.interests]||'[]');}catch{}myInt=(Array.isArray(myInt)?myInt:[]).map(s=>String(s).toLowerCase());
    const suggestions=players.filter(p=>p.id!==me.id&&!excluded.has(p.id)&&String(fields(p)[F.status]||'').toLocaleLowerCase('fr').includes('accept'))
     .map(p=>{const f=fields(p),mutual=[...(friendSets.get(p.id)||[])].filter(id=>myFriends.has(id)).length;
      const pType=f[F.accountType]==='member'?'member':'player';
      let score=mutual*10,reason=mutual?mutual+' ami(s) en commun':'À découvrir dans la communauté';
      if(myType==='member'){
       if(pType==='member')score+=60;
       const pcity=String(f[F.city]||'').trim().toLowerCase();
       if(myCity&&pcity&&pcity===myCity){score+=40;if(!mutual)reason='Habite à '+(f[F.city]||'').trim();}
       let pint=[];try{pint=JSON.parse(f[F.interests]||'[]');}catch{}
       const shared=(Array.isArray(pint)?pint:[]).map(s=>String(s).toLowerCase()).filter(x=>myInt.includes(x));
       if(shared.length){score+=shared.length*12;if(!mutual&&!(myCity&&pcity===myCity))reason=shared.length+' centre(s) d\'intérêt en commun';}
      }else if(pType==='player'){score+=60;}
      return{id:p.id,pseudo:f[F.displayPseudo]||f[F.pseudo]||'Joueur',photo:f[F.photo]||'',mutualFriends:mutual,reason,score};})
     .sort((a,b)=>b.score-a.score||a.pseudo.localeCompare(b.pseudo,'fr')).slice(0,12);
    return out(200,{players:suggestions});
   }
   if(action==='search'){
    const q=String(event.queryStringParameters?.q||'').trim().toLocaleLowerCase('fr');
    if(q.length<2)return out(200,{players:[]});
    const rows=await db.listPlayers();
    const relations=await db.listRelations();
    const blocked=new Set(relations.filter(r=>fields(r)[R.status]==='Bloquée'&&(fields(r)[R.from]===me.id||fields(r)[R.to]===me.id)).map(r=>fields(r)[R.from]===me.id?fields(r)[R.to]:fields(r)[R.from]));
    const players=rows.filter(x=>x.id!==me.id&&!blocked.has(x.id)&&String(fields(x)[F.status]||'').toLocaleLowerCase('fr').includes('accept')&&(String(fields(x)[F.pseudo]||'').toLocaleLowerCase('fr').includes(q)||String(fields(x)[F.uid]||'').includes(q))).slice(0,20).map(x=>({id:x.id,pseudo:fields(x)[F.pseudo]||'Joueur',uid:fields(x)[F.uid]||'',photo:fields(x)[F.photo]||'',relation:relations.find(r=>{const f=fields(r);return f[R.key]===[me.id,x.id].sort().join('_')})?.fields?.[R.status]||'Aucune'}));
    return out(200,{players});
   }
   if(action==='mutual'){
    const target=String(event.queryStringParameters?.with||'');if(!target)return out(400,{error:'Joueur manquant.'});
    const [players,allRelations]=await Promise.all([db.listPlayers(),db.listRelations()]);
    const friendsOf=id=>{const s=new Set();for(const r of allRelations){const f=fields(r);if(f[R.status]!=='Acceptée')continue;if(f[R.from]===id)s.add(f[R.to]);else if(f[R.to]===id)s.add(f[R.from]);}return s;};
    const mine=friendsOf(me.id),theirs=friendsOf(target);
    const mutualIds=[...mine].filter(id=>theirs.has(id)&&id!==me.id&&id!==target);
    const pmap=new Map(players.map(p=>[p.id,fields(p)]));
    const list=mutualIds.slice(0,30).map(id=>{const f=pmap.get(id)||{};return{id,pseudo:f[F.pseudo]||'Joueur',photo:f[F.photo]||''};});
    return out(200,{count:mutualIds.length,friends:list});
   }
   const rows=await db.listRelationsForPlayer(me.id);
   const mineRelations=rows.filter(x=>fields(x)[R.from]===me.id||fields(x)[R.to]===me.id);
   const otherIds=[...new Set(mineRelations.map(x=>fields(x)[R.from]===me.id?fields(x)[R.to]:fields(x)[R.from]).filter(Boolean))];
   const acceptedIds=mineRelations.filter(x=>fields(x)[R.status]==='Acceptée').map(x=>fields(x)[R.from]===me.id?fields(x)[R.to]:fields(x)[R.from]);
   let playerRows=[];
   if(otherIds.length){const want=new Set(otherIds);playerRows=(await db.listPlayers()).filter(p=>want.has(p.id));}
   const info=new Map(playerRows.map(p=>[p.id,{photo:fields(p)[F.photo]||'',displayPseudo:fields(p)[F.displayPseudo]||fields(p)[F.pseudo]||''}]));
   const presence=new Map(playerRows.filter(p=>acceptedIds.includes(p.id)).map(p=>{const stamp=fields(p)[F.lastSeen]||'';const age=stamp?Date.now()-Date.parse(stamp):Infinity;const circleStamp=fields(p)[F.circleSeen]||'';const circleAge=circleStamp?Date.now()-Date.parse(circleStamp):Infinity;return[p.id,{online:Number.isFinite(age)&&age>=-60000&&age<90000,lastSeen:stamp||null,circleOnline:Number.isFinite(circleAge)&&circleAge>=-60000&&circleAge<90000,circleLastSeen:circleStamp||null}];}));
   return out(200,{relations:mineRelations.map(x=>{const f=fields(x),outgoing=f[R.from]===me.id,otherId=outgoing?f[R.to]:f[R.from],inf=info.get(otherId)||{},pr=presence.get(otherId)||{online:false,lastSeen:null,circleOnline:false,circleLastSeen:null},acc=f[R.status]==='Acceptée';return{id:x.id,otherId,pseudo:inf.displayPseudo||(outgoing?f[R.toName]:f[R.fromName]),status:f[R.status],direction:outgoing?'sent':'received',created:f[R.created]||'',online:acc?pr.online:false,lastSeen:acc?pr.lastSeen:null,circleOnline:acc?pr.circleOnline:false,circleLastSeen:acc?pr.circleLastSeen:null,photo:(acc||f[R.status]==='Bloquée')?(inf.photo||''):''};})});
  }
  if(method!=='POST')return out(405,{error:'Méthode non autorisée.'});
  const action=String(b.action||'');
  if(action==='circle-presence'){
   await db.updatePlayer(me.id,{[F.circleSeen]:now});
   return out(200,{success:true,circleOnline:true,lastSeen:now});
  }
  if(action==='presence'){
   await db.updatePlayer(me.id,{[F.lastSeen]:now});
   return out(200,{success:true,online:true,lastSeen:now});
  }
  if(action==='request'){
   const target=String(b.targetId||'');if(!target||target===me.id)return out(400,{error:'Joueur invalide.'});
   const targetRecord=await db.getPlayerById(target);
   const targetFields=fields(targetRecord);if(!targetFields[F.pseudo]||!String(targetFields[F.status]||'').toLocaleLowerCase('fr').includes('accept'))return out(404,{error:'Joueur introuvable ou compte non actif.'});
   const key=[me.id,target].sort().join('_'),existing=await db.findRelationByKey(key);
   if(existing){const st=fields(existing)[R.status];if(st==='Acceptée')return out(409,{error:'Vous êtes déjà amis.'});if(st==='En attente')return out(200,{success:true,alreadyPending:true});if(st==='Bloquée')return out(403,{error:'Cette relation est bloquée.'});await db.updateRelation(existing.id,{[R.from]:me.id,[R.fromName]:myPseudo,[R.to]:target,[R.toName]:String(targetFields[F.pseudo]),[R.status]:'En attente',[R.updated]:now});}
   else await db.createRelation({[R.key]:key,[R.from]:me.id,[R.fromName]:myPseudo,[R.to]:target,[R.toName]:String(targetFields[F.pseudo]),[R.status]:'En attente',[R.created]:now,[R.updated]:now});
   try{await queuePlayerEventNotification(target,'Nouvelle demande d’ami',myPseudo+' souhaite devenir ton ami.','/#profile','friend-request:'+key+':'+now);}catch(error){console.warn('Notification de demande d’ami non envoyée:',error.message);}
   return out(201,{success:true,status:'En attente'});
  }
  if(action==='respond'){
   const id=String(b.relationId||''),decision=String(b.decision||'');if(!id||!['Acceptée','Refusée'].includes(decision))return out(400,{error:'Réponse invalide.'});
   const rec=await db.getRelationById(id),f=fields(rec);
   if(f[R.to]!==me.id||f[R.status]!=='En attente')return out(403,{error:'Cette demande ne peut pas être traitée.'});
   await db.updateRelation(id,{[R.status]:decision,[R.updated]:now});
   if(decision==='Acceptée'){
    try{await queuePlayerEventNotification(f[R.from],'Demande d’ami acceptée',myPseudo+' a accepté ta demande d’ami.','/#profile','friend-accepted:'+id);}catch(error){console.warn('Notification d’acceptation non envoyée:',error.message);}
    try{
     for(const pid of [me.id,f[R.from]]){
      await achievements.unlock(pid,'first_friend');
      const rels=await db.listRelationsForPlayer(pid);
      if(rels.filter(r=>fields(r)[R.status]==='Acceptée').length>=10)await achievements.unlock(pid,'social_10');
     }
    }catch(error){console.warn('Succès amis:',error.message);}
   }
   return out(200,{success:true});
  }
  if(action==='remove'){
   const id=String(b.relationId||'');if(!id)return out(400,{error:'Relation introuvable.'});
   const rec=await db.getRelationById(id),f=fields(rec);
   if(f[R.from]!==me.id&&f[R.to]!==me.id)return out(403,{error:'Action non autorisée.'});
   await db.deleteRelation(id);
   return out(200,{success:true});
  }
  if(action==='block'){
   const target=String(b.targetId||'');if(!target||target===me.id)return out(400,{error:'Joueur invalide.'});
   const key=[me.id,target].sort().join('_'),existing=await db.findRelationByKey(key);
   if(existing)await db.updateRelation(existing.id,{[R.from]:me.id,[R.to]:target,[R.status]:'Bloquée',[R.updated]:now});
   else await db.createRelation({[R.key]:key,[R.from]:me.id,[R.fromName]:myPseudo,[R.to]:target,[R.status]:'Bloquée',[R.created]:now,[R.updated]:now});
   return out(200,{success:true});
  }
  if(action==='unblock'){
   const target=String(b.targetId||'');if(!target)return out(400,{error:'Joueur invalide.'});
   const key=[me.id,target].sort().join('_'),existing=await db.findRelationByKey(key);
   if(existing&&fields(existing)[R.status]==='Bloquée')await db.deleteRelation(existing.id);
   if(b.notify===true){try{await queuePlayerEventNotification(target,'Déblocage',myPseudo+' t’a débloqué. Vous pouvez de nouveau interagir.','/#profile','unblocked:'+me.id+':'+target+':'+now);}catch(error){console.warn('Notification de déblocage:',error.message);}}
   return out(200,{success:true});
  }
  return out(400,{error:'Action inconnue.'});
 }catch(e){const status=e.status===429?429:500;return out(status,{error:status===429?'Le service est momentanément très sollicité. Réessaie dans quelques secondes.':e.message||'Erreur serveur.'});}
};
