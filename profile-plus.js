(function(){
'use strict';
if(window.__MOU_PROFILE_PLUS__)return;window.__MOU_PROFILE_PLUS__=true;
const API=location.origin+'/.netlify/functions/';
const token=()=>localStorage.getItem('mou_player_token')||'';
function mouEscB(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
async function openBlockedPanel(){const bd=document.createElement('div');bd.className='mou-post-menu-bd';bd.innerHTML='<div class="mou-post-menu" role="dialog" aria-modal="true" style="max-height:80vh;overflow:auto"><div class="mou-pm-title">COMPTES BLOQUÉS</div><div data-blk-list style="font-size:13px;color:#cfc7b6">Chargement…</div><button type="button" data-blk-close style="margin-top:12px;width:100%;padding:12px;border-radius:13px;border:1px solid rgba(216,193,138,.22);background:transparent;color:#aaa295;font-weight:800;cursor:pointer">Fermer</button></div>';document.body.appendChild(bd);const listEl=bd.querySelector('[data-blk-list]');bd.addEventListener('click',async e=>{if(e.target===bd||e.target.closest('[data-blk-close]')){bd.remove();return;}const u=e.target.closest('[data-unblk]');if(u){u.disabled=true;u.textContent='…';try{await fetch(API+'friends',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token()},body:JSON.stringify({action:'unblock',targetId:u.dataset.unblk,notify:!!(u.closest('[data-blk-row]')&&u.closest('[data-blk-row]').querySelector('[data-blk-notify]:checked'))})});const row=u.closest('[data-blk-row]');if(row)row.remove();if(!listEl.querySelector('[data-blk-row]'))listEl.innerHTML='<div style="color:#8a8478;padding:10px 0">Aucun compte bloqué.</div>';if(typeof showToast==='function')showToast('Compte débloqué');}catch(err){u.disabled=false;u.textContent='Débloquer';}}});try{const r=await fetch(API+'friends',{headers:{Authorization:'Bearer '+token()}});const d=await r.json();const blocked=(d.relations||[]).filter(x=>x.status==='Bloquée');listEl.innerHTML=blocked.length?blocked.map(x=>'<div data-blk-row style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 0;border-bottom:1px solid rgba(216,193,138,.12)"><span style="display:flex;align-items:center;gap:10px;min-width:0"><span style="width:36px;height:36px;border-radius:50%;overflow:hidden;background:#17140d;display:grid;place-items:center;color:#d8c18a;font-weight:800;flex:none">'+(x.photo?'<img src="'+mouEscB(x.photo)+'" alt="" style="width:100%;height:100%;object-fit:cover">':mouEscB(String(x.pseudo||'?').slice(0,1).toUpperCase()))+'</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+mouEscB(x.pseudo||'Joueur')+'</span></span><label style="display:flex;align-items:center;gap:4px;color:#8a8478;font-size:11px;margin-right:6px;flex:none"><input type="checkbox" data-blk-notify> Prévenir</label><button type="button" data-unblk="'+mouEscB(x.otherId)+'" style="padding:8px 14px;border-radius:11px;border:1px solid rgba(216,193,138,.35);background:rgba(216,193,138,.08);color:#e3c87d;font-weight:800;cursor:pointer">Débloquer</button></div>').join(''):'<div style="color:#8a8478;padding:10px 0">Aucun compte bloqué.</div>';}catch(e){listEl.textContent='Impossible de charger la liste.';}}
document.addEventListener('click',e=>{if(e.target.closest('#mouBlockedBtn')){e.preventDefault();openBlockedPanel();}});
const self=()=>(window.MOU_SELF&&window.MOU_SELF())||null;
const grad=c=>'linear-gradient(135deg,'+c+',color-mix(in srgb,'+c+' 55%,#000))';
const SW=[['Or','#d8c18a'],['Rose','#f3a9c8'],['Bleu','#5ba5eb'],['Violet','#ae7ce1'],['Vert','#7de0c3'],['Rouge','#e8766b']];

const style=document.createElement('style');style.textContent=`
.mpl-eye{position:fixed;top:calc(64px + env(safe-area-inset-top));right:14px;z-index:11000;display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;border:1px solid rgba(216,193,138,.3);background:rgba(20,18,15,.7);backdrop-filter:blur(10px);color:#d8c18a;font:800 13px Inter,Arial,sans-serif;cursor:pointer}
.mpl-eye svg{width:16px;height:16px;stroke:#d8c18a;fill:none;stroke-width:1.8}.mpl-eye span{color:#aaa295;font-weight:600;font-size:11px}
.mpl-fab{position:fixed;right:18px;bottom:calc(92px + env(safe-area-inset-bottom));z-index:11000;width:56px;height:56px;border-radius:50%;border:none;cursor:pointer;color:#17120b;font-size:30px;line-height:1;display:grid;place-items:center;background:linear-gradient(135deg,#fbeec4,#d8c18a 55%,#b2975c);box-shadow:0 12px 30px rgba(216,193,138,.4)}
.mpl-bd{position:fixed;inset:0;z-index:11800;background:rgba(3,3,4,.6);backdrop-filter:blur(7px);opacity:0;pointer-events:none;transition:.3s}
.mpl-bd.show{opacity:1;pointer-events:auto}
.mpl-sheet{position:fixed;left:0;right:0;bottom:0;z-index:11801;max-width:560px;margin:0 auto;color:#f3eee5;font-family:Inter,Arial,sans-serif;background:linear-gradient(180deg,#1b1812,#0a090c);border:1px solid rgba(216,193,138,.22);border-bottom:none;border-radius:26px 26px 0 0;box-shadow:0 -24px 70px rgba(0,0,0,.7);transform:translateY(110%);transition:transform .4s cubic-bezier(.2,.9,.2,1);padding:10px 18px calc(24px + env(safe-area-inset-bottom))}
.mpl-sheet[hidden]{display:none!important}.mpl-sheet.show{transform:translateY(0)}
.mpl-sheet .handle{width:44px;height:5px;border-radius:999px;background:rgba(216,193,138,.4);margin:4px auto 14px}
.mpl-sheet h3{font-size:15px;font-weight:800;margin-bottom:14px}
.mpl-item{display:flex;align-items:center;gap:13px;width:100%;padding:14px;border-radius:15px;border:1px solid rgba(216,193,138,.18);background:rgba(255,255,255,.03);color:#f3eee5;font-size:14px;font-weight:700;cursor:pointer;margin-bottom:10px}
.mpl-item .ic{width:40px;height:40px;flex:none;border-radius:12px;display:grid;place-items:center;background:rgba(216,193,138,.14)}
.mpl-item .ic svg{width:20px;height:20px;stroke:#d8c18a;fill:none;stroke-width:1.7}
.mpl-item small{display:block;color:#aaa295;font-size:11px;font-weight:500;margin-top:2px}
.mpl-colors{display:flex;gap:14px;flex-wrap:wrap;margin-bottom:6px}
.mpl-sw{width:44px;height:44px;border-radius:50%;cursor:pointer;border:2px solid transparent;position:relative}
.mpl-sw[aria-pressed=true]{border-color:#fff;box-shadow:0 0 0 3px rgba(255,255,255,.15)}
.mpl-sw[aria-pressed=true]::after{content:"✓";position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-weight:900;text-shadow:0 1px 3px #000}
.mpl-toast{position:fixed;left:50%;bottom:30px;transform:translateX(-50%) translateY(20px);opacity:0;z-index:12000;background:rgba(22,20,17,.92);border:1px solid rgba(216,193,138,.3);color:#f3eee5;padding:12px 18px;border-radius:13px;font:600 13px Inter,Arial,sans-serif;transition:.3s;pointer-events:none}
.mpl-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
.mpl-myposts{margin:18px 0 0}
.mpl-mp-title{font-size:12px;letter-spacing:.14em;color:#d8c18a;font-weight:800;margin:0 0 12px}
.mpl-post{padding:14px;border-radius:16px;border:1px solid rgba(216,193,138,.16);background:rgba(20,18,15,.42);margin-bottom:11px;color:#f3eee5}
.mpl-post-txt{font-size:14px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
.mpl-post img{width:100%;border-radius:12px;margin-top:10px}
.mpl-post-foot{margin-top:10px;color:#aaa295;font-size:12px}
.mpl-mp-empty{color:#aaa295;font-size:13px;text-align:center;padding:16px;border:1px dashed rgba(216,193,138,.2);border-radius:14px}
#profile #mouProfileHub{display:block!important}
#profile #mouProfileHub>*+*{margin-top:15px}
#profile #playerProfile{overflow:visible!important}
#profile #mouProfileHub .mou-profile-identity{position:-webkit-sticky;position:sticky;top:calc(var(--header) + 8px + env(safe-area-inset-top));z-index:29}
`;document.head.appendChild(style);

const eye=document.createElement('button');eye.className='mpl-eye';eye.id='mplEye';eye.type='button';eye.innerHTML='<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg><b data-c>—</b><span>vues</span>';
const fab=document.createElement('button');fab.className='mpl-fab';fab.id='mplFab';fab.type='button';fab.setAttribute('aria-label','Publier / personnaliser');fab.textContent='+';
const bd=document.createElement('div');bd.className='mpl-bd';document.body.appendChild(bd);
const menu=document.createElement('div');menu.className='mpl-sheet';menu.hidden=true;menu.setAttribute('role','dialog');menu.setAttribute('aria-modal','true');
menu.innerHTML='<div class="handle"></div><h3>Créer / personnaliser</h3>'
 +'<button class="mpl-item" data-mpl-pub><span class="ic"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/></svg></span><div>Publier une publication<small>Partage avec la communauté / tes amis</small></div></button>'
 +'<button class="mpl-item" data-mpl-story><span class="ic"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><div>Publier une story<small>Visible 24 h</small></div></button>'
 +'<button class="mpl-item" data-mpl-color><span class="ic"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg></span><div>Changer ma couleur<small>Les autres la verront sur ton profil</small></div></button>';
document.body.appendChild(menu);
const colorSheet=document.createElement('div');colorSheet.className='mpl-sheet';colorSheet.hidden=true;colorSheet.setAttribute('role','dialog');colorSheet.setAttribute('aria-modal','true');
colorSheet.innerHTML='<div class="handle"></div><h3>Ma couleur de profil</h3><div class="mpl-colors" data-mpl-swatches></div>';
document.body.appendChild(colorSheet);
const toast=document.createElement('div');toast.className='mpl-toast';document.body.appendChild(toast);
function showToast(m){toast.textContent=m;toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),2000);}
function applyOwnColor(c){if(!c)return;try{document.documentElement.style.setProperty('--mpl-accent',c);eye.style.color=c;const sv=eye.querySelector('svg');if(sv)sv.style.stroke=c;fab.style.background='linear-gradient(135deg,color-mix(in srgb,'+c+' 35%,#fff),'+c+' 55%,color-mix(in srgb,'+c+' 70%,#000))';document.body.style.setProperty('--accent',c);}catch(e){}}
function openSheet(s){bd.classList.add('show');s.hidden=false;requestAnimationFrame(()=>s.classList.add('show'));}
function closeSheets(){[menu,colorSheet].forEach(s=>s.classList.remove('show'));bd.classList.remove('show');setTimeout(()=>{menu.hidden=true;colorSheet.hidden=true;},400);}
bd.onclick=closeSheets;

fab.onclick=()=>openSheet(menu);
menu.querySelector('[data-mpl-pub]').onclick=()=>{closeSheets();const t=document.querySelector('[data-tab="community"]');if(t)t.click();setTimeout(()=>{(document.getElementById('feedFloatingButton')||document.getElementById('feedOpenComposer'))?.click();},450);};
menu.querySelector('[data-mpl-story]').onclick=()=>{closeSheets();const t=document.querySelector('[data-tab="community"]');if(t)t.click();setTimeout(()=>{document.getElementById('mouAddStory')?.click();},450);};
menu.querySelector('[data-mpl-color]').onclick=()=>{menu.classList.remove('show');setTimeout(()=>{menu.hidden=true;},300);buildSwatches();openSheet(colorSheet);};

function buildSwatches(){const host=colorSheet.querySelector('[data-mpl-swatches]'),cur=(self()||{}).couleur||'#d8c18a';
 host.innerHTML=SW.map(([n,c])=>'<button class="mpl-sw" title="'+n+'" style="background:'+grad(c)+'" aria-pressed="'+(cur.toLowerCase()===c.toLowerCase())+'" data-c="'+c+'"></button>').join('');
 host.querySelectorAll('.mpl-sw').forEach(b=>b.onclick=()=>saveColor(b.dataset.c));
}
async function saveColor(c){
 try{const r=await fetch(API+'player-account',{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token()},body:JSON.stringify({couleur:c})});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Erreur');const s=self();if(s)s.couleur=c;applyOwnColor(c);buildSwatches();showToast('Couleur enregistrée ✓ — appliquée à ton profil');}catch(e){showToast(e.message||'Échec');}
}

const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function photoList(v){if(!v)return[];try{const a=JSON.parse(v);if(Array.isArray(a))return a.filter(x=>typeof x==='string'&&x.startsWith('https://'));}catch(e){}return typeof v==='string'&&v.startsWith('https://')?[v]:[];}
const myPosts=document.createElement('section');myPosts.id='mplMyPosts';myPosts.className='mpl-myposts';myPosts.hidden=true;myPosts.innerHTML='<h3 class="mpl-mp-title">MES PUBLICATIONS</h3><div class="community-feed"><div id="mplMyPostsList" class="mpl-mp-list"></div></div>';
function postCard(p){return '<div class="mpl-post"><div class="mpl-post-txt">'+esc(p.content||'').replace(/\n/g,'<br>')+'</div>'+photoList(p.image).map(u=>'<img src="'+esc(u)+'" alt="" loading="lazy">').join('')+'<div class="mpl-post-foot"><svg viewBox="0 0 24 24" style="width:13px;height:13px;vertical-align:-2px;margin-right:4px;fill:none;stroke:currentColor;stroke-width:1.8"><path d="M20.8 8.7c0 5.1-8.8 10.2-8.8 10.2S3.2 13.8 3.2 8.7a4.5 4.5 0 0 1 8.8-1.2 4.5 4.5 0 0 1 8.8 1.2z"/></svg>'+((p.reactions||[]).length)+' · <svg viewBox="0 0 24 24" style="width:13px;height:13px;vertical-align:-2px;margin-right:4px;fill:none;stroke:currentColor;stroke-width:1.8"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'+((p.comments||[]).length)+'</div></div>';}
async function loadMyPosts(){const s=self();if(!s||!s.id){myPosts.hidden=true;return;}myPosts.hidden=false;const list=document.getElementById('mplMyPostsList');if(list&&!list.children.length&&!list.dataset.init){list.dataset.init='1';list.innerHTML='<div class="mpl-mp-empty">Chargement…</div>';}if(window.MOU_RENDER_MY_POSTS)window.MOU_RENDER_MY_POSTS();}
async function refreshEye(){applyOwnColor((self()||{}).couleur);loadMyPosts();const s=self();const c=eye.querySelector('[data-c]');if(!s||!s.id||!window.MOU_VISITS_COUNT){if(c)c.textContent='0';return;}try{const n=await window.MOU_VISITS_COUNT(s.id);if(c)c.textContent=n;}catch(e){}}
eye.onclick=()=>{const s=self();if(s&&s.id&&window.MOU_OPEN_VISITS)window.MOU_OPEN_VISITS(s.id);};

function inject(){const prof=document.getElementById('profile');if(!prof)return false;if(!document.getElementById('mplFab')){prof.appendChild(eye);prof.appendChild(fab);prof.appendChild(myPosts);}refreshEye();return true;}
if(!inject()){const obs=new MutationObserver(()=>{if(inject())obs.disconnect();});obs.observe(document.body,{childList:true,subtree:true});}
window.addEventListener('mou:page-change',e=>{if(e.detail&&e.detail.page==='profile')refreshEye();});
window.addEventListener('mou:player-auth',()=>setTimeout(refreshEye,1500));
document.addEventListener('click',e=>{if(e.target.closest('[data-tab="profile"]'))setTimeout(refreshEye,300);});
})();
