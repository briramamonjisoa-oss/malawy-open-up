const {airtable,verifyPlayer}=require('./auth');
const TABLE='Visites profil';
const out=(statusCode,data)=>({statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Allow-Methods':'GET, POST, OPTIONS'},body:JSON.stringify(data)});
const body=e=>{try{return JSON.parse(e.body||'{}')}catch{return {}}};
const val=v=>'"'+String(v).replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"';

async function find(formula){
 const q=new URLSearchParams({pageSize:'100',filterByFormula:formula});
 const d=await airtable(encodeURIComponent(TABLE)+'?'+q);
 return d.records||[];
}
async function playersByIds(ids){
 if(!ids.length)return {};
 const clauses=ids.map(id=>`RECORD_ID()=${val(id)}`);
 const q=new URLSearchParams({pageSize:'100',filterByFormula:`OR(${clauses.join(',')})`});
 const d=await airtable('Inscriptions?'+q);
 const map={};
 (d.records||[]).forEach(r=>{const f=r.fields||{};map[r.id]={pseudo:f['Nom affiché MALAWY']||f['Pseudo Free Fire']||'Joueur',photo:f['Photo']||''};});
 return map;
}

exports.handler=async event=>{
 if(event.httpMethod==='OPTIONS')return out(200,{});
 const me=verifyPlayer(event);
 if(!me)return out(401,{error:'Connecte-toi pour voir les profils.'});
 const method=event.httpMethod||'GET';
 try{
  if(method==='POST'){
   const profileId=String(body(event).profileId||'');
   if(!profileId)return out(400,{error:'Profil manquant.'});
   if(profileId===me.id)return out(200,{success:true,self:true});
   const now=new Date().toISOString();
   const existing=await find(`AND({Visiteur ID}=${val(me.id)},{Profil ID}=${val(profileId)})`);
   if(existing[0]){
    await airtable(encodeURIComponent(TABLE)+'/'+encodeURIComponent(existing[0].id),{method:'PATCH',body:JSON.stringify({fields:{'Date':now}})});
   }else{
    await airtable(encodeURIComponent(TABLE),{method:'POST',body:JSON.stringify({records:[{fields:{'Visiteur ID':me.id,'Profil ID':profileId,'Date':now}}]})});
   }
   return out(201,{success:true});
  }
  const profileId=String(event.queryStringParameters&&event.queryStringParameters.profileId||'');
  if(!profileId)return out(400,{error:'Profil manquant.'});
  const rows=await find(`{Profil ID}=${val(profileId)}`);
  rows.sort((a,b)=>String((b.fields||{}).Date||'').localeCompare(String((a.fields||{}).Date||'')));
  const top=rows.slice(0,30);
  const info=await playersByIds([...new Set(top.map(r=>(r.fields||{})['Visiteur ID']).filter(Boolean))]);
  const visitors=top.map(r=>{const f=r.fields||{},id=f['Visiteur ID'],p=info[id]||{};return{id,pseudo:p.pseudo||'Joueur',photo:p.photo||'',date:f.Date||''};});
  return out(200,{count:rows.length,visitors});
 }catch(e){return out(500,{error:e.message||'Erreur visites.'});}
};
