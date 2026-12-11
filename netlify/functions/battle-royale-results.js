const {verify}=require('./auth');
const achievements=require('./achievements');
const db=require('../../src/db/index.js');
const H={'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};
const R=(status,data)=>({statusCode:status,headers:H,body:JSON.stringify(data)});
exports.handler=async event=>{
 if(event.httpMethod==='OPTIONS')return R(200,{});
 if(event.httpMethod!=='POST')return R(405,{error:'Méthode non autorisée'});
 if(!verify(event))return R(401,{error:'Session administrateur expirée.'});
 try{
  const x=JSON.parse(event.body||'{}');
  if(x.action==='restore'){
   if(!Array.isArray(x.records)||!x.records.length||x.records.length>500)throw Error('Sauvegarde de restauration invalide ou vide.');
   const allowed=['ID tournoi','ID inscription tournoi','Nom tournoi','Pseudo','Map','Classement','Kills','Points classement','Points kills','Total points','Capture résultat'];
   const clean=x.records.map(row=>{
    const source=row&&row.fields?row.fields:row;
    const fields={};
    for(const key of allowed)if(source&&source[key]!==undefined&&source[key]!==null)fields[key]=source[key];
    if(!fields['ID tournoi']||!fields.Pseudo)throw Error('Une ligne sauvegardée est incomplète.');
    return fields;
   });
   await db.createBattleRoyaleResultsBatch(clean);
   return R(200,{success:true,restored:clean.length});
  }
  if(x.action==='reset'){
   const tournamentId=String(x.tournamentId||'');
   if(!tournamentId)throw Error('Choisis un tournoi avant de réinitialiser son classement.');
   const records=(await db.listBattleRoyaleResults()).filter(r=>String(r.fields?.['ID tournoi']||'')===tournamentId);
   await db.deleteBattleRoyaleResults(records.map(r=>r.id));
   return R(200,{success:true,tournamentId,deleted:records.length,backup:records.map(r=>r.fields),message:'Résultats du tournoi réinitialisés.'});
  }
  const tid=String(x.tournamentId||''),count=Number(x.mapCount);
  if(!tid||![2,3].includes(count)||!Array.isArray(x.maps)||x.maps.length!==count)throw Error('Choisis un tournoi et 2 ou 3 maps.');
  const [tournaments,signups]=await Promise.all([db.listTournaments(),db.listTournamentSignups()]);
  const t=tournaments.find(r=>r.id===tid);if(!t)throw Error('Tournoi introuvable.');
  if(String(t.fields?.Jeu||'').toLowerCase()!=='battle royale')throw Error('Ce tournoi n’est pas en Battle Royale.');
  const eligible=new Map();
  signups.filter(r=>String(r.fields?.['ID tournoi']||'')===tid&&String(r.fields?.Statut||'').trim()==='Acceptée').forEach(r=>{
   const f=r.fields||{},n=f.Format==='E_sport'?4:(Number(String(f.Format||'1v1')[0])||1);
   for(let i=1;i<=n;i++){const pseudo=String(f['Joueur '+i]||'').trim();if(pseudo)eligible.set(pseudo.toLocaleLowerCase('fr'),{pseudo,signupId:r.id});}
  });
  if(!eligible.size)throw Error('Aucun joueur accepté dans ce tournoi.');
  const prepared=[];
  x.maps.forEach((map,m)=>{if(!Array.isArray(map.players))throw Error('Map invalide.');
   const seen=new Set();map.players.forEach(p=>{
    const key=String(p.pseudo||'').trim().toLocaleLowerCase('fr');if(!key||!eligible.has(key))return;
    if(seen.has(key))throw Error('Joueur en double sur la map '+(m+1)+'.');seen.add(key);
    const rank=Number(p.rank),kills=Number(p.kills);if(!Number.isSafeInteger(rank)||rank<1||!Number.isSafeInteger(kills)||kills<0)throw Error('Top ou kills invalide.');
    const placement=rank===1?20:rank===2?15:rank===3?10:0,player=eligible.get(key);
    prepared.push({'ID tournoi':tid,'ID inscription tournoi':player.signupId,'Nom tournoi':String(t.fields?.['Nom du tournoi']||''),'Pseudo':player.pseudo,'Map':m+1,'Classement':rank,'Kills':kills,'Points classement':placement,'Points kills':kills,'Total points':placement+kills,'Capture résultat':String(map.photo||'')});
   });
  });
  if(!prepared.length)throw Error('Aucun résultat valide.');
  const old=(await db.listBattleRoyaleResults()).filter(r=>String(r.fields?.['ID tournoi']||'')===tid);
  await db.deleteBattleRoyaleResults(old.map(r=>r.id));
  await db.createBattleRoyaleResultsBatch(prepared);
  try{
   const top1=[...new Set(prepared.filter(r=>Number(r.Classement)===1).map(r=>String(r.Pseudo||'').trim().toLocaleLowerCase('fr')).filter(Boolean))];
   if(top1.length){const all=await db.listPlayers();for(const pl of all){const pf=pl.fields||{};const name=String(pf['Nom affiché MALAWY']||pf['Pseudo Free Fire']||'').trim().toLocaleLowerCase('fr');if(name&&top1.includes(name))await achievements.unlock(pl.id,'first_win_top1');}}
  }catch(e){console.warn('Succès BR:',e.message);}
  const totals=new Map();prepared.forEach(f=>{const row=totals.get(f.Pseudo)||{pseudo:f.Pseudo,kills:0,placement:0,total:0};row.kills+=f.Kills;row.placement+=f['Points classement'];row.total+=f['Total points'];totals.set(f.Pseudo,row);});
  return R(200,{success:true,saved:prepared.length,players:[...totals.values()].sort((a,b)=>b.total-a.total)});
 }catch(e){return R(400,{error:e.message||'Erreur serveur'});}
};
