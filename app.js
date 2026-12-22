
const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);
// Configure Cloudinary here to enable photo uploads from the phone gallery.
const CLOUDINARY_CLOUD_NAME='owc0mtlg';
const CLOUDINARY_UPLOAD_PRESET='malawy_photos';
// L'API vit sur le Worker Cloudflare, pas nécessairement sur l'origine de la page.
// En local (wrangler dev), on reste sur la même origine ; en prod/APK, le Worker Cloudflare.
// (Même détection que access-forms.js, pour que le dev local et l'audit fonctionnent.)
const API_ORIGIN=/^(localhost|127\.0\.0\.1|\[::1\]?)$/.test(location.hostname)?'':'https://malawy-open-up.briramamonjisoa.workers.dev';

/* HASH photo viewer — shared gold/glass lightbox */
(function initMalawyPhotoViewer(){
 const selector='.feed-image,img.mou-chat-media,.feed-avatar img,.mou-home-avatar img,.mou-profile-avatar img,#profileAvatar img,.community-avatar img,.player-avatar img,.mou-friend-avatar img,#mouChatAvatar img,.mini-avatar img,.public-player-card img,.community-player-card img';
 const style=document.createElement('style');
 style.textContent=`
 #mouPhotoLightbox{position:fixed;inset:0;z-index:100500;display:flex;align-items:center;justify-content:center;padding:22px;background:rgba(0,0,0,.91);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);opacity:0;visibility:hidden;transition:opacity .2s ease,visibility .2s ease}
 #mouPhotoLightbox.is-open{opacity:1;visibility:visible}
 #mouPhotoLightbox .mou-photo-frame{position:relative;display:flex;flex-direction:column;align-items:center;gap:12px;max-width:min(94vw,900px);max-height:92vh}
 #mouPhotoLightbox .mou-photo-image{display:block;max-width:92vw;max-height:82vh;width:auto;height:auto;object-fit:contain;border:1px solid rgba(220,195,137,.68);border-radius:20px;box-shadow:0 0 0 5px rgba(220,195,137,.07),0 18px 70px rgba(0,0,0,.8),0 0 34px rgba(220,195,137,.13);background:#090909}
 #mouPhotoLightbox .mou-photo-caption{max-width:88vw;color:#e3d1a2;font:600 12px/1.4 system-ui,sans-serif;letter-spacing:.12em;text-align:center;text-transform:uppercase}
 #mouPhotoLightbox .mou-photo-close{position:absolute;top:-13px;right:-13px;z-index:2;display:grid;width:42px;height:42px;place-items:center;border:1px solid rgba(220,195,137,.65);border-radius:50%;background:linear-gradient(145deg,#282319,#090909);color:#f2dfad;font-size:25px;box-shadow:0 6px 22px #000;cursor:pointer}
 body.mou-photo-view-open{overflow:hidden}
 @media(max-width:480px){#mouPhotoLightbox{padding:14px}#mouPhotoLightbox .mou-photo-image{max-width:94vw;max-height:80vh;border-radius:15px}#mouPhotoLightbox .mou-photo-close{top:-10px;right:-7px}}
 `;
 document.head.appendChild(style);
 const layer=document.createElement('div');layer.id='mouPhotoLightbox';layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');layer.setAttribute('aria-label','Photo en grand format');
 layer.innerHTML='<div class="mou-photo-frame"><button type="button" class="mou-photo-close" aria-label="Fermer">×</button><img class="mou-photo-image" alt=""><div class="mou-photo-caption"></div></div>';
 document.body.appendChild(layer);
 const image=layer.querySelector('.mou-photo-image'),caption=layer.querySelector('.mou-photo-caption');
 const close=()=>{layer.classList.remove('is-open');document.body.classList.remove('mou-photo-view-open');image.removeAttribute('src');};
 const open=source=>{if(!source||!(source.startsWith('https://')||source.startsWith('http://')))return;image.src=source;caption.textContent='HASH';layer.classList.add('is-open');document.body.classList.add('mou-photo-view-open');};
 layer.addEventListener('click',e=>{if(e.target===layer||e.target.closest('.mou-photo-close'))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&layer.classList.contains('is-open'))close();});
 document.addEventListener('click',e=>{
  const img=e.target.closest(selector);
  if(!img||!img.getAttribute('src'))return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  open(img.currentSrc||img.src);
 },true);
})();

const state={players:[],guildInfo:null,matches:[],teams:[],tournamentGroups:[],token:sessionStorage.getItem('mou_admin_token')||'',playerToken:localStorage.getItem('mou_player_token')||'',admin:false,player:null};
document.body.classList.add('access-locked');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let pageHistory=[];
let currentPage='home';
const validPages=['home','community','register','profile','players','messages','matches','ranking','admin'];
function getSavedPage(){const saved=localStorage.getItem('mou_last_page')||'home';if(!validPages.includes(saved))return 'home';if(saved==='admin'&&!state.token)return 'home';return saved;}
function tab(n,remember=true){
 if(!document.getElementById(n))return;
 if(n==='profile'&&!state.playerToken){$('#playerProfile').hidden=true;$('#playerLoginForm').hidden=false;}
 if(remember&&n!==currentPage){pageHistory.push(currentPage);history.pushState({mouPage:n},'','#'+n);}
 try{(window.__mouScroll=window.__mouScroll||{})[currentPage]=window.scrollY||document.documentElement.scrollTop||0;}catch(e){}
 currentPage=n;
 try{const hero=document.getElementById('homeHero');if(hero)hero.style.display=(n==='home')?'':'none';}catch(e){}
 try{localStorage.setItem('mou_last_page',n);}catch(e){}
 $$('.page').forEach(x=>x.classList.toggle('active',x.id===n));
 $$('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===n));
 window.dispatchEvent(new CustomEvent('mou:page-change',{detail:{page:n}}));
 if(n==='admin'&&state.token){state.admin=true;$('#adminForm').hidden=true;$('#adminContent').hidden=false;renderAdmin();loadAll();loadRequestsInbox();}
 // Conserve la position de défilement par page, saut INSTANTANÉ (on neutralise
 // scroll-behavior:smooth le temps du changement de page) -> plus d'animation.
 try{const y=(window.__mouScroll||{})[n]||0;const de=document.documentElement,prev=de.style.scrollBehavior;de.style.scrollBehavior='auto';window.scrollTo(0,y);requestAnimationFrame(()=>{window.scrollTo(0,y);de.style.scrollBehavior=prev;});}catch(e){window.scrollTo(0,0);}
}
window.MOU_TAB=tab;
function addPageBackButtons(){
 $$('.page').forEach(p=>{
  if(p.id==='home'||p.querySelector('.page-back'))return;
  const b=document.createElement('button');b.type='button';b.className='secondary page-back';b.dataset.back='true';b.textContent='← Retour';p.insertBefore(b,p.firstChild);
 });
}
addPageBackButtons();
new MutationObserver(addPageBackButtons).observe($('main'),{childList:true});
document.addEventListener('click',e=>{
 const publicPlayer=e.target.closest('[data-public-player]');if(publicPlayer){showPublicPlayer(publicPlayer.dataset.publicPlayer);return;}
 const back=e.target.closest('[data-back]');
 if(back){const previous=pageHistory.pop()||'home';tab(previous,false);return;}
 const t=e.target.closest('[data-tab]');if(t){tab(t.dataset.tab);return;}
 const go=e.target.closest('[data-go]');if(go)tab(go.dataset.go);
});
const initialPage=getSavedPage();
history.replaceState({mouPage:initialPage,mouBase:true},'','#'+initialPage);
history.pushState({mouPage:initialPage,mouBackGuard:true,mouNavigationManaged:true},'','#'+initialPage);
tab(initialPage,false);
window.addEventListener('popstate',event=>{
 if(event.state?.mouNavigationManaged||event.state?.mouBase)return;
 const previous=pageHistory.pop()||'home';
 tab(previous,false);
});
async function api(path,opts={}){
 if(!navigator.onLine){window.dispatchEvent(new Event('mou:network-error'));throw Error('Vérifiez votre connexion Internet.');}
 if(path.startsWith('/.netlify/functions/'))path=API_ORIGIN+path;
 const headers={...(opts.headers||{})};if(state.token)headers.Authorization=`Bearer ${state.token}`;else if(state.playerToken)headers.Authorization=`Bearer ${state.playerToken}`;if(opts.body&&!headers['Content-Type'])headers['Content-Type']='application/json';
 try{const r=await fetch(path,{...opts,headers,cache:opts.cache||'no-store'});let d={};try{d=await r.json()}catch{}if(!r.ok)throw Error(d.error||`Erreur ${r.status}`);return d;}
 catch(error){if(error instanceof TypeError){window.dispatchEvent(new Event('mou:network-error'));throw Error('Vérifiez votre connexion Internet.');}throw error;}
}
window.addEventListener('mou:admin-auth',()=>{
 state.token=sessionStorage.getItem('mou_admin_token')||'';
 state.admin=Boolean(state.token);
 if(state.admin){$('#adminForm').hidden=true;$('#adminContent').hidden=false;loadAll();}
});
async function loadAll(){
 const errors=[];
 const jobs=await Promise.allSettled([
  api('/.netlify/functions/matches'),api('/.netlify/functions/teams'),api('/.netlify/functions/tournament-rosters'),api('/.netlify/functions/guild-info?fast=1'),
  fetch(API_ORIGIN+'/.netlify/functions/players?fast=1',{headers:state.token?{Authorization:'Bearer '+state.token}:{},cache:'no-store'}).then(async response=>{const payload=await response.json();if(!response.ok)throw new Error(payload.error||'Erreur '+response.status);if(!Array.isArray(payload))throw new Error('Réponse Airtable invalide : liste de joueurs attendue.');return payload;})
 ]);
 if(jobs.some(job=>job.status==='rejected'&&job.reason instanceof TypeError))window.dispatchEvent(new Event('mou:network-error'));
 if(jobs[4].status==='fulfilled'){state.players=jobs[4].value;const inboxCount=document.getElementById('inboxCount');if(inboxCount)inboxCount.textContent=String(state.players.length);}else{errors.push('Inscriptions : '+(jobs[4].reason?.message||'chargement impossible'));console.error(errors[errors.length-1]);}
 if(jobs[0].status==='fulfilled'&&Array.isArray(jobs[0].value))state.matches=jobs[0].value;else{errors.push('Matchs : '+(jobs[0].reason?.message||'indisponible'));console.error(errors[errors.length-1]);}
 if(jobs[1].status==='fulfilled'&&Array.isArray(jobs[1].value))state.teams=jobs[1].value;else{errors.push('Équipes : '+(jobs[1].reason?.message||'indisponible'));console.error(errors[errors.length-1]);}
 if(jobs[2].status==='fulfilled')state.tournamentGroups=jobs[2].value?.tournaments||[];else{state.tournamentGroups=[];console.error('Tournois/participants:',jobs[2].reason);}
 if(jobs[3].status==='fulfilled'&&jobs[3].value?.id){state.guildInfo=jobs[3].value;state.guildError='';}else{state.guildError=jobs[3].status==='rejected'?(jobs[3].reason?.message||'API guilde inaccessible'):(jobs[3].value?.error||'API guilde : réponse invalide');console.warn('Présence globale de la guilde indisponible:',state.guildError);}
 state.adminLoadErrors=errors;
 if(state.admin){try{renderAdmin();}catch(error){console.error('Erreur affichage panneau admin:',error);const list=document.getElementById('adminPlayers');if(list)list.innerHTML='<p class="message">Erreur affichage joueurs : '+esc(error.message||'erreur inconnue')+'</p>';}}
 try{render();}catch(error){console.error('Erreur affichage public:',error);}
 saveCache();
 setTimeout(refreshPlayerRanksInBackground,12000);
}
function saveCache(){try{if(!state.players||!state.players.length)return;localStorage.setItem('mou_cache_data',JSON.stringify({players:state.players,matches:state.matches,teams:state.teams,tournamentGroups:state.tournamentGroups,guildInfo:state.guildInfo}));}catch(e){}}
function hydrateCache(){try{const c=JSON.parse(localStorage.getItem('mou_cache_data')||'null');if(!c)return;if(Array.isArray(c.players)&&c.players.length)state.players=c.players;if(Array.isArray(c.matches))state.matches=c.matches;if(Array.isArray(c.teams))state.teams=c.teams;if(Array.isArray(c.tournamentGroups))state.tournamentGroups=c.tournamentGroups;if(c.guildInfo)state.guildInfo=c.guildInfo;try{render();}catch(e){}}catch(e){}}
let playerRankSyncBusy=false,lastPlayerRankSync=0;
async function refreshPlayerRanksInBackground(){
 if(playerRankSyncBusy||!navigator.onLine||Date.now()-lastPlayerRankSync<300000)return;
 playerRankSyncBusy=true;lastPlayerRankSync=Date.now();
 try{const r=await fetch(API_ORIGIN+'/.netlify/functions/players?sync=1',{headers:state.token?{Authorization:'Bearer '+state.token}:{},cache:'no-store'});if(r.ok){const players=await r.json();if(Array.isArray(players)){state.players=players;try{render();}catch(error){console.warn('Rendu après synchronisation Free Fire:',error.message);}}}}
 catch(error){console.warn('Synchronisation Free Fire en arrière-plan:',error.message);}
 finally{playerRankSyncBusy=false;}
}

function isAcceptedPlayer(p){const s=String(p.status||'').trim().toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'');return !s||['accepte','acceptee','accepted','valide','validee','approved'].includes(s)}
function ranking(){
 const map=new Map();
 state.players.filter(isAcceptedPlayer).forEach(player=>{const name=String(player.pseudo||'').trim();if(!name)return;const wins=Number(player.wins)||0,losses=Number(player.losses)||0;map.set(name,{name,photo:player.photo||'',playerId:player.playerId||'',freeFireProfile:player.freeFireProfile||null,points:Number(player.points)||0,wins,losses,played:wins+losses,score:0,_winsFromMatches:0,_lossesFromMatches:0,_playedFromMatches:0});});
 state.matches.filter(x=>{const s=String(x.status||'').trim().toLocaleLowerCase('fr');return !s||s==='termine'||s==='terminé'||s==='completed';}).forEach(x=>{const a=String(x.a||'').trim(),b=String(x.b||'').trim();if(!a||!b)return;const getPlayer=name=>{const existing=[...map.entries()].find(([key])=>key.toLowerCase()===name.toLowerCase());if(existing)return existing[1];const player=state.players.find(p=>String(p.pseudo||'').toLowerCase()===name.toLowerCase());const created={name,photo:player?.photo||'',playerId:player?.playerId||'',freeFireProfile:player?.freeFireProfile||null,points:Number(player?.points)||0,wins:0,losses:0,played:0,score:0,_winsFromMatches:0,_lossesFromMatches:0,_playedFromMatches:0};map.set(name,created);return created;};const A=getPlayer(a),B=getPlayer(b),sa=Number(x.sa)||0,sb=Number(x.sb)||0;A._playedFromMatches++;B._playedFromMatches++;A.score+=sa;B.score+=sb;if(sa>sb){A._winsFromMatches++;A.points+=3;}else if(sb>sa){B._winsFromMatches++;B.points+=3;}else{A.points++;B.points++;}});
 return [...map.values()].map(p=>{const wins=Math.max(p.wins,p._winsFromMatches),losses=Math.max(p.losses,p._playedFromMatches-p._winsFromMatches);return {...p,wins,losses,played:Math.max(p.played,p._playedFromMatches)};}).sort((a,b)=>b.points-a.points||b.wins-a.wins||b.score-a.score||a.name.localeCompare(b.name));
}
function avatar(p){const letter=esc((p.name||p.pseudo||'?').slice(0,1).toUpperCase());return p.photo?`<img src="${esc(p.photo)}" alt="Photo ${esc(p.name||p.pseudo)}" onerror="this.remove();this.parentElement.textContent='${letter}'">`:letter}
window.MOU_OPEN_PUBLIC_PLAYER=pseudo=>showPublicPlayer(pseudo);
window.MOU_PLAYER_BY_NAME=pseudo=>state.players.find(x=>String(x.pseudo||'').toLowerCase()===String(pseudo||'').toLowerCase())||null;
window.MOU_PLAYERS=()=>state.players||[];
window.MOU_SELF=()=>state.player||null;
window.MOU_IS_ADMIN=()=>!!state.admin;
window.MOU_RELOAD_PROFILE=()=>{try{return loadPlayerProfile();}catch(e){}};
window.MOU_FF_RANK_CARD=(code,pts,mode)=>freeFireRankCard(code,pts,mode);
function showPublicPlayer(pseudo){
 const p=state.players.find(x=>String(x.pseudo||'').toLowerCase()===String(pseudo||'').toLowerCase());
 if(!p)return;
 const rank=ranking().find(x=>x.name.toLowerCase()===String(pseudo).toLowerCase());
 const played=Math.max(rank?.played||0,(Number(p.wins)||0)+(Number(p.losses)||0));
 let modal=$('#publicPlayerModal');
 if(!modal){
  modal=document.createElement('div');modal.id='publicPlayerModal';modal.className='public-player-overlay';modal.hidden=true;
  modal.innerHTML='<div class="public-player-card" role="dialog" aria-modal="true" aria-labelledby="publicPlayerName"><button type="button" class="public-player-close" aria-label="Fermer">×</button><div id="publicPlayerPhoto" class="player-avatar"></div><h3 id="publicPlayerName"></h3><p id="publicPlayerMode"></p><p id="publicPlayerUid" class="muted"></p><span id="publicPlayerStatus" class="status"></span><div class="stats"><article><strong id="publicPlayerPoints">0</strong><span>Points</span></article><article><strong id="publicPlayerWins">0</strong><span>Victoires</span></article><article><strong id="publicPlayerLosses">0</strong><span>Défaites</span></article></div><p id="publicPlayerPlayed" class="muted"></p><div id="publicPlayerFreeFireRanks" class="public-player-ranks"></div></div>';
  document.body.append(modal);
  modal.addEventListener('click',e=>{if(e.target===modal||e.target.closest('.public-player-close'))modal.hidden=true;});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal&&!modal.hidden)modal.hidden=true;});
 }
 $('#publicPlayerName').textContent=p.pseudo;
 $('#publicPlayerMode').textContent=p.mode||'Joueur HASH';
 $('#publicPlayerUid').innerHTML=p.playerId?'UID Free Fire : <span class="selectable">'+esc(p.playerId)+'</span> <button type="button" class="mou-copy-btn" data-copy="'+esc(p.playerId)+'">Copier</button>':'';
 $('#publicPlayerStatus').textContent='Statut : '+(p.status||'Accepté');
 $('#publicPlayerPoints').textContent=Number(p.points)||rank?.points||0;
 $('#publicPlayerWins').textContent=Number(p.wins)||rank?.wins||0;
 $('#publicPlayerLosses').textContent=Number(p.losses)||0;
 $('#publicPlayerPlayed').textContent=played+' match(s) enregistré(s)';
 const profile=p.freeFireProfile||{},ff=profile.basicInfo||{},clanValue=profile.clanBasicInfo,clan=Array.isArray(clanValue)?(clanValue[0]||{}):(clanValue||{}),captain=profile.captainBasicInfo||{};const rankBox=$('#publicPlayerFreeFireRanks');if(rankBox)rankBox.innerHTML=p.freeFireProfile?'<h4>RANGS FREE FIRE</h4><div class="public-rank-grid"><div class="freefire-rank-section"><small>BATTLE ROYALE</small>'+freeFireRankCard(ff.rank,ff.rankingPoints,'br')+'</div><div class="freefire-rank-section"><small>CLASH SQUAD</small>'+freeFireRankCard(ff.csRank,ff.csRankingPoints,'cs')+'</div></div><h4 class="public-player-extra-title">INFORMATIONS DU JOUEUR</h4><div class="public-player-extra-grid"><article><small>NIVEAU FREE FIRE</small><b><svg viewBox="0 0 24 24" style="width:1em;height:1em;vertical-align:-2px;margin-right:4px;fill:#e6b24e;stroke:none"><path d="M12 2.8 14.7 9l6.5.6-4.9 4.3 1.5 6.3L12 17l-5.8 3.4 1.5-6.3L2.8 9.6 9.3 9Z"/></svg>Niveau '+(Number(ff.level)||'—')+'</b></article><article><small>LIKES</small><b>'+(Number(ff.liked)||0).toLocaleString('fr-FR')+'</b></article><article><small>GUILDE</small><b>'+esc(clan.clanName||'Aucune guilde')+'</b><span>Niveau '+(Number(clan.clanLevel)||'—')+' · '+(Number(clan.memberNum)||0)+' membres</span></article><article><small>CHEF DE GUILDE</small><b>'+esc(captain.nickname||'Non disponible')+'</b><span>'+(captain.accountId?'UID : '+esc(captain.accountId):'')+'</span></article></div>':'<p class="muted">Profil Free Fire : en attente de synchronisation.</p>';
 $('#publicPlayerPhoto').innerHTML=p.photo?'<img src="'+esc(p.photo)+'" alt="Photo de '+esc(p.pseudo)+'">':esc(p.pseudo.slice(0,1).toUpperCase());
 modal.hidden=false;
}
function render(){const accepted=state.players.filter(isAcceptedPlayer);const rank=ranking();const completedMatches=state.matches.filter(x=>{const status=String(x.status||'').trim().toLocaleLowerCase('fr');return !status||status==='termine'||status==='terminé'||status==='completed';});$('#statPlayers').textContent=accepted.length;$('#statMatches').textContent=completedMatches.length;$('#statWins').textContent=rank.reduce((total,player)=>total+player.wins,0);
$('#playersList').innerHTML=state.tournamentGroups.length?state.tournamentGroups.map(t=>`<article class="tournament-roster-card">
 <div class="tournament-roster-head">${t.poster?`<img class="tournament-roster-poster" src="${esc(t.poster)}" alt="Logo ${esc(t.name)}">`:'<div class="tournament-roster-placeholder"><svg viewBox="0 0 24 24" style="width:34px;height:34px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg></div>'}
 <div class="tournament-roster-title"><span class="eyebrow">TOURNOI</span><h3>${esc(t.name)}</h3><small>${esc(t.game)} · ${esc(t.format)}${t.date?' · '+esc(new Date(t.date).toLocaleDateString('fr-FR')):''}</small></div></div>
 <div class="tournament-roster-body"><b>JOUEURS INSCRITS</b>
 ${t.signups.map(s=>`<div class="tournament-signup-row">${s.logo?`<img class="tournament-team-logo" src="${esc(s.logo)}" alt="Logo équipe">`:''}<div class="tournament-signup-info">${s.teamName?`<strong>${esc(s.teamName)}</strong>`:''}<div class="tournament-player-names">${(s.playerDetails||s.players.map(name=>({name,photo:''}))).map(player=>`<button type="button" class="tournament-player-chip public-player-row" data-public-player="${esc(player.name.replace(/ \(remplaçant\)$/i,''))}" aria-label="Voir le profil de ${esc(player.name)}">${player.photo?`<img src="${esc(player.photo)}" alt="Photo ${esc(player.name)}" loading="lazy" onerror="this.remove()">`:''}<span>${esc(player.name)}</span></button>`).join('')}</div></div><span class="tournament-signup-status ${s.status==='Acceptée'?'approved':'pending'}">${esc(s.status)}</span></div>`).join('')}
 </div></article>`).join(''):'<p class="muted">Aucune inscription à un tournoi pour le moment.</p>';
const community=state.players.filter(isAcceptedPlayer).slice().sort((a,b)=>String(a.pseudo||'').localeCompare(String(b.pseudo||''),'fr'));
const search=String(document.getElementById('communityPlayerSearch')?.value||'').trim().toLocaleLowerCase('fr');
const visiblePlayers=community.filter(p=>!search||String(p.pseudo||'').toLocaleLowerCase('fr').includes(search)||String(p.playerId||'').includes(search));
$('#communityPlayersCount').textContent=community.length+' joueur(s) validé(s) dans la communauté mondiale';
const playerLoadError=(state.adminLoadErrors||[]).find(message=>message.startsWith('Inscriptions :'));
$('#communityPlayersList').innerHTML=playerLoadError
 ? '<p class="message">Impossible de charger les joueurs : '+esc(playerLoadError.replace(/^Inscriptions : /,''))+'</p><p class="muted">Vérifie ta connexion puis appuie sur Actualiser.</p>'
 : visiblePlayers.length?visiblePlayers.map(p=>{
 const bi=p.freeFireProfile?.basicInfo||{};
 const onlineFlag=typeof bi.isOnline==='boolean'?bi.isOnline:(typeof bi.online==='boolean'?bi.online:null);
 const presence=onlineFlag===true?'En ligne':onlineFlag===false?'Hors ligne':'Présence individuelle non fournie';
 const presenceClass=onlineFlag===true?'online':onlineFlag===false?'offline':'unknown';
 const last=bi.lastLoginAt?new Date(Number(bi.lastLoginAt)*1000).toLocaleString('fr-FR'):'Non communiquée';
 return '<button type="button" class="community-player-card public-player-row" data-public-player="'+esc(p.pseudo)+'"><span class="community-avatar">'+(p.photo?'<img src="'+esc(p.photo)+'" alt="" loading="lazy">':esc(String(p.pseudo||'?').slice(0,1).toUpperCase()))+'</span><span class="community-player-main"><b>'+esc(p.pseudo)+'</b><small>UID '+esc(p.playerId||'—')+' · Niveau '+esc(bi.level??'—')+'</small><small>Communauté mondiale · '+esc(p.status||'Compte validé')+'</small><small>Dernière connexion : '+esc(last)+'</small></span><span class="community-presence '+presenceClass+'"><i></i>'+presence+'</span></button>';
}).join(''):'<p class="muted">'+(search?'Aucun joueur ne correspond à cette recherche.':'Aucun joueur validé pour le moment. Les nouveaux joueurs apparaîtront ici après validation de leur compte.')+'</p>';
const manualStats=rank;
$('#publicMatchList').innerHTML=(manualStats.length?'<h3>STATISTIQUES DES JOUEURS</h3>'+manualStats.map(p=>'<div class="item"><div><b>'+esc(p.name)+'</b><small>'+p.played+' match(s) · '+p.wins+' victoire(s) · '+p.losses+' défaite(s)</small></div><strong>'+p.wins+'/'+p.played+'</strong></div>').join(''):'')+(state.matches.filter(x=>x.status==='Terminé'||!x.status).length?'<h3>RÉSULTATS DES MATCHS</h3>'+state.matches.filter(x=>x.status==='Terminé'||!x.status).map(x=>'<div class="item"><div><b>'+esc(x.a)+' vs '+esc(x.b)+'</b><small>'+esc(x.date||'')+'</small></div><strong>'+(Number(x.sa)||0)+' — '+(Number(x.sb)||0)+'</strong></div>').join(''):'')||'<p class="muted">Aucune statistique ni résultat enregistré pour le moment.</p>';
$('#topPlayers').innerHTML=rank.length?rank.slice(0,3).map((p,i)=>`<button type="button" class="top-player rank-${i+1} public-player-row" data-public-player="${esc(p.name)}"><b>${i===0?'TOP 1':'TOP '+(i+1)}</b><div class="player-avatar">${avatar(p)}</div><strong>${esc(p.name)}</strong><big>${p.points} <small>PTS</small></big><span>${p.wins} victoire(s) · ${p.played} match(s)</span></button>`).join(''):'<p class="muted">Le podium apparaîtra après les premiers matchs.</p>';
$('#rankingList').innerHTML=rank.map((p,i)=>{const bi=p.freeFireProfile?.basicInfo||{};return `<button type="button" class="item public-player-row ranking-player-row" data-public-player="${esc(p.name)}"><div class="ranking-player-main"><b>#${i+1} ${esc(p.name)}</b><small>${p.wins} victoire(s) · ${p.played} match(s) · score ${p.score}</small><span class="ranking-mini-ranks">${p.freeFireProfile?'BR '+esc(freeFireRankInfo(bi.rank,bi.rankingPoints,'br').name)+' · CS '+esc(freeFireRankInfo(bi.csRank,bi.csRankingPoints,'cs').name):'Rangs Free Fire non synchronisés'}</span></div><strong>${p.points} pts</strong></button>`}).join('')||'<p class="muted">Aucun joueur classé pour le moment.</p>';
const teams=[...state.teams].sort((a,b)=>b.points-a.points||b.wins-a.wins||a.name.localeCompare(b.name));
$('#topTeams').innerHTML=teams.length?teams.slice(0,3).map((t,i)=>`<article class="top-player rank-${i+1}"><b>${i===0?'TOP 1':'TOP '+(i+1)}</b><strong>${esc(t.name)}</strong><big>${t.points} <small>PTS</small></big><span>${esc(t.format||'Équipe')} · ${esc(t.tournament||'')}</span></article>`).join(''):'<p class="muted">Le podium des équipes apparaîtra après les premières validations.</p>';
$('#teamsRankingList').innerHTML=teams.map((t,i)=>`<div class="item"><div><b>#${i+1} ${esc(t.name)}</b><small>${esc(t.format||'Équipe')} · ${esc(t.tournament||'')} · ${esc(t.players||'')}</small></div><strong>${t.points} pts</strong></div>`).join('')||'<p class="muted">Aucune équipe pour le moment.</p>';}
$('#regForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),msg=$('#regMsg');msg.textContent='Envoi…';try{await api('/.netlify/functions/register',{method:'POST',body:JSON.stringify({pseudo:String(f.get('pseudo')).trim(),playerId:String(f.get('ffid')).trim(),mode:String(f.get('mode')),pin:String(f.get('pin')||'')})});msg.textContent='Inscription envoyée ! En attente de validation.';e.target.reset();await loadAll()}catch(x){msg.textContent='Erreur : '+x.message}});

$('#gateAdminForm')?.addEventListener('submit',async e=>{
 e.preventDefault();const msg=$('#gateAdminMsg'),button=e.submitter;button.disabled=true;msg.textContent='Vérification du code…';
 try{
  const r=await fetch(API_ORIGIN+'/.netlify/functions/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:e.target.code.value})});
  const d=await r.json();if(!r.ok)throw Error(d.error||'Code administrateur incorrect');
  state.token=d.token;state.admin=true;sessionStorage.setItem('mou_admin_token',state.token);
  document.body.classList.remove('access-locked');$('#accessGate').hidden=true;
  $('#adminForm').hidden=true;$('#adminContent').hidden=false;await loadAll();tab('admin',false);
 }catch(err){msg.textContent=err.message;}finally{button.disabled=false;}
});
$('#refresh')?.addEventListener('click',loadAll);
$('#refreshTournamentParticipants')?.addEventListener('click',loadAll);
$('#refreshCommunity')?.addEventListener('click',loadAll);
$('#communityPlayerSearch')?.addEventListener('input',()=>render());
$('#adminForm').addEventListener('submit',async e=>{e.preventDefault();const msg=$('#adminMsg');msg.textContent='Connexion…';try{const d=await api('/.netlify/functions/admin',{method:'POST',body:JSON.stringify({code:e.target.pin.value})});state.token=d.token;state.admin=true;sessionStorage.setItem('mou_admin_token',state.token);window.dispatchEvent(new Event('mou:admin-auth'));e.target.hidden=true;$('#adminContent').hidden=false;msg.textContent='Connecté';await loadAll();}catch(x){msg.textContent=x.message}});


const FREE_FIRE_RANK_SPRITE='assets/freefire-ranks-hd.webp';
const FREE_FIRE_RANK_POS={
 B1:[0,0],B2:[1,0],B3:[2,0],S1:[3,0],S2:[4,0],S3:[5,0],
 G1:[6,0],G2:[0,1],G3:[1,1],G4:[2,1],P1:[3,1],P2:[4,1],P3:[5,1],P4:[6,1],
 D1:[0,2],D2:[1,2],D3:[2,2],D4:[3,2],D45:[4,2],D5:[5,2],
 H1:[6,2],H2:[0,3],H3:[1,3],H4:[2,3],H5:[3,3],
 M1:[4,3],M2:[5,3],M3:[6,3],M4:[0,4],
 BRGM1:[1,4],BRGM2:[2,4],BRGM3:[3,4],BRGM4:[4,4],BRGM5:[5,4],BRGM6:[6,4]
};
// Décodage complet des grades Free Fire. Base vérifiée : code 301 = Bronze I,
// puis +1 par division jusqu'à Diamant IV (318), identique en BR et CS. Au-delà
// (Héroïque / Maître / Grand maître) = spécifique au mode. Tout code >= 301 est
// décodé par tranche → plus jamais de « grade non détecté ».
const ffRoman=n=>['','I','II','III','IV','V'][n]||'';
function freeFireDecode(code,mode){
 // Bronze → Diamant (identique aux deux modes)
 if(code>=301&&code<=303)return{name:'Bronze',division:ffRoman(code-300),asset:'B'+(code-300)};
 if(code>=304&&code<=306)return{name:'Argent',division:ffRoman(code-303),asset:'S'+(code-303)};
 if(code>=307&&code<=310)return{name:'Or',division:ffRoman(code-306),asset:'G'+(code-306)};
 if(code>=311&&code<=314)return{name:'Platine',division:ffRoman(code-310),asset:'P'+(code-310)};
 if(code>=315&&code<=318)return{name:'Diamant',division:ffRoman(code-314),asset:'D'+(code-314)};
 // Sommet du classement
 if(mode==='cs'){
  if(code>=319&&code<=320)return{name:'Héroïque',division:'',asset:'H'+Math.min(5,code-318)};
  if(code===321)return{name:'Maître',division:'',asset:'M1'};
  if(code===322)return{name:'Maître élite',division:'',asset:'M2'};
  if(code>=323)return{name:'Grand maître',division:ffRoman(Math.min(5,code-322)),asset:'BRGM'+Math.min(6,code-322)};
 }else{
  if(code>=319&&code<=325)return{name:'Héroïque',division:'',asset:'H'+Math.min(5,code-318)};
  if(code>=326&&code<=327)return{name:'Héroïque élite',division:'',asset:'H5'};
  if(code>=328&&code<=329)return{name:'Maître',division:'',asset:'M'+Math.min(4,code-327)};
  if(code>=330)return{name:'Grand maître',division:'',asset:'BRGM6'};
 }
 return null;
}
function freeFireRankInfo(rankCode,points,mode='br'){
 const code=Number(rankCode),raw=Math.max(0,Number(points)||0);
 const decoded=Number.isFinite(code)&&code>=301?freeFireDecode(code,mode):null;
 if(!decoded){
  // Pas de grade classé renvoyé par Free Fire (ou saison non commencée)
  return {name:raw>0?'Classé':'Non classé',division:'',tier:'',asset:'',code:Number.isFinite(code)&&code>0?code:null,points:raw,displayValue:raw,mode,known:false};
 }
 return {...decoded,tier:decoded.asset,code,points:raw,displayValue:raw,mode,known:true};
}
function freeFireRankCard(rankCode,points,mode='br'){
 const info=freeFireRankInfo(rankCode,points,mode),pos=FREE_FIRE_RANK_POS[info.asset],value=info.displayValue??info.points;
 const icon=pos?'<span class="freefire-rank-emblem" role="img" aria-label="Emblème '+(mode==='cs'?'Clash Squad':'Battle Royale')+' '+esc(info.name)+'" style="background-position:'+((pos[0]/6)*100)+'% '+((pos[1]/4)*100)+'%"></span>': '<span class="freefire-rank-emblem is-unknown" role="img" aria-label="Grade Free Fire non reconnu">?</span>';
 const grade=info.name+(info.division?' '+info.division:'');
 const label=mode==='cs'
  ?'<span class="freefire-rank-copy"><b>'+esc(grade)+'</b><small><svg viewBox="0 0 24 24" style="width:11px;height:11px;vertical-align:-1px;fill:#e6b24e" aria-hidden="true"><path d="M12 2.8 14.7 9l6.5.6-4.9 4.3 1.5 6.3L12 17l-5.8 3.4 1.5-6.3L2.8 9.6 9.3 9Z"/></svg> '+value.toLocaleString('fr-FR')+' · code '+(info.code??'—')+'</small></span>'
  :'<span class="freefire-rank-copy"><b>'+esc(grade)+'</b><small>'+value.toLocaleString('fr-FR')+' points · code '+(info.code??'—')+'</small></span>';
 return '<div class="freefire-rank-tile '+(mode==='cs'?'is-cs':'is-br')+'">'+icon+label+'</div>';
}

// Refonte comptes : adapte le profil et la navbar selon Joueur / Membre.
function renderAccountProfile(p){
 const member=p&&p.accountType==='member';
 const h2=document.querySelector('#profile h2');if(h2)h2.textContent=member?'MON PROFIL':'MON PROFIL JOUEUR';
 const uidWrap=$('#profileUidWrap');if(uidWrap)uidWrap.style.display=member?'none':'';
 // La photo de profil se gère désormais dans Paramètres → on retire la section photo du profil
 // (Joueur ET Membre). Les éléments restent dans le DOM pour ne pas casser les handlers.
 const edit=$('.mou-profile-edit');if(edit)edit.style.display='none';
 const ps=$('#playerStats');if(ps)ps.hidden=member;
 const ms=$('#memberStats');if(ms)ms.hidden=!member;
 const ma=$('#memberAbout');if(ma)ma.hidden=!member;
 const mt=$('#profileMatchesTitle'),mm=$('#profileMatches');
 if(mt)mt.hidden=member;if(mm)mm.hidden=member;
 if(member){
  const ff=$('#freeFireProfileCard');if(ff)ff.hidden=true;
  const c=p.memberStats||{};
  const set=(id,v)=>{const el=$(id);if(el)el.textContent=Number(v)||0;};
  set('#memberViews',c.views);set('#memberFriends',c.friends);set('#memberLikes',c.likes);set('#memberStars',c.stars);
  const since=p.memberSince?new Date(p.memberSince).toLocaleDateString('fr-FR',{year:'numeric',month:'long'}):'';
  const st=$('#profileStatus');if(st)st.textContent=since?'Membre depuis '+since:'Membre';
  const ints=p.interests||[];
  const about=
   (p.bio?'<div class="item"><div><b>Bio</b><small>'+esc(p.bio)+'</small></div></div>':'')+
   (p.city?'<div class="item"><div><b>Ville</b><small>'+esc(p.city)+'</small></div></div>':'')+
   (ints.length?'<div class="item"><div><b>Centres d\'intérêt</b><small>'+ints.map(esc).join(' · ')+'</small></div></div>':'');
  if(ma)ma.innerHTML='<h3 class="mou-about-title">À PROPOS</h3>'+(about||'<p class="muted">Complète ton profil dans les Paramètres (bio, ville, centres d\'intérêt).</p>');
 }else{
  const st=$('#profileStatus');if(st)st.textContent='Statut : '+(p.status||'');
 }
 try{if(window.MOU_NAV_SET_ROLE)window.MOU_NAV_SET_ROLE(member?'member':'player');}catch(e){}
 try{if(window.MOU_APPLY_COVER)window.MOU_APPLY_COVER();}catch(e){}
}
async function loadPlayerProfile(options={}){
 if(!state.playerToken)return;
 try{
  const controller=new AbortController(),profileTimeout=setTimeout(()=>controller.abort(),20000);
  let r;try{r=await fetch(API_ORIGIN+'/.netlify/functions/player-account'+(options.silent?'':'?fast=1'),{headers:{Authorization:'Bearer '+state.playerToken},cache:'no-store',signal:controller.signal});}finally{clearTimeout(profileTimeout);}
  const p=await r.json().catch(()=>({}));if(!r.ok){if(r.status===401||r.status===403){state.playerToken='';localStorage.removeItem('mou_player_token');}throw Error(p.error||'Profil temporairement inaccessible ('+r.status+').');}
  state.player=p;
  fetch(API_ORIGIN+'/.netlify/functions/guild-info?fast=1',{cache:'no-store'}).then(gr=>gr.json()).then(gd=>{if(gd?.id){state.guildInfo=gd;try{render();}catch(e){}}}).catch(e=>console.warn('Guilde Free Fire non actualisée:',e.message));// La vérification silencieuse du profil ne doit pas déclencher une navigation.$('#playerLoginForm').hidden=true;$('#playerProfile').hidden=false;document.body.classList.remove('access-locked');$('#accessGate').hidden=true;
  $('#profilePseudo').textContent=p.pseudo;$('#profileUid').textContent='UID : '+p.playerId;$('#profileStatus').textContent='Statut : '+p.status;
  $('#profilePoints').textContent=p.points;$('#profileWins').textContent=p.wins;$('#profileLosses').textContent=p.losses;
  const ff=p.freeFireProfile||{},bi=ff.basicInfo||{},clan=state.guildInfo&&String(state.guildInfo.id)==='3076348376'?{...ff.clanBasicInfo,clanName:state.guildInfo.name,clanLevel:state.guildInfo.level,memberNum:state.guildInfo.members,capacity:state.guildInfo.capacity}:ff.clanBasicInfo||{},pet=ff.petInfo||{};
  const ffCard=$('#freeFireProfileCard');
  if(ffCard){
   const dateValue=Number(bi.lastLoginAt||0),lastLogin=dateValue?new Date(dateValue*1000).toLocaleString('fr-FR'):'Non communiqué';
   const inGuild=String(clan.clanId||'')==='3076348376';
   ffCard.hidden=!Object.keys(bi).length;
   ffCard.innerHTML = Object.keys(bi).length ? [
    '<div class="freefire-head"><div><span class="eyebrow">FREE FIRE · PROFIL SYNCHRONISÉ</span><h3>', esc(bi.nickname || p.pseudo),
    '</h3><small>UID ', esc(bi.accountId || p.playerId), ' · Région ', esc(bi.region || 'ME'),
    '</small></div><span class="freefire-guild-state ', inGuild ? 'is-member' : 'not-member', '">',
    inGuild ? 'Membre C•I•A FF' : 'Guilde différente / inconnue',
    '</span></div><div class="freefire-grid">',
    '<div><b>', esc(bi.level ?? '—'), '</b><small>Niveau</small></div>',
    '<div><b>', esc(bi.liked ?? '—'), '</b><small>Likes</small></div>',
    '<div class="freefire-rank-section"><small>BATTLE ROYALE</small>', freeFireRankCard(bi.rank,bi.rankingPoints,'br'), '</div>',
    
    '<div class="freefire-rank-section"><small>CLASH SQUAD</small>', freeFireRankCard(bi.csRank,bi.csRankingPoints,'cs'), '</div>',
    
    '</div><div class="freefire-extra"><span>Guilde : <b>', esc(clan.clanName || 'Non renseignée'),
    '</b> · Niveau ', esc(clan.clanLevel ?? '—'), ' · ', esc(clan.memberNum ?? '—'), '/', esc(clan.capacity ?? '—'),
    '</span><span>Chef de guilde : <b>',esc(state.guildInfo?.leader||ff.captainBasicInfo?.nickname||'Non renseigné'),'</b> · UID : ',esc(state.guildInfo?.leaderUid||ff.captainBasicInfo?.accountId||'—'),'</span><span>Dernière connexion connue : ', esc(lastLogin),
    '</span><span>Crédit : ', esc(ff.creditScoreInfo?.creditScore ?? '—'), ' · Compagnon : ',
    esc(pet.name || '—'), ' (niv. ', esc(pet.level ?? '—'), ')</span><span>Synchronisé : ',
    esc(p.freeFireSyncedAt ? new Date(p.freeFireSyncedAt).toLocaleString('fr-FR') : 'Pas encore'),
    '</span><small>Ces données ne constituent pas un statut en ligne en temps réel.</small></div>'
   ].join('') : '<p class="muted">Profil Free Fire indisponible pour le moment.</p>';
  }
  const profilePlayed=(Number(p.wins)||0)+(Number(p.losses)||0);
  $('#profileAvatar').innerHTML=p.photo?'<img src="'+esc(p.photo)+'" alt="Photo joueur">':esc(p.pseudo.slice(0,1).toUpperCase());
  $('#profileMatches').innerHTML='<div class="item"><div><b>Statistiques cumulées</b><small>'+profilePlayed+' match(s) · '+(Number(p.wins)||0)+' victoire(s) · '+(Number(p.losses)||0)+' défaite(s)</small></div><strong>'+(Number(p.wins)||0)+'/'+profilePlayed+'</strong></div>'+p.matches.map(m=>'<div class="item"><div><b>'+esc(m.a)+' vs '+esc(m.b)+'</b><small>'+ (m.date?new Date(m.date).toLocaleDateString('fr-FR'):'')+'</small></div><strong>'+m.sa+' — '+m.sb+'</strong></div>').join('');
  renderAccountProfile(p);
  if(ffCard&&p.accountType!=='member'&&!ffCard.hidden)ffCard.insertAdjacentHTML('beforeend','<button type="button" class="mou-ff-sensi" data-open-sensi><svg viewBox="0 0 24 24" style="width:1em;height:1em;vertical-align:-2px;margin-right:6px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/></svg>Trouver mon Sensi</button>');
  try{updateSettingsProfileOptions();}catch(e){}
 }catch(e){if(options.silent&&state.player){console.warn('Actualisation du rang Free Fire impossible :',e.message);return;}if(state.playerToken&&navigator.onLine===false){console.warn('Session conservée hors ligne :',e.message);return;}if(state.playerToken&& !state.player){console.warn('Vérification de session impossible, accès conservé :',e.message);$('#gateMsg').textContent='Connexion au serveur impossible. Vérifie Internet puis réessaie.';document.body.classList.remove('access-locked');$('#accessGate').hidden=true;$('#playerLoginForm').hidden=true;$('#playerProfile').hidden=true;if(getSavedPage()==='profile')tab('home',false);return;}state.player=null;$('#playerProfile').hidden=true;$('#playerLoginForm').hidden=false;document.body.classList.add('access-locked');$('#accessGate').hidden=false;$('#gateMsg').textContent=e.message;}
}
window.addEventListener('mou:player-auth',async()=>{
 const msg=$('#gateMsg');
 try{
  state.playerToken=localStorage.getItem('mou_player_token')||'';
  if(!state.playerToken)throw new Error('Session joueur introuvable sur cet appareil.');
  await loadPlayerProfile();
  if(!state.player)throw new Error(msg.textContent||'Le profil n’a pas pu être chargé.');
  $('#accessGate').hidden=true;
  document.body.classList.remove('access-locked');
  $('#playerLoginForm').hidden=true;
  $('#playerProfile').hidden=false;
  tab('profile');
 }catch(error){
  console.error('Ouverture profil joueur:',error);
  if(msg)msg.textContent='Connexion validée, mais ouverture du profil impossible : '+error.message;
 }
});
$('#showSignup').onclick=()=>{$('#playerSignupForm').hidden=false;$('#playerLoginForm').hidden=true;};
$('#showLogin').onclick=()=>{$('#playerSignupForm').hidden=true;$('#playerLoginForm').hidden=false;};
async function prepareSignupNotifications(){
 if(window.MalawyAndroid&&typeof window.MalawyAndroid.requestFcmToken==='function'){
  const existing=localStorage.getItem('mou_fcm_saved_token');if(existing)return {fcmToken:existing};
  return await new Promise((resolve,reject)=>{
   let done=false;const finish=(fn,value)=>{if(done)return;done=true;window.removeEventListener('mou:fcm-token',handler);clearTimeout(timer);fn(value);};
   const handler=event=>{const token=String(event.detail||'').trim();if(token.length>40)finish(resolve,{fcmToken:token});else finish(reject,new Error('Jeton de notification Android invalide.'));};
   const timer=setTimeout(()=>finish(reject,new Error('Autorisation de notification Android nécessaire. Réessaie.')),15000);
   window.addEventListener('mou:fcm-token',handler,{once:true});try{window.MalawyAndroid.requestFcmToken();}catch(error){finish(reject,error);}
  });
 }
 if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window))throw Error('Les notifications ne sont pas disponibles sur cet appareil.');
 if(Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted')throw Error('Tu dois autoriser les notifications pour créer ton compte.');
 const registration=await navigator.serviceWorker.ready;let subscription=await registration.pushManager.getSubscription();
 if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob('BBpVJbMZlNL6Zf9zNlaU7MuWUFqPKGJFEVmxCq9Oe86W1UpfoYo-Ql4YoyUt8P_RhLVGAiDtl1kXHisuyAGINwI'.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))});
 return {subscription:subscription.toJSON()};
}
$('#playerSignupForm').addEventListener('submit',async e=>{
 e.preventDefault();const f=new FormData(e.target),msg=$('#signupMsg'),button=e.submitter;button.disabled=true;
 try{
  const uid=String(f.get('playerId')||'').trim(),pin=String(f.get('pin')||''),file=f.get('photo');
  if(!/^[0-9]{5,40}$/.test(uid))throw Error('Entre un UID Free Fire valide.');
  if(!file||!file.size)throw Error('La photo de profil est obligatoire.');
  if(!/^[0-9]{4,8}$/.test(pin))throw Error('Le PIN doit contenir 4 à 8 chiffres.');
  msg.textContent='Activation des notifications obligatoires…';const push=await prepareSignupNotifications();
  msg.textContent='Envoi de ta photo…';const photo=await uploadPhoto(file);
  msg.textContent='Vérification du profil Free Fire…';
  const r=await fetch(API_ORIGIN+'/.netlify/functions/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({playerId:uid,pin,photo,...push})});
  const out=await r.json();if(!r.ok)throw Error(out.error||'Inscription impossible');if(!out.token)throw Error('Compte créé. Connecte-toi avec ton UID et ton PIN.');
  state.playerToken=out.token;localStorage.setItem('mou_player_token',out.token);
  if(push.fcmToken)localStorage.setItem('mou_fcm_saved_token',push.fcmToken);
  msg.textContent='Profil vérifié ! Bienvenue sur HASH.';
  e.target.reset();await loadPlayerProfile();window.dispatchEvent(new Event('mou:player-auth'));
  if(state.player){$('#accessGate').hidden=true;document.body.classList.remove('access-locked');$('#playerSignupForm').hidden=true;$('#playerProfile').hidden=false;tab('profile');}
 }catch(err){msg.textContent=err.message||'Une erreur est survenue.';}finally{button.disabled=false;}
});
$('#playerLoginForm').addEventListener('submit',async e=>{
 e.preventDefault();const f=new FormData(e.target),msg=$('#gateMsg'),button=e.submitter;button.disabled=true;msg.textContent='Vérification…';
 try{const r=await fetch(API_ORIGIN+'/.netlify/functions/player-account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pseudo:String(f.get('pseudo')).trim(),playerId:String(f.get('playerId')).trim(),pin:String(f.get('pin'))})});const out=await r.json();if(!r.ok)throw Error(out.error||'Connexion impossible');
 state.playerToken=out.token;localStorage.setItem('mou_player_token',out.token);await loadPlayerProfile();window.dispatchEvent(new Event('mou:player-auth'));if(state.player){tab('profile');$('#playerLoginForm').hidden=true;$('#playerProfile').hidden=false;document.body.classList.remove('access-locked');$('#accessGate').hidden=true;}
 }catch(err){msg.textContent=err.message;}finally{button.disabled=false;}
});
$('#saveProfilePhoto').addEventListener('click',async()=>{
 const file=$('#profilePhoto').files[0],msg=$('#profileMsg');if(!file){msg.textContent='Choisis une photo avant de continuer.';return;}
 try{msg.textContent='Envoi de la photo…';const photo=await uploadPhoto(file);const r=await fetch(API_ORIGIN+'/.netlify/functions/player-account',{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer '+state.playerToken},body:JSON.stringify({photo})});const d=await r.json();if(!r.ok)throw Error(d.error||'Enregistrement impossible');msg.textContent='Photo mise à jour !';await loadPlayerProfile();}
 catch(e){msg.textContent=e.message;}
});
// Déconnexion complète : nettoie TOUT (jetons, caches, état mémoire, push, session Firebase,
// cache SW privé, historique de retour) pour qu'aucune donnée de l'ancien compte ne subsiste.
function mouConfirm(title,msg){
 return new Promise(resolve=>{
  const bd=document.createElement('div');bd.style.cssText='position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;padding:22px;background:rgba(0,0,0,.66);backdrop-filter:blur(6px)';
  bd.innerHTML='<div role="dialog" aria-modal="true" style="max-width:360px;width:100%;background:linear-gradient(180deg,#1b1812,#0a090c);border:1px solid rgba(216,189,122,.25);border-radius:20px;padding:22px;color:#f3ead4;font-family:Inter,Arial,sans-serif"><b style="font-size:18px;color:#fff">'+esc(title)+'</b><p style="margin:10px 0 18px;color:#aaa295;font-size:14px;line-height:1.5">'+esc(msg||'')+'</p><div style="display:flex;gap:10px"><button type="button" data-no style="flex:1;padding:12px;border-radius:12px;border:1px solid #51452f;background:transparent;color:#ddd;font-weight:800;cursor:pointer">Annuler</button><button type="button" data-yes style="flex:1;padding:12px;border-radius:12px;border:0;background:linear-gradient(145deg,#e67a7a,#c23b3b);color:#fff;font-weight:900;cursor:pointer">Se déconnecter</button></div></div>';
  document.body.appendChild(bd);
  const done=v=>{bd.remove();resolve(v);};
  bd.addEventListener('click',e=>{if(e.target===bd||e.target.closest('[data-no]'))done(false);else if(e.target.closest('[data-yes]'))done(true);});
 });
}
async function logoutEverything(){
 if(!await mouConfirm('Se déconnecter ?','Tu devras te reconnecter pour accéder à ton compte.'))return;
 const oldToken=state.playerToken,oldFcm=localStorage.getItem('mou_fcm_saved_token')||'';
 // --- Démontage SYNCHRONE d'abord (jamais bloqué par le réseau) : aucune donnée ne subsiste. ---
 // 1) Stockage local/session : jetons, caches, brouillons, état compagnon, préférences du compte.
 try{
  ['mou_player_token','mou_admin_token','mou_cache_data','mou_fcm_saved_token','mou_last_page','mou_presence_on'].forEach(k=>localStorage.removeItem(k));
  Object.keys(localStorage).forEach(k=>{if(/^(mou_draft|mou_feed_draft|mou_companion|mou_cmp|mou_self|mou_profile|mou_story_draft)/i.test(k))localStorage.removeItem(k);});
  sessionStorage.clear();
 }catch(e){}
 // 2) État en mémoire + arrêt des boucles (les refresh par compte se neutralisent, state.player=null).
 state.playerToken='';state.player=null;state.token='';state.admin=false;
 state.players=[];state.matches=[];state.teams=[];state.tournamentGroups=[];state.guildInfo=null;
 try{window.dispatchEvent(new Event('mou:logout'));}catch(e){}
 // 3) Historique de retour Android : empêcher de rouvrir l'app connectée.
 try{pageHistory=[];}catch(e){}
 try{if(window.MOU_RESET_BACK)window.MOU_RESET_BACK();}catch(e){}
 // 4) Fermer la page Paramètres et revenir à l'écran de connexion.
 try{const sp=document.getElementById('mouSettingsPage');if(sp)sp.classList.remove('open');document.body.classList.remove('mou-panel-open');window.MOU_SETTINGS_ACTIVE=false;}catch(e){}
 try{if(window.MOU_APPLY_COVER)window.MOU_APPLY_COVER();}catch(e){}
 const adminForm=$('#adminForm'),adminContent=$('#adminContent');if(adminContent)adminContent.hidden=true;if(adminForm){adminForm.hidden=false;try{adminForm.reset();}catch(e){}}
 $('#playerProfile').hidden=true;$('#playerLoginForm').hidden=false;try{$('#playerLoginForm').reset();}catch(e){}
 document.body.classList.add('access-locked');$('#accessGate').hidden=false;
 const gm=$('#gateMsg');if(gm)gm.textContent='Déconnecté.';
 tab('home',false);
 // --- Nettoyages best-effort EN ARRIÈRE-PLAN (non bloquants) : push, Firebase, cache SW privé. ---
 (async()=>{
  try{
   if('serviceWorker'in navigator&&'PushManager'in window){
    const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();
    if(sub){const info=sub.toJSON();
     try{await fetch(API_ORIGIN+'/.netlify/functions/notifications',{method:'POST',headers:{'Content-Type':'application/json',...(oldToken?{Authorization:'Bearer '+oldToken}:{})},body:JSON.stringify({action:'unsubscribe',endpoint:info.endpoint})});}catch(e){}
     try{await sub.unsubscribe();}catch(e){}}
   }
   if(oldToken&&oldFcm){try{await fetch(API_ORIGIN+'/.netlify/functions/notifications',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+oldToken},body:JSON.stringify({action:'unsubscribe-fcm',fcmToken:oldFcm})});}catch(e){}}
   try{if(window.MalawyAndroid&&typeof window.MalawyAndroid.clearFcmToken==='function')window.MalawyAndroid.clearFcmToken();}catch(e){}
  }catch(e){}
  try{if(window.MOU_FB&&typeof window.MOU_FB.signOut==='function')window.MOU_FB.signOut();}catch(e){}
  try{if(navigator.serviceWorker&&navigator.serviceWorker.controller)navigator.serviceWorker.controller.postMessage({type:'MOU_CLEAR_PRIVATE'});}catch(e){}
 })();
}
window.MOU_LOGOUT=logoutEverything;
$('#playerLogout').onclick=()=>logoutEverything();

const settingsMenu=$('#settingsMenu'),settingsToggle=$('#settingsToggle');
function closeSettings(){settingsMenu.hidden=true;settingsToggle.setAttribute('aria-expanded','false');}
settingsToggle.addEventListener('click',()=>{settingsMenu.hidden=!settingsMenu.hidden;settingsToggle.setAttribute('aria-expanded',String(!settingsMenu.hidden));$('#pinResetWrap').hidden=!state.playerToken;updateSettingsProfileOptions();$('#themeToggle').innerHTML=document.body.dataset.theme==='light'?'<svg viewBox="0 0 24 24" style="width:1em;height:1em;vertical-align:-2px;margin-right:5px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M21 12.8A8 8 0 1 1 11.2 3 6.3 6.3 0 0 0 21 12.8Z"/></svg> Mode sombre':'<svg viewBox="0 0 24 24" style="width:1em;height:1em;vertical-align:-2px;margin-right:5px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><circle cx="12" cy="12" r="4"/><path d="M12 3v1M12 20v1M3 12h1M20 12h1M5.6 5.6l.7.7M17.7 17.7l.7.7M18.4 5.6l-.7.7M6.3 17.7l-.7.7"/></svg> Mode clair';});
document.addEventListener('click',e=>{if(!e.target.closest('#settingsMenu')&&!e.target.closest('#settingsToggle'))closeSettings();});
const savedTheme=localStorage.getItem('mou_theme')||'dark';document.body.dataset.theme=savedTheme;
const savedAccent=localStorage.getItem('mou_accent')||'gold';document.body.dataset.accent=savedAccent;
document.querySelectorAll('[data-accent]').forEach(button=>{button.setAttribute('aria-pressed',String(button.dataset.accent===savedAccent));button.addEventListener('click',()=>{document.body.dataset.accent=button.dataset.accent;localStorage.setItem('mou_accent',button.dataset.accent);document.querySelectorAll('[data-accent]').forEach(x=>x.setAttribute('aria-pressed',String(x===button)));});});

$('#themeToggle').onclick=()=>{const next=document.body.dataset.theme==='light'?'dark':'light';document.body.dataset.theme=next;localStorage.setItem('mou_theme',next);$('#themeToggle').innerHTML=next==='light'?'<svg viewBox="0 0 24 24" style="width:1em;height:1em;vertical-align:-2px;margin-right:5px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M21 12.8A8 8 0 1 1 11.2 3 6.3 6.3 0 0 0 21 12.8Z"/></svg> Mode sombre':'<svg viewBox="0 0 24 24" style="width:1em;height:1em;vertical-align:-2px;margin-right:5px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><circle cx="12" cy="12" r="4"/><path d="M12 3v1M12 20v1M3 12h1M20 12h1M5.6 5.6l.7.7M17.7 17.7l.7.7M18.4 5.6l-.7.7M6.3 17.7l-.7.7"/></svg> Mode clair';};
$('#settingsLogout').onclick=()=>{closeSettings();if(state.playerToken)$('#playerLogout').click();if(state.admin)$('#logout').click();if(!state.playerToken&&!state.admin){$('#accessGate').hidden=false;$('#gateMsg').textContent='Tu es déjà déconnecté.';}};
$('#pinResetForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),msg=$('#pinResetMsg'),button=e.target.querySelector('button[type="submit"]');const currentPin=String(f.get('currentPin')||''),newPin=String(f.get('newPin')||'');if(!/^[0-9]{4,8}$/.test(newPin)){msg.textContent='Le nouveau PIN doit contenir 4 à 8 chiffres.';return;}button.disabled=true;msg.textContent='Mise à jour…';try{const r=await fetch(API_ORIGIN+'/.netlify/functions/player-account',{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer '+state.playerToken},body:JSON.stringify({action:'changePin',currentPin,newPin})});const d=await r.json();if(!r.ok)throw Error(d.error||'Impossible de modifier le PIN');e.target.reset();msg.textContent='Code PIN modifié avec succès.';}catch(err){msg.textContent=err.message;}finally{button.disabled=false;}});
// Paramètres > Mon profil : photo, nom/pseudo (1×/2 semaines), compagnon, Sensi (Joueurs).
function updateSettingsProfileOptions(){
 const logged=!!state.playerToken;
 // MOU_SELF() ne doit jamais faire échouer l'affichage : un compte Joueur (UID+PIN, sans
 // account_type ou 'player') ne doit JAMAIS être pris pour un Membre.
 let member=false;try{const self=window.MOU_SELF&&window.MOU_SELF();member=!!(self&&self.accountType==='member');}catch(e){member=false;}
 const show=(id,v)=>{const el=$(id);if(el)el.hidden=!v;};
 show('#setProfileTitle',logged);show('#setPhotoBtn',logged);show('#setNameBtn',logged);show('#setCompanionBtn',logged);show('#setSensiBtn',logged&&!member);
 if(!logged){const w=$('#nameChangeWrap');if(w)w.hidden=true;}
 try{if(window.MOU_SETTINGS_REFRESH)window.MOU_SETTINGS_REFRESH();}catch(e){}
}
// Raccourci « Trouver mon Sensi » (tuile Profil Free Fire + page Paramètres).
document.addEventListener('click',e=>{if(e.target.closest('[data-open-sensi]')){e.preventDefault();if(window.MOU_openSensi)window.MOU_openSensi();}});
$('#setPhotoBtn')&&($('#setPhotoBtn').onclick=()=>{closeSettings();tab('profile');setTimeout(()=>$('#profilePhoto')&&$('#profilePhoto').click(),140);});
$('#setCompanionBtn')&&($('#setCompanionBtn').onclick=()=>{closeSettings();if(window.MOU_COMPANION_OPEN)window.MOU_COMPANION_OPEN();});
$('#setSensiBtn')&&($('#setSensiBtn').onclick=()=>{closeSettings();if(window.MOU_openSensi)window.MOU_openSensi();});
$('#setNameBtn')&&($('#setNameBtn').onclick=()=>{const w=$('#nameChangeWrap');if(!w)return;w.hidden=!w.hidden;if(!w.hidden){const self=window.MOU_SELF&&window.MOU_SELF(),info=$('#nameChangeInfo'),nx=self&&self.nextNameChange?new Date(self.nextNameChange):null;if(info)info.textContent=(nx&&nx.getTime()>Date.now())?('Prochain changement possible le '+nx.toLocaleDateString('fr-FR')+'.'):'Tu peux changer ton pseudo maintenant (ensuite 1 fois toutes les 2 semaines).';}});
$('#nameChangeForm')&&$('#nameChangeForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),msg=$('#nameChangeMsg'),button=e.target.querySelector('button[type="submit"]');const pseudo=String(f.get('pseudo')||'').trim();button.disabled=true;msg.textContent='Mise à jour…';try{const r=await fetch(API_ORIGIN+'/.netlify/functions/player-account',{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer '+state.playerToken},body:JSON.stringify({action:'changeName',pseudo})});const d=await r.json();if(!r.ok)throw Error(d.error||'Changement impossible');msg.textContent='Pseudo mis à jour !';e.target.reset();await loadPlayerProfile();const info=$('#nameChangeInfo');if(info&&d.nextNameChange)info.textContent='Prochain changement possible le '+new Date(d.nextNameChange).toLocaleDateString('fr-FR')+'.';}catch(err){msg.textContent=err.message;}finally{button.disabled=false;}});

if(state.playerToken)loadPlayerProfile();
if(state.admin)renderAdmin();
$('#logout').onclick=()=>{state.admin=false;state.token='';sessionStorage.removeItem('mou_admin_token');$('#adminContent').hidden=true;$('#adminForm').hidden=false;$('#adminForm').reset();$('#adminMsg').textContent='Déconnecté'};
async function loadRequestsInbox(){
 const box=$('#inboxPlayers'),msg=$('#inboxMessage'),count=$('#inboxCount');
 if(msg)msg.textContent='Récupération des inscriptions…';
 try{
  const response=await fetch(API_ORIGIN+'/.netlify/functions/players?inbox='+Date.now(),{headers:state.token?{Authorization:'Bearer '+state.token}:{},cache:'no-store'});
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'Erreur '+response.status);
  if(!Array.isArray(data))throw Error('Format de réponse invalide');
  state.players=data;
  if(count)count.textContent=String(data.length);
  if(msg)msg.textContent=data.length+' inscription(s) enregistrée(s) — toutes les demandes, quel que soit leur statut.';
  if(box)box.innerHTML=data.map(p=>'<article class="item admin-player"><div class="admin-player-main"><div class="mini-avatar">'+avatar({name:p.pseudo,photo:p.photo})+'</div><div><b>'+esc(p.pseudo)+'</b><small>ID Free Fire : '+esc(p.playerId||'non renseigné')+'</small><small>Mode : '+esc(p.mode||'')+' · Statut : '+esc(p.status||'En attente')+'</small></div></div><div class="admin-player-controls"><select data-inbox-status="'+esc(p.id)+'"><option '+(p.status==='En attente'?'selected':'')+'>En attente</option><option '+(p.status==='Accepté'?'selected':'')+'>Accepté</option><option '+(p.status==='Refusé'?'selected':'')+'>Refusé</option><option '+(p.status==='Banni'?'selected':'')+'>Banni</option></select><button type="button" class="primary" data-inbox-save="'+esc(p.id)+'">Enregistrer</button></div></article>').join('')||'<p class="muted">Aucune inscription dans Airtable.</p>';
  box?.querySelectorAll('[data-inbox-save]').forEach(button=>button.addEventListener('click',async()=>{
   const id=button.dataset.inboxSave,select=box.querySelector('[data-inbox-status="'+CSS.escape(id)+'"]');
   button.disabled=true;
   try{await api('/.netlify/functions/admin-data',{method:'POST',body:JSON.stringify({action:'updatePlayer',id,status:select.value})});await loadRequestsInbox();await loadAll();}
   catch(error){alert('Enregistrement impossible : '+error.message);}
   finally{button.disabled=false;}
  }));
 }catch(error){if(msg)msg.textContent='Erreur de chargement : '+error.message;console.error('Boîte des demandes:',error);}
}
function setRequestsInboxOpen(open){const panel=$('#requestsInbox');if(!panel)return;panel.hidden=!open;document.body.classList.toggle('requests-inbox-open',open);if(open)loadRequestsInbox();}
$('#openRequestsInbox')?.addEventListener('click',()=>setRequestsInboxOpen($('#requestsInbox').hidden));
$('#closeRequestsInbox')?.addEventListener('click',()=>setRequestsInboxOpen(false));
$('#refreshRequestsInbox')?.addEventListener('click',loadRequestsInbox);
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('#requestsInbox')?.hidden)setRequestsInboxOpen(false);});

async function uploadPhoto(file){if(!CLOUDINARY_CLOUD_NAME||!CLOUDINARY_UPLOAD_PRESET)throw Error('Cloudinary non configuré dans app.js.');const fd=new FormData();fd.append('file',file);fd.append('upload_preset',CLOUDINARY_UPLOAD_PRESET);const r=await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,{method:'POST',body:fd});const d=await r.json();if(!r.ok)throw Error(d.error?.message||'Échec de l’envoi de la photo');return d.secure_url}
window.MOU_UPLOAD_PHOTO=uploadPhoto;
async function renderAdmin(){if(!state.admin)return;$('#adminContent').hidden=false;$('#adminForm').hidden=true;const pending=state.players.filter(p=>!isAcceptedPlayer(p)&&!['refuse','refusee','banni','banned'].includes(String(p.status||'').trim().toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'')));const pendingTitle=document.getElementById('pendingRequestsTitle');if(pendingTitle)pendingTitle.textContent='Demandes en attente ('+pending.length+')';$('#adminPlayers').innerHTML=(state.players.map(p=>`<article class="item admin-player"><div class="admin-player-main"><div class="mini-avatar">${avatar({name:p.pseudo,photo:p.photo})}</div><div><b>${esc(p.pseudo)}</b><small>ID : ${esc(p.playerId||'non renseigné')} · ${esc(p.mode||'')}</small><small>Statut : ${esc(p.status||'En attente')}</small></div></div><div class="admin-player-controls"><select data-status="${esc(p.id)}"><option ${p.status==='En attente'?'selected':''}>En attente</option><option ${p.status==='Accepté'?'selected':''}>Accepté</option><option ${p.status==='Refusé'?'selected':''}>Refusé</option><option ${p.status==='Banni'?'selected':''}>Banni</option></select><input class="photo-input" type="file" accept="image/*"data-photo="${esc(p.id)}"><div class="item-actions"><button class="secondary" data-save-player="${esc(p.id)}">Enregistrer</button><button class="danger" data-delete-player="${esc(p.id)}">Supprimer</button></div></div></article>`).join('')||'<p class="muted">Aucune inscription retournée par Airtable.</p>')+(state.adminLoadErrors?.length?'<p class="message">Erreur de chargement : '+esc(state.adminLoadErrors.join(' · '))+'</p>':'');
const statsForm=$('#playerStatsForm');
if(statsForm){const playerSelect=statsForm.elements.playerId;const selectedPlayerId=playerSelect.value;const options=state.players.filter(isAcceptedPlayer);playerSelect.innerHTML='<option value="">Choisir un joueur</option>'+options.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.pseudo)+' · '+(Number(p.wins)||0)+' V / '+(Number(p.losses)||0)+' D</option>').join('');if(selectedPlayerId&&options.some(p=>p.id===selectedPlayerId))playerSelect.value=selectedPlayerId;}
$('#playerNames').innerHTML=state.players.map(p=>`<option value="${esc(p.pseudo)}"></option>`).join('');
const pointsForm=$('#pointsForm');
if(pointsForm){const type=pointsForm.elements.targetType.value;const choices=type==='team'?state.teams:state.players.filter(isAcceptedPlayer);pointsForm.elements.targetId.innerHTML='<option value="">Choisir</option>'+choices.map(x=>`<option value="${esc(x.id)}">${esc(type==='team'?x.name:x.pseudo)} · ${Number(x.points)||0} pts</option>`).join('');}
const correctionForm=$('#correctionPointsForm');
if(correctionForm){const type=correctionForm.elements.targetType.value;const choices=type==='team'?state.teams:state.players.filter(isAcceptedPlayer);correctionForm.elements.targetId.innerHTML='<option value="">Choisir</option>'+choices.map(x=>`<option value="${esc(x.id)}">${esc(type==='team'?x.name:x.pseudo)} · actuel : ${Number(x.points)||0} pts</option>`).join('');}
$('#adminMatches').innerHTML=state.matches.map(m=>`<div class="item"><div><b>${esc(m.a)} ${Number(m.sa)||0} — ${Number(m.sb)||0} ${esc(m.b)}</b><small>${esc(m.date||'')}</small></div><div class="item-actions"><button class="secondary" data-edit-match="${esc(m.id)}">Modifier</button><button class="danger" data-delete-match="${esc(m.id)}">Supprimer</button></div></div>`).join('')||'<p class="muted">Aucun match enregistré.</p>';
$('#adminPlayers').querySelectorAll('[data-save-player]').forEach(b=>b.onclick=async()=>{const id=b.dataset.savePlayer;try{b.disabled=true;const status=$(`[data-status="${CSS.escape(id)}"]`).value;const file=$(`[data-photo="${CSS.escape(id)}"]`).files[0];let photo;if(file)photo=await uploadPhoto(file);await api('/.netlify/functions/admin-data',{method:'POST',body:JSON.stringify({action:'updatePlayer',id,status,...(photo?{photo}:{})})});await loadAll()}catch(e){alert(e.message)}finally{b.disabled=false}});
$('#adminPlayers').querySelectorAll('[data-delete-player]').forEach(b=>b.onclick=async()=>{if(!confirm('Supprimer définitivement ce joueur ?'))return;try{await api('/.netlify/functions/admin-data',{method:'POST',body:JSON.stringify({action:'deletePlayer',id:b.dataset.deletePlayer})});await loadAll()}catch(e){alert(e.message)}});
$('#adminMatches').querySelectorAll('[data-edit-match]').forEach(b=>b.onclick=()=>{const m=state.matches.find(x=>x.id===b.dataset.editMatch);if(!m)return;const f=$('#matchForm');f.recordId.value=m.id;f.a.value=m.a;f.b.value=m.b;f.sa.value=m.sa;f.sb.value=m.sb;f.mode.value=m.mode||'1 VS 1';f.date.value=m.dateInput||'';tab('admin');f.scrollIntoView({behavior:'smooth',block:'center'})});
$('#adminMatches').querySelectorAll('[data-delete-match]').forEach(b=>b.onclick=async()=>{if(!confirm('Supprimer ce résultat ?'))return;try{await api('/.netlify/functions/admin-data',{method:'POST',body:JSON.stringify({action:'deleteMatch',id:b.dataset.deleteMatch})});await loadAll()}catch(e){alert(e.message)}})}
const playerStatsForm=$('#playerStatsForm');
if(playerStatsForm){
 const updateLossPreview=()=>{const played=Number(playerStatsForm.elements.played.value)||0;const wins=Number(playerStatsForm.elements.wins.value)||0;$('#playerStatsLosses').textContent='Défaites : '+Math.max(0,played-wins);};
 playerStatsForm.addEventListener('change',e=>{if(e.target.name==='playerId'){const p=state.players.find(x=>x.id===e.target.value);if(p){playerStatsForm.elements.played.value=(Number(p.wins)||0)+(Number(p.losses)||0);playerStatsForm.elements.wins.value=Number(p.wins)||0;updateLossPreview();}}else if(['played','wins'].includes(e.target.name))updateLossPreview();});
 playerStatsForm.addEventListener('input',e=>{if(['played','wins'].includes(e.target.name))updateLossPreview();});
 playerStatsForm.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(playerStatsForm),msg=$('#playerStatsMsg');const played=Number(f.get('played')),wins=Number(f.get('wins'));if(!Number.isSafeInteger(played)||!Number.isSafeInteger(wins)||played<0||wins<0||wins>played){msg.textContent='Vérifie les valeurs : les victoires ne peuvent pas dépasser les matchs joués.';return;}msg.textContent='Enregistrement…';try{const playerId=String(f.get('playerId')||'');if(!playerId)throw new Error('Choisis un joueur avant l’enregistrement.');const saved=await api('/.netlify/functions/admin-data',{method:'POST',body:JSON.stringify({action:'setPlayerStats',id:playerId,played,wins})});if(!saved.success)throw new Error(saved.error||'Enregistrement non confirmé.');msg.textContent='Statistiques enregistrées et vérifiées dans Airtable.';await loadAll();const p=state.players.find(x=>x.id===String(f.get('playerId')));if(p){playerStatsForm.elements.playerId.value=p.id;playerStatsForm.elements.played.value=(Number(p.wins)||0)+(Number(p.losses)||0);playerStatsForm.elements.wins.value=Number(p.wins)||0;updateLossPreview();}}catch(err){msg.textContent='Erreur : '+err.message;}});
}
$('#pointsForm').addEventListener('change',e=>{if(e.target.name==='targetType'){const type=e.target.value;const choices=type==='team'?state.teams:state.players.filter(isAcceptedPlayer);e.target.form.elements.targetId.innerHTML='<option value="">Choisir</option>'+choices.map(x=>`<option value="${esc(x.id)}">${esc(type==='team'?x.name:x.pseudo)} · ${Number(x.points)||0} pts</option>`).join('');}});
$('#pointsForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),msg=$('#pointsMsg');msg.textContent='Ajout des points…';try{await api('/.netlify/functions/admin-data',{method:'POST',body:JSON.stringify({action:'addPoints',targetType:String(f.get('targetType')),id:String(f.get('targetId')),points:Number(f.get('points'))})});msg.textContent='Points ajoutés avec succès !';e.target.elements.points.value='';await loadAll()}catch(x){msg.textContent='Erreur : '+x.message}});
$('#correctionPointsForm').addEventListener('change',e=>{if(e.target.name==='targetType'){const type=e.target.value;const choices=type==='team'?state.teams:state.players.filter(isAcceptedPlayer);e.target.form.elements.targetId.innerHTML='<option value="">Choisir</option>'+choices.map(x=>`<option value="${esc(x.id)}">${esc(type==='team'?x.name:x.pseudo)} · actuel : ${Number(x.points)||0} pts</option>`).join('');}});
$('#correctionPointsForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),msg=$('#correctionPointsMsg');const points=Number(f.get('points'));if(!Number.isSafeInteger(points)||points<0){msg.textContent='Indique un total entier supérieur ou égal à 0.';return;}if(!confirm('Remplacer le total actuel par '+points+' points ?'))return;msg.textContent='Correction en cours…';try{await api('/.netlify/functions/admin-data',{method:'POST',body:JSON.stringify({action:'setPoints',targetType:String(f.get('targetType')),id:String(f.get('targetId')),points})});msg.textContent='Total de points corrigé avec succès.';await loadAll();const type=correctionForm.elements.targetType.value;const choices=type==='team'?state.teams:state.players.filter(isAcceptedPlayer);correctionForm.elements.targetId.innerHTML='<option value="">Choisir</option>'+choices.map(x=>`<option value="${esc(x.id)}">${esc(type==='team'?x.name:x.pseudo)} · actuel : ${Number(x.points)||0} pts</option>`).join('');}catch(x){msg.textContent='Erreur : '+x.message}});
$('#matchForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),msg=$('#matchMsg');msg.textContent='Enregistrement…';try{await api('/.netlify/functions/admin-data',{method:'POST',body:JSON.stringify({action:'saveMatch',id:f.get('recordId')||'',a:String(f.get('a')).trim(),b:String(f.get('b')).trim(),sa:Number(f.get('sa')),sb:Number(f.get('sb')),mode:String(f.get('mode')),date:String(f.get('date')||'')})});msg.textContent='Résultat enregistré et partagé.';e.target.reset();await loadAll()}catch(x){msg.textContent=x.message}});
$('#resetMatch').onclick=()=>$('#matchForm').reset();
hydrateCache();
if(state.token){state.admin=true;$('#adminForm').hidden=true;$('#adminContent').hidden=false;loadAll();}
else{loadAll();}
let publicRefreshBusy=false;
let manualRefreshBusy=false;
window.addEventListener('mou:refresh-request',async event=>{if(manualRefreshBusy){event.detail?.done?.();return;}manualRefreshBusy=true;try{await loadAll();window.dispatchEvent(new Event('mou:refresh-tournaments'));}finally{manualRefreshBusy=false;event.detail?.done?.();}});
async function refreshPublicData(){
 if(publicRefreshBusy||document.hidden)return;
 const active=document.activeElement;
 if(active&&active.matches('input,textarea,select,[contenteditable="true"]'))return;
 publicRefreshBusy=true;
 try{await loadAll();window.dispatchEvent(new Event('mou:refresh-tournaments'))}finally{publicRefreshBusy=false}
}
window.addEventListener('focus',refreshPublicData);
window.addEventListener('pageshow',refreshPublicData);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPublicData()});
setInterval(refreshPublicData,120000);
let freeFireProfileRefreshBusy=false;
async function refreshConnectedFreeFireProfile(){
 if(freeFireProfileRefreshBusy||document.hidden||!state.playerToken||!state.player||$('#playerProfile').hidden)return;
 freeFireProfileRefreshBusy=true;
 try{await loadPlayerProfile({silent:true});}finally{freeFireProfileRefreshBusy=false;}
}
setInterval(refreshConnectedFreeFireProfile,300000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshConnectedFreeFireProfile()});

// Restauration rapide : l'interface s'ouvre immédiatement, le profil se synchronise en arrière-plan.
(function restorePlayerSession(){
 const destination=getSavedPage();
 try{
  if(!state.playerToken){
   document.body.classList.add('access-locked');
   $('#accessGate').hidden=false;
  }else{
   document.body.classList.remove('access-locked');
   $('#accessGate').hidden=true;
   $('#playerLoginForm').hidden=true;
   // Évite une page profil vide pendant la récupération des données.
   if(destination==='profile')tab('home',false);
   loadPlayerProfile().then(()=>{
    if(state.player&&destination==='profile')tab('profile',false);
   }).catch(error=>console.warn('Synchronisation du profil en arrière-plan :',error.message));
  }
 }catch(error){console.error('Préparation de la session MALAWY :',error);}
 finally{
  document.documentElement.classList.remove('mou-session-checking');
  window.dispatchEvent(new Event('mou:app-ready'));
 }
})();

// Robustesse des images (photos de profil, publications, stories) : si une image ne se charge
// pas, on tente d'abord de passer en https:// (les URLs http:// sont bloquées), et si ça échoue
// encore on masque proprement l'image cassée (plus d'icône « image brisée »).
document.addEventListener('error',function(e){
 const img=e.target;
 if(!img||img.tagName!=='IMG'||img.dataset.mouImgFix)return;
 const src=img.getAttribute('src')||'';
 if(/^http:\/\//i.test(src)){img.dataset.mouImgFix='1';img.src=src.replace(/^http:\/\//i,'https://');return;}
 img.dataset.mouImgFix='1';img.style.display='none';
},true);
