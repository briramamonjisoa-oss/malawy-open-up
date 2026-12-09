const {verifyPlayer}=require('./auth');
const db=require('../../src/db/index.js');
// Messages + réactions via la couche d'accès (Airtable/D1), forme {id, fields}
// à clés = IDs de champ.
const F={from:'fldV3hCY47mznFBfu',to:'fld1Kaj1hVyHDPeb0',status:'fldiPm5xI7CBgEq5q'};
const X={key:'fldhpIicgyhg5C3tY',message:'fldGfsp1SMu06bScV',player:'fld4GON2r9U35rOuE',emoji:'fldBNVtRerpvuTDKt',created:'fldNoCSVxyGi4MyJH'};
const allowed=new Set(['❤️','😂','👍','😮','😢','🔥']);
const out=(statusCode,data)=>({statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Allow-Methods':'GET, POST, OPTIONS'},body:JSON.stringify(data)});
const body=e=>{try{return JSON.parse(e.body||'{}')}catch{return {}}};
async function canSee(me,messageId){const m=await db.findMessageByMessageId(messageId);if(!m)return null;const f=m.fields||{},a=f[F.from],b=f[F.to];if(me.id!==a&&me.id!==b)return null;const ok=await db.areAccepted(a,b);return ok?m:null;}
exports.handler=async event=>{
 if(event.httpMethod==='OPTIONS')return out(200,{});
 const me=verifyPlayer(event);if(!me)return out(401,{error:'Connecte-toi.'});
 const b=body(event),id=String(event.queryStringParameters?.messageId||b.messageId||'');
 try{
  if(!id)return out(400,{error:'Message introuvable.'});
  const msg=await canSee(me,id);if(!msg)return out(403,{error:'Ce message ne t’est pas accessible.'});
  if(event.httpMethod==='GET'){
   const rows=await db.listReactionsForMessage(id);
   return out(200,{reactions:rows.map(r=>({playerId:r.fields?.[X.player],emoji:r.fields?.[X.emoji]}))});
  }
  if(event.httpMethod!=='POST')return out(405,{error:'Méthode non autorisée.'});
  if(b.action==='delete'){
   if((msg.fields||{})[F.from]!==me.id)return out(403,{error:'Tu ne peux supprimer que tes propres messages.'});
   await db.updateMessage(msg.id,{[F.status]:'Supprimé'});
   return out(200,{success:true,deleted:true});
  }
  const emoji=String(b.emoji||'');if(!allowed.has(emoji))return out(400,{error:'Réaction non autorisée.'});
  const key=id+':'+me.id,existing=await db.findReactionByKey(key);
  if(existing&&existing.fields?.[X.emoji]===emoji){await db.deleteMessageReaction(existing.id);return out(200,{success:true,removed:true});}
  if(existing)await db.updateMessageReaction(existing.id,{[X.emoji]:emoji,[X.created]:new Date().toISOString()});
  else await db.createMessageReaction({[X.key]:key,[X.message]:id,[X.player]:me.id,[X.emoji]:emoji,[X.created]:new Date().toISOString()});
  return out(200,{success:true,emoji});
 }catch(e){return out(500,{error:e.message||'Erreur réaction.'});}
};
