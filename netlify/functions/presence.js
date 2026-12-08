const {verifyPlayer}=require('./auth');
const TABLE='tblWeARZwdTBJrMiP',REL='tblQoAGcQhii58Hwe';
const F={player:'fld12eZop0VEKP0mS',pseudo:'fldJBTox63f0A6x3n',last:'fldBCUhUOABDJxAZQ',hide:'fldGamWVmLHus6dY0'};
const R={from:'fldV969gNKryDledy',to:'fldbn9UWoDNNZPpS6',status:'fldV1k5nClaf3CT9M'};
const db=require('../../src/db/index.js');
const out=(statusCode,data)=>({statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify(data)});
const body=e=>{try{return JSON.parse(e.body||'{}')}catch{return {}}};
exports.handler=async event=>{
 const me=verifyPlayer(event);if(!me)return out(401,{error:'Connecte-toi pour actualiser ta présence.'});
 const now=new Date(),b=body(event);
 try{
  const [player,relations,rows]=await Promise.all([db.getPlayerById(me.id),db.listRelations(),db.listPresence()]);
  const pseudo=String((player&&player.fields&&player.fields['Pseudo Free Fire'])||me.pseudo||'Joueur'),existing=rows.find(x=>x.fields?.[F.player]===me.id);
  if(event.httpMethod==='POST'){
   if(b.action==='privacy'){
    const hide=Boolean(b.hidden);
    if(existing)await db.updatePresence(existing.id,{[F.hide]:hide,[F.last]:now.toISOString(),[F.pseudo]:pseudo});
    else await db.createPresence({[F.player]:me.id,[F.pseudo]:pseudo,[F.last]:now.toISOString(),[F.hide]:hide});
    return out(200,{success:true,hidden:hide});
   }
   if(existing)await db.updatePresence(existing.id,{[F.last]:now.toISOString(),[F.pseudo]:pseudo});
   else await db.createPresence({[F.player]:me.id,[F.pseudo]:pseudo,[F.last]:now.toISOString(),[F.hide]:false});
  }
  if(!['GET','POST'].includes(event.httpMethod))return out(405,{error:'Méthode non autorisée.'});
  const friends=new Set(relations.filter(x=>x.fields?.[R.status]==='Acceptée'&&(x.fields[R.from]===me.id||x.fields[R.to]===me.id)).map(x=>x.fields[R.from]===me.id?x.fields[R.to]:x.fields[R.from]));
  const online=rows.filter(x=>friends.has(x.fields?.[F.player])&&!x.fields?.[F.hide]&&now-Date.parse(x.fields?.[F.last]||0)<120000).map(x=>({playerId:x.fields[F.player],pseudo:x.fields[F.pseudo]||'Ami',lastSeen:x.fields[F.last]}));
  return out(200,{online,hidden:Boolean(existing?.fields?.[F.hide]),heartbeatSeconds:45});
 }catch(e){return out(500,{error:e.message||'Erreur présence.'});}
};