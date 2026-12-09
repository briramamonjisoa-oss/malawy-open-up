const {verify}=require('./auth');
const {queuePlayerApproval}=require('./notifications');
const db=require('../../src/db/index.js');
const getTarget=(type,id)=>type==='team'?db.getTeamById(id):type==='player'?db.getPlayerById(id):null;
const updateTarget=(type,id,fields)=>type==='team'?db.updateTeam(id,fields):db.updatePlayer(id,fields);
exports.handler=async(event)=>{
 const headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Allow-Methods':'POST, OPTIONS'};
 if(event.httpMethod==='OPTIONS')return{statusCode:200,headers,body:''};
 if(event.httpMethod!=='POST')return{statusCode:405,headers,body:JSON.stringify({error:'Méthode non autorisée'})};
 if(!verify(event))return{statusCode:401,headers,body:JSON.stringify({error:'Session administrateur expirée. Reconnecte-toi.'})};
 try{
  const x=JSON.parse(event.body||'{}');let out;
  if(x.action==='updatePlayer'){
   const fields={'Statut inscription':x.status};if(x.photo)fields.Photo=x.photo;
   out=await db.updatePlayer(x.id,fields);
   const status=String(x.status||'').trim().toLocaleLowerCase('fr');
   if(['acceptée','acceptee','accepté','accepte','accepted'].includes(status)){
    await queuePlayerApproval({id:x.id,pseudo:out.fields?.['Pseudo Free Fire']||out.fields?.['Pseudo']||''});
   }
  }else if(x.action==='deletePlayer'){
   await db.deletePlayer(x.id);out={success:true};
  }else if(x.action==='addPoints'){
   const amount=Number(x.points);
   if(!Number.isSafeInteger(amount)||amount<=0)throw new Error('Le nombre de points doit être un entier positif.');
   if(!['team','player'].includes(x.targetType)||!x.id)throw new Error('Joueur ou équipe invalide.');
   const record=await getTarget(x.targetType,x.id);
   const current=Number(record?.fields?.Points)||0;
   out=await updateTarget(x.targetType,x.id,{Points:current+amount});
  }else if(x.action==='setPoints'){
   const amount=Number(x.points);
   if(!Number.isSafeInteger(amount)||amount<0)throw new Error('Le total de points doit être un entier positif ou égal à zéro.');
   if(!['team','player'].includes(x.targetType)||!x.id)throw new Error('Joueur ou équipe invalide.');
   out=await updateTarget(x.targetType,x.id,{Points:amount});
  }else if(x.action==='setPlayerStats'){
   const played=Number(x.played),wins=Number(x.wins);
   if(!x.id||!Number.isSafeInteger(played)||!Number.isSafeInteger(wins)||played<0||wins<0||wins>played)throw new Error('Statistiques invalides : les victoires doivent être comprises entre 0 et les matchs joués.');
   const losses=played-wins;
   const before=await db.getPlayerById(x.id);
   if(!before?.id)throw new Error('Joueur introuvable.');
   out=await db.updatePlayer(x.id,{'Victoires':wins,'Défaites':losses});
   const savedWins=Number(out.fields?.['Victoires']);
   const savedLosses=Number(out.fields?.['Défaites']);
   if(savedWins!==wins||savedLosses!==losses)throw new Error('Les statistiques n’ont pas été confirmées. Vérifie que les champs « Victoires » et « Défaites » sont des champs modifiables de type nombre.');
  }else if(x.action==='saveMatch'){
   if(!x.a||!x.b||x.a.toLowerCase()===x.b.toLowerCase())throw new Error('Indique deux joueurs différents.');
   const fields={'Équipe A':x.a,'Équipe B':x.b,'Score A':Number(x.sa)||0,'Score B':Number(x.sb)||0,'Mode':x.mode||'1 VS 1','Statut':'Terminé'};
   if(x.date)fields['Date du match']=new Date(x.date).toISOString();
   out=x.id?await db.updateMatch(x.id,fields):await db.createMatch(fields);
  }else if(x.action==='deleteMatch'){
   await db.deleteMatch(x.id);out={success:true};
  }else throw new Error('Action inconnue');
  return{statusCode:200,headers,body:JSON.stringify({success:true,result:out})};
 }catch(e){return{statusCode:400,headers,body:JSON.stringify({error:e.message})}}
};
