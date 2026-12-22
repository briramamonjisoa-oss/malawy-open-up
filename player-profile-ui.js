(function(){
'use strict';
if(window.__MOU_PLAYER_PROFILE__)return;window.__MOU_PLAYER_PROFILE__=true;

const API=location.origin+'/.netlify/functions/';
const token=()=>localStorage.getItem('mou_player_token')||'';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(path,options){const r=await fetch(API+path,{...(options||{}),headers:{Authorization:'Bearer '+token(),...((options&&options.body)?{'Content-Type':'application/json'}:{}),...((options&&options.headers)||{})},cache:'no-store'});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Erreur ('+r.status+')');return d;}
const letter=n=>esc(String(n||'?').slice(0,1).toUpperCase());
const grad=c=>'linear-gradient(135deg,'+c+',color-mix(in srgb,'+c+' 55%,#000))';
function photoList(v){if(!v)return[];try{const a=JSON.parse(v);if(Array.isArray(a))return a.filter(x=>typeof x==='string'&&x.startsWith('https://'));}catch(e){}return typeof v==='string'&&v.startsWith('https://')?[v]:[];}
const ACCENT='#d8c18a';
let activeAccent=ACCENT;
function ffData(p){const ff=p.freeFireProfile||{},b=ff.basicInfo||{},cr=ff.clanBasicInfo,clan=Array.isArray(cr)?(cr[0]||{}):(cr||{}),cap=ff.captainBasicInfo||{};return{brRank:b.rank||'—',brPts:Number(b.rankingPoints)||0,csRank:b.csRank||'—',csPts:Number(b.csRankingPoints)||0,level:Number(b.level)||0,likes:Number(b.liked)||0,guild:clan.clanName||'Aucune guilde',guildLvl:Number(clan.clanLevel)||'—',members:Number(clan.memberNum)||0,captain:cap.nickname||'—',hasFF:Boolean(p.freeFireProfile)};}

/* ---------- styles ---------- */
const style=document.createElement('style');style.id='mouPlayerProfileStyle';style.textContent=`
.mpp-pv-backdrop{position:fixed;inset:0;z-index:120330;background:rgba(3,3,4,.6);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;pointer-events:none;transition:.3s}
.mpp-pv-backdrop.show{opacity:1;pointer-events:auto}
.mpp-pv{position:fixed;z-index:120331;left:50%;top:50%;transform:translate(-50%,-46%) scale(.94);opacity:0;pointer-events:none;width:min(90%,330px);padding:22px;border-radius:24px;text-align:center;transition:.32s cubic-bezier(.2,.9,.2,1);color:#f3eee5;font-family:Inter,Arial,sans-serif;background:radial-gradient(ellipse at 100% 0,color-mix(in srgb,var(--mpp-accent,#d8c18a) 16%,transparent),transparent 52%),linear-gradient(145deg,#211f19,#0a090c);border:1px solid rgba(216,193,138,.3);box-shadow:0 30px 80px rgba(0,0,0,.7)}
.mpp-pv.show{opacity:1;pointer-events:auto;transform:translate(-50%,-50%) scale(1)}
.mpp-pv .av{width:92px;height:92px;margin:0 auto;border-radius:24px;display:grid;place-items:center;font-size:36px;font-weight:900;color:#17120b;overflow:hidden;box-shadow:0 0 0 3px color-mix(in srgb,var(--mpp-accent,#d8c18a) 50%,transparent),0 14px 30px rgba(0,0,0,.5)}
.mpp-pv .av img{width:100%;height:100%;object-fit:cover}
.mpp-pv h3{margin-top:14px;font-size:21px;font-weight:900}
.mpp-pv .uid{color:#aaa295;font-size:11px;margin-top:3px}
.mpp-pv .badge{display:inline-flex;align-items:center;gap:6px;margin-top:11px;font-size:11px;font-weight:700;padding:5px 12px;border-radius:999px;border:1px solid rgba(216,193,138,.3)}
.mpp-pv .quick{display:flex;justify-content:center;gap:18px;margin-top:16px}
.mpp-pv .quick b{display:block;font-size:19px;font-weight:900;color:var(--mpp-accent,#d8c18a)}
.mpp-pv .quick span{font-size:10px;color:#aaa295;letter-spacing:.1em}
.mpp-pv .acts{display:flex;flex-direction:column;gap:9px;margin-top:18px}
.mpp-pv .x{position:absolute;top:12px;right:14px;width:30px;height:30px;border-radius:50%;background:rgba(0,0,0,.3);border:1px solid rgba(216,193,138,.3);color:#f3eee5;font-size:18px;cursor:pointer}
.mpp-btn{height:46px;border:none;border-radius:13px;cursor:pointer;font-size:14px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:8px}
.mpp-btn svg{width:17px;height:17px;stroke-width:2;fill:none}
.mpp-btn.primary{color:#17120b;background:linear-gradient(120deg,#fbeec4,var(--mpp-accent,#d8c18a) 55%,#b2975c)}.mpp-btn.primary svg{stroke:#17120b}
.mpp-btn.ghost{background:color-mix(in srgb,var(--mpp-accent,#d8c18a) 14%,transparent);color:var(--mpp-accent,#d8c18a);border:1px solid rgba(216,193,138,.3)}.mpp-btn.ghost svg{stroke:var(--mpp-accent,#d8c18a)}
.mpp-btn:disabled{opacity:.6}

.mpp-full{position:fixed;inset:0;z-index:120320;overflow-y:auto;opacity:0;pointer-events:none;transition:opacity .35s;color:#f3eee5;font-family:Inter,Arial,sans-serif;background:linear-gradient(180deg,#0a0810,#030304 42%)}
.mpp-full[hidden]{display:none!important}
.mpp-full.show{opacity:1;pointer-events:auto}
.mpp-full .stars{position:fixed;inset:-50%;z-index:0;background-image:radial-gradient(1.4px 1.4px at 20% 30%,rgba(255,255,255,.85),transparent),radial-gradient(1.5px 1.5px at 80% 60%,color-mix(in srgb,var(--mpp-accent,#d8c18a) 90%,#fff),transparent),radial-gradient(1px 1px at 45% 80%,rgba(255,255,255,.5),transparent);background-size:400px 400px;animation:mppDrift 160s linear infinite;opacity:.6;pointer-events:none}
@keyframes mppDrift{to{transform:translate(-400px,-400px)}}
.mpp-wrap{position:relative;z-index:1;max-width:560px;margin:0 auto;padding:calc(14px + env(safe-area-inset-top)) 16px 80px}
.mpp-top{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.mpp-top .back{width:38px;height:38px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(216,193,138,.22);color:#f3eee5;font-size:22px;cursor:pointer}
.mpp-top .tt{font-size:11px;letter-spacing:.2em;color:#aaa295;font-weight:800}
.mpp-views{margin-left:auto;display:inline-flex;align-items:center;gap:7px;padding:8px 13px;border-radius:999px;border:1px solid rgba(216,193,138,.22);background:color-mix(in srgb,var(--mpp-accent,#d8c18a) 14%,transparent);color:var(--mpp-accent,#d8c18a);font-size:13px;font-weight:800;cursor:pointer}
.mpp-views svg{width:17px;height:17px;stroke:var(--mpp-accent,#d8c18a);fill:none;stroke-width:1.8}
.mpp-views span{font-size:11px;color:#aaa295;font-weight:600}
.mpp-pmenu{width:38px;height:38px;flex:none;border-radius:50%;background:rgba(255,255,255,.05);border:1px solid rgba(216,193,138,.22);color:#f3eee5;font-size:20px;line-height:1;cursor:pointer;margin-left:8px}
.mpp-identity{display:flex;align-items:center;gap:15px;min-height:132px;padding:20px 18px;border-radius:24px;border:1px solid color-mix(in srgb,var(--mpp-accent,#d8c18a) 30%,transparent);background:radial-gradient(ellipse at 100% 0,color-mix(in srgb,var(--mpp-accent,#d8c18a) 16%,transparent),transparent 52%),linear-gradient(145deg,#211f19 0%,#101011 68%,#090a0c 100%);position:sticky;top:calc(8px + env(safe-area-inset-top));z-index:4}
.mpp-identity .av{width:82px;height:82px;flex:0 0 82px;border-radius:22px;display:grid;place-items:center;overflow:hidden;font-size:30px;font-weight:900;color:#17120b;border:1px solid color-mix(in srgb,var(--mpp-accent,#d8c18a) 60%,#000)}
.mpp-identity .av img{width:100%;height:100%;object-fit:cover}
.mpp-identity .copy{flex:1;overflow:hidden}
.mpp-identity .kicker{color:var(--mpp-accent,#d8c18a);font-size:9px;letter-spacing:.18em;font-weight:800}
.mpp-identity h2{margin:5px 0 0;font-size:clamp(20px,5vw,25px);font-weight:800;overflow-wrap:anywhere}
.mpp-identity .uid{margin-top:7px;color:#aaa295;font-size:12px}
.mpp-status{display:inline-flex;align-items:center;gap:6px;margin-top:9px;padding:4px 10px;border:1px solid rgba(216,193,138,.22);border-radius:20px;color:var(--mpp-accent,#d8c18a);font-size:9.5px;letter-spacing:.08em;font-weight:700}
.mpp-friend{display:flex;gap:10px;margin-top:13px}.mpp-friend .mpp-btn{flex:1}
.mpp-score{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin-top:15px}
.mpp-score article{min-height:86px;display:grid;align-content:center;gap:4px;padding:12px 6px;text-align:center;border:1px solid rgba(255,255,255,.1);border-radius:17px;background:#09090a}
.mpp-score strong{color:var(--mpp-accent,#d8c18a);font-size:27px}.mpp-score span{color:#aaa295;font-size:12px}
.mpp-acc{margin-top:11px;border:1px solid color-mix(in srgb,var(--mpp-accent,#d8c18a) 20%,transparent);border-radius:19px;overflow:hidden;background:linear-gradient(145deg,rgba(31,29,24,.96),rgba(11,12,14,.99))}
.mpp-acc-h{width:100%;display:flex;align-items:center;gap:12px;padding:16px 15px;background:transparent;border:none;color:#f3eee5;cursor:pointer;text-align:left}
.mpp-acc-h .ic{width:40px;height:40px;flex:none;display:grid;place-items:center;border:1px solid rgba(216,193,138,.22);border-radius:13px}
.mpp-acc-h .ic svg{width:20px;height:20px;stroke:var(--mpp-accent,#d8c18a);fill:none;stroke-width:1.7}
.mpp-acc-h .tx{flex:1}.mpp-acc-h .tx b{display:block;font-size:14px;font-weight:800}.mpp-acc-h .tx small{color:#aaa295;font-size:10px}
.mpp-acc-h .chev{width:20px;height:20px;stroke:var(--mpp-accent,#d8c18a);fill:none;stroke-width:2;transition:transform .3s}
.mpp-acc.open .mpp-acc-h .chev{transform:rotate(90deg)}
.mpp-acc-body{max-height:0;overflow:hidden;transition:max-height .35s ease}.mpp-acc.open .mpp-acc-body{max-height:640px}
.mpp-acc-inner{padding:4px 15px 16px}
.mpp-ff{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.mpp-ff .box{padding:13px;border-radius:14px;background:rgba(8,8,10,.55);border:1px solid rgba(216,193,138,.18);text-align:center}
.mpp-ff .box small{font-size:9px;letter-spacing:.14em;color:#aaa295}.mpp-ff .box b{display:block;margin-top:6px;font-size:15px;font-weight:800}.mpp-ff .box .pts{font-size:11px;color:var(--mpp-accent,#d8c18a);margin-top:2px}
.mpp-info{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
.mpp-info article{padding:12px;border-radius:13px;background:rgba(8,8,10,.4);border:1px solid rgba(216,193,138,.18)}
.mpp-info article small{font-size:9px;letter-spacing:.12em;color:#aaa295}.mpp-info article b{display:block;margin-top:4px;font-size:14px;font-weight:800}
.mpp-section{margin-top:22px}
.mpp-section-t{display:flex;align-items:center;gap:8px;font-size:11px;letter-spacing:.18em;color:var(--mpp-accent,#d8c18a);font-weight:800;margin-bottom:12px;text-transform:uppercase}
.mpp-section-t svg{width:15px;height:15px;stroke:var(--mpp-accent,#d8c18a);fill:none;stroke-width:1.7}
.mpp-post{padding:15px;border-radius:16px;background:rgba(20,18,15,.5);border:1px solid rgba(216,193,138,.18);margin-bottom:12px}
.mpp-post .h{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.mpp-post .pa{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;font-weight:900;color:#17120b;font-size:15px;overflow:hidden}
.mpp-post .pa img{width:100%;height:100%;object-fit:cover}
.mpp-post .h b{font-size:13px;font-weight:800}.mpp-post .h small{display:block;color:#aaa295;font-size:10px}
.mpp-post p{font-size:13.5px;line-height:1.55;white-space:pre-wrap}
.mpp-post img.media{width:100%;border-radius:12px;margin-top:10px}
.mpp-post .foot{display:flex;gap:16px;margin-top:11px;color:#aaa295;font-size:12px}
.mpp-post .foot span{display:inline-flex;align-items:center;gap:5px}.mpp-post .foot svg{width:15px;height:15px;stroke:var(--mpp-accent,#d8c18a);fill:none;stroke-width:1.7}
.mpp-locked,.mpp-soon{text-align:center;padding:24px 16px;border:1px dashed rgba(216,193,138,.25);border-radius:16px;color:#aaa295;font-size:13px;line-height:1.6}
.mpp-locked svg,.mpp-soon svg{width:28px;height:28px;stroke:var(--mpp-accent,#d8c18a);fill:none;stroke-width:1.5;margin-bottom:8px}
.mpp-vsheet-bd{position:fixed;inset:0;z-index:120340;background:rgba(3,3,4,.6);backdrop-filter:blur(7px);opacity:0;pointer-events:none;transition:.35s}
.mpp-vsheet-bd.show{opacity:1;pointer-events:auto}
.mpp-vsheet{position:fixed;left:0;right:0;bottom:0;z-index:120341;max-width:560px;margin:0 auto;max-height:80vh;display:flex;flex-direction:column;color:#f3eee5;font-family:Inter,Arial,sans-serif;background:linear-gradient(180deg,#1b1812,#0a090c);border:1px solid rgba(216,193,138,.22);border-bottom:none;border-radius:26px 26px 0 0;box-shadow:0 -24px 70px rgba(0,0,0,.7);transform:translateY(110%);transition:transform .4s cubic-bezier(.2,.9,.2,1);padding:10px 16px calc(20px + env(safe-area-inset-bottom))}
.mpp-vsheet[hidden]{display:none!important}.mpp-vsheet.show{transform:translateY(0)}
.mpp-vsheet .handle{width:44px;height:5px;border-radius:999px;background:rgba(216,193,138,.4);margin:4px auto 12px;flex:none}
.mpp-vsheet h3{font-size:15px;font-weight:800;margin-bottom:12px;display:flex;align-items:center;gap:8px}
.mpp-vsheet h3 svg{width:17px;height:17px;stroke:var(--mpp-accent,#d8c18a);fill:none;stroke-width:1.8}
.mpp-vsub{color:#aaa295;font-size:11px;margin:-6px 0 12px}
.mpp-vsheet-list{overflow-y:auto;display:grid;gap:9px}
.mpp-vrow{display:flex;align-items:center;gap:12px;padding:9px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid rgba(216,193,138,.18)}
.mpp-vrow .va{width:44px;height:44px;flex:none;border-radius:50%;display:grid;place-items:center;font-weight:900;color:#17120b;font-size:17px;overflow:hidden}
.mpp-vrow .va img{width:100%;height:100%;object-fit:cover}
.mpp-vrow .vm{flex:1;min-width:0}.mpp-vrow .vm b{font-size:14px;font-weight:800}.mpp-vrow .vm small{display:block;color:#aaa295;font-size:10px}
.mpp-stories-rail{display:flex;gap:12px;overflow-x:auto;padding-bottom:4px}
.mpp-story{flex:none;background:none;border:none;cursor:pointer;text-align:center;padding:0}
.mpp-story .ring{display:block;width:64px;height:64px;border-radius:50%;padding:3px;background:linear-gradient(135deg,var(--mpp-accent,#d8c18a),#f3a9c8,#7de0c3);overflow:hidden}
.mpp-story .ring img{width:100%;height:100%;object-fit:cover;border-radius:50%}
.mpp-story .lbl{display:block;font-size:10px;color:#aaa295;margin-top:6px;max-width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mpp-storyview{position:fixed;inset:0;z-index:120360;background:rgba(3,3,4,.95);display:none;place-items:center;padding:20px}
.mpp-storyview.show{display:grid}
.mpp-storyview img,.mpp-storyview video{max-width:100%;max-height:80vh;border-radius:16px}
.mpp-sv-media{display:grid;place-items:center;width:100%}
.mpp-storyview .cap{position:absolute;bottom:40px;left:0;right:0;text-align:center;color:#f3eee5;font:600 15px Inter,Arial,sans-serif;padding:0 20px;text-shadow:0 2px 8px #000}
.mpp-storyview .x{position:absolute;top:calc(14px + env(safe-area-inset-top));right:16px;width:40px;height:40px;border-radius:50%;background:rgba(0,0,0,.5);border:1px solid rgba(216,193,138,.3);color:#fff;font-size:24px;cursor:pointer}
`;document.head.appendChild(style);
document.documentElement.style.setProperty('--mpp-accent',ACCENT);

/* ---------- DOM ---------- */
const pvBd=document.createElement('div');pvBd.className='mpp-pv-backdrop';document.body.appendChild(pvBd);
const pv=document.createElement('div');pv.className='mpp-pv';pv.setAttribute('role','dialog');pv.setAttribute('aria-modal','true');document.body.appendChild(pv);
const full=document.createElement('section');full.className='mpp-full';full.id='mouPlayerFull';full.hidden=true;full.setAttribute('role','dialog');full.setAttribute('aria-modal','true');document.body.appendChild(full);
document.head.insertAdjacentHTML('beforeend','<style>.mpp-ptr{position:absolute;top:calc(8px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:6;width:34px;height:34px;border-radius:50%;background:rgba(10,8,12,.92);border:1px solid rgba(216,193,138,.4);display:grid;place-items:center;opacity:0;pointer-events:none;transition:opacity .2s}.mpp-ptr.show{opacity:1}.mpp-ptr>span{width:16px;height:16px;border:2px solid rgba(216,193,138,.3);border-top-color:#e3c87d;border-radius:50%;display:block}.mpp-ptr.ready>span{border-top-color:#fff}.mpp-ptr.load>span{animation:mppspin .7s linear infinite}@keyframes mppspin{to{transform:rotate(360deg)}}</style>');
(function(){let sy=0,dl=0,act=false,ind=null;const mk=()=>{if(ind&&ind.isConnected)return ind;ind=document.createElement('div');ind.className='mpp-ptr';ind.innerHTML='<span></span>';full.appendChild(ind);return ind;};
 full.addEventListener('touchstart',e=>{return;/* pull-to-refresh désactivé */},{passive:true});
 full.addEventListener('touchmove',e=>{if(!act||!e.touches||e.touches.length!==1)return;dl=e.touches[0].clientY-sy;if(dl>0&&full.scrollTop<=2){const i=mk();i.style.transform='translateX(-50%) translateY('+Math.min(66,dl*0.5)+'px)';i.classList.toggle('ready',dl>80);i.classList.add('show');}else if(ind){ind.classList.remove('show');}},{passive:true});
 full.addEventListener('touchend',()=>{if(!act)return;act=false;if(dl>80&&full.scrollTop<=2&&currentPlayer){if(ind)ind.classList.add('load');Promise.resolve(window.MOU_FEED_REFRESH&&window.MOU_FEED_REFRESH()).finally(()=>openFull(currentPlayer));}else if(ind){ind.classList.remove('show');}dl=0;},{passive:true});
 full.addEventListener('touchcancel',()=>{act=false;dl=0;if(ind)ind.classList.remove('show');},{passive:true});})();
const vBd=document.createElement('div');vBd.className='mpp-vsheet-bd';document.body.appendChild(vBd);
const vSheet=document.createElement('div');vSheet.className='mpp-vsheet';vSheet.hidden=true;vSheet.setAttribute('role','dialog');vSheet.setAttribute('aria-modal','true');vSheet.innerHTML='<div class="handle"></div><h3><svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>Vues du profil</h3><div class="mpp-vsub" data-mpp-vsub></div><div class="mpp-vsheet-list" data-mpp-vlist></div>';document.body.appendChild(vSheet);
const storyView=document.createElement('div');storyView.className='mpp-storyview';storyView.innerHTML='<button class="x" data-mpp-storyclose>×</button><div class="mpp-sv-media"></div><div class="cap"></div>';document.body.appendChild(storyView);storyView.addEventListener('click',e=>{if(e.target===storyView||e.target.closest('[data-mpp-storyclose]')){storyView.querySelector('video')?.pause();storyView.classList.remove('show');}});
const ppToast=document.createElement('div');ppToast.style.cssText='position:fixed;left:50%;bottom:30px;transform:translateX(-50%) translateY(20px);opacity:0;z-index:120900;background:rgba(22,20,17,.94);border:1px solid rgba(216,193,138,.3);color:#f3eee5;padding:12px 18px;border-radius:13px;font:600 13px Inter,Arial,sans-serif;transition:.3s;pointer-events:none;max-width:82%;text-align:center';document.body.appendChild(ppToast);
function ppToastMsg(m){ppToast.textContent=m;ppToast.style.opacity='1';ppToast.style.transform='translateX(-50%) translateY(0)';setTimeout(()=>{ppToast.style.opacity='0';ppToast.style.transform='translateX(-50%) translateY(20px)';},2300);}

const friendCache=new Map();
async function friendState(id){
 if(!token())return{status:'guest'};
 if(friendCache.has(id))return friendCache.get(id);
 try{const d=await api('friends?action=list');const rel=(d.relations||[]).find(r=>r.otherId===id);let s={status:'none'};
  if(rel){if(rel.status==='Acceptée')s={status:'friend',relationId:rel.id};else if(rel.status==='En attente')s={status:rel.direction==='received'?'pending-received':'pending-sent',relationId:rel.id};}
  friendCache.set(id,s);return s;}catch(e){return{status:'unknown'};}
}
function statusLabel(s){return{friend:'Ami',"pending-received":'Demande reçue',"pending-sent":'Demande envoyée',none:'Pas encore ami',guest:'Connecte-toi pour ajouter',unknown:''}[s]||'';}

function actionButton(player,fs){
 if(fs.status==='none')return '<button class="mpp-btn primary" data-mpp-add><svg viewBox="0 0 24 24"><path d="M16 11h6M19 8v6M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21c.5-4 3-6 6-6s5.5 2 6 6"/></svg>Ajouter en ami</button>';
 if(fs.status==='pending-received')return '<button class="mpp-btn primary" data-mpp-confirm><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>Confirmer</button>';
 if(fs.status==='pending-sent')return '<button class="mpp-btn ghost" disabled>Demande envoyée</button>';
 if(fs.status==='friend')return '<button class="mpp-btn ghost" disabled><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>Amis</button>';
 return '';
}

function isSelfPlayer(p){const s=window.MOU_SELF&&window.MOU_SELF();return !!(s&&p&&(s.id===p.id||(s.pseudo&&p.pseudo&&String(s.pseudo).toLowerCase()===String(p.pseudo).toLowerCase())));}
function openPreview(player){
 if(isSelfPlayer(player)){closeFull();closePreview();const t=document.querySelector('[data-tab="profile"]');if(t)t.click();return;}
 activeAccent=player.couleur||ACCENT;document.documentElement.style.setProperty('--mpp-accent',activeAccent);
 const fs0=friendCache.get(player.id)||{status:token()?'...':'guest'};
 pv.innerHTML='<button class="x" data-mpp-close>×</button>'
  +'<div class="av" style="background:'+grad(activeAccent)+'">'+(player.photo?'<img src="'+esc(player.photo)+'" alt="">':letter(player.pseudo))+'</div>'
  +'<h3>'+esc(player.pseudo)+'</h3><div class="uid">UID '+esc(player.playerId||'—')+'</div>'
  +'<span class="badge" data-mpp-badge>'+esc(statusLabel(fs0.status)||'…')+'</span>'
  +'<div class="quick"><div><b>'+(player.points||0)+'</b><span>POINTS</span></div><div><b>'+(player.wins||0)+'</b><span>VICTOIRES</span></div><div><b>'+(ffData(player).level||'—')+'</b><span>NIVEAU</span></div></div>'
  +'<div class="acts"><button class="mpp-btn primary" data-mpp-openfull><svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>Voir le profil</button><div data-mpp-pvaction></div></div>';
 pvBd.classList.add('show');pv.classList.add('show');
 friendState(player.id).then(fs=>{const b=pv.querySelector('[data-mpp-badge]');if(b)b.textContent=statusLabel(fs.status);const a=pv.querySelector('[data-mpp-pvaction]');if(a){a.innerHTML=actionButton(player,fs);wireFriendButtons(a,player);}});
 pv.querySelector('[data-mpp-openfull]').onclick=()=>{closePreview();openFull(player);};
 pv.querySelector('[data-mpp-close]').onclick=closePreview;
}
function closePreview(){pvBd.classList.remove('show');pv.classList.remove('show');}
pvBd.onclick=closePreview;

let currentPlayer=null;
async function openFull(player){
 currentPlayer=player;
 try{window.dispatchEvent(new CustomEvent('mou:profile-open',{detail:{player}}));}catch(e){}
 activeAccent=player.couleur||ACCENT;document.documentElement.style.setProperty('--mpp-accent',activeAccent);
 const ff=ffData(player);
 const bi=(player.freeFireProfile||{}).basicInfo||{};const rc=window.MOU_FF_RANK_CARD;
 const brCard=rc?rc(bi.rank,bi.rankingPoints,'br'):('<b>'+esc(ff.brRank)+'</b><div class="pts">'+ff.brPts+' pts</div>');
 const csCard=rc?rc(bi.csRank,bi.csRankingPoints,'cs'):('<b>'+esc(ff.csRank)+'</b><div class="pts">'+ff.csPts+' pts</div>');
 // Profil Membre : identité + « à propos » (bio/ville/intérêts/membre depuis) à la place du rang et de la guilde.
 const isMember=player.accountType==='member';
 const since=player.memberSince?new Date(player.memberSince).toLocaleDateString('fr-FR',{year:'numeric',month:'long'}):'';
 const kicker=isMember?'MEMBRE HASH':'JOUEUR HASH';
 const identitySub=isMember
  ?'<div class="uid">'+(since?'Membre depuis '+esc(since):'Membre HASH')+'</div><span class="mpp-status" data-mpp-fstatus>…</span>'
  :'<div class="uid">UID Free Fire : <span class="selectable">'+esc(player.playerId||'—')+'</span>'+(player.playerId?' <button type="button" class="mou-copy-btn" data-copy="'+esc(player.playerId)+'">Copier</button>':'')+'</div><span class="mpp-status" data-mpp-fstatus>…</span>';
 const ints=player.interests||[];
 const mutualSec='<div class="mpp-section" data-mpp-mutual-sec style="display:none"><div class="mpp-section-t"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="8" r="3"/><path d="M2 20c.5-3.5 3-5 7-5"/><path d="M16 7a3 3 0 0 1 0 6"/></svg>Amis en commun</div><div data-mpp-mutual></div></div>';
 const memberMiddle=mutualSec+'<div class="mpp-section"><div class="mpp-section-t"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/></svg>À propos</div><div class="mpp-info">'+(player.city?'<article><small>VILLE</small><b>'+esc(player.city)+'</b></article>':'')+(since?'<article><small>MEMBRE DEPUIS</small><b>'+esc(since)+'</b></article>':'')+'</div>'+(player.bio?'<p style="margin:12px 2px 0;color:#cfc7b6;font-size:14px;line-height:1.5">'+esc(player.bio)+'</p>':'')+(ints.length?'<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">'+ints.map(t=>'<span style="padding:7px 12px;border-radius:999px;border:1px solid rgba(216,193,138,.3);color:#e4cd94;font-size:12px">'+esc(t)+'</span>').join('')+'</div>':'')+'</div>';
 const playerMiddle='<div class="mpp-score"><article><strong>'+(player.points||0)+'</strong><span>Points</span></article><article><strong>'+(player.wins||0)+'</strong><span>Victoires</span></article><article><strong>'+(player.losses||0)+'</strong><span>Défaites</span></article></div>'+mutualSec
  +(ff.hasFF?('<div class="mpp-acc" data-mpp-acc><button class="mpp-acc-h" data-mpp-acctoggle><span class="ic"><svg viewBox="0 0 24 24"><path d="m12 2 2.4 6.9H21l-5.3 4 2 6.9L12 15.6 6.3 19.8l2-6.9L3 8.9h6.6z"/></svg></span><span class="tx"><b>Rangs Free Fire</b><small>Battle Royale · Clash Squad · niveau</small></span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button><div class="mpp-acc-body"><div class="mpp-acc-inner"><div class="mpp-ff"><div class="box"><small>BATTLE ROYALE</small>'+brCard+'</div><div class="box"><small>CLASH SQUAD</small>'+csCard+'</div></div><div class="mpp-info"><article><small>NIVEAU</small><b><svg viewBox="0 0 24 24" style="width:1em;height:1em;vertical-align:-2px;margin-right:4px;fill:#e6b24e;stroke:none"><path d="M12 2.8 14.7 9l6.5.6-4.9 4.3 1.5 6.3L12 17l-5.8 3.4 1.5-6.3L2.8 9.6 9.3 9Z"/></svg>'+(ff.level||'—')+'</b></article><article><small>LIKES</small><b>'+ff.likes.toLocaleString('fr-FR')+'</b></article></div></div></div></div>'
   +'<div class="mpp-acc" data-mpp-acc><button class="mpp-acc-h" data-mpp-acctoggle><span class="ic"><svg viewBox="0 0 24 24"><path d="M3 21V7l9-4 9 4v14"/><path d="M9 21v-6h6v6"/></svg></span><span class="tx"><b>Guilde</b><small>'+esc(ff.guild)+'</small></span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button><div class="mpp-acc-body"><div class="mpp-acc-inner"><div class="mpp-info"><article><small>GUILDE</small><b>'+esc(ff.guild)+'</b></article><article><small>NIVEAU</small><b>'+ff.guildLvl+'</b></article><article><small>MEMBRES</small><b>'+ff.members+'</b></article><article><small>CHEF</small><b data-mpp-chief="'+esc(ff.captain)+'" style="cursor:pointer;color:var(--mpp-accent,#d8c18a)">'+esc(ff.captain)+' ›</b></article></div></div></div></div>')
   :'<div class="mpp-section"><div class="mpp-soon"><svg viewBox="0 0 24 24"><path d="m12 2 2.4 6.9H21l-5.3 4 2 6.9L12 15.6 6.3 19.8l2-6.9L3 8.9h6.6z"/></svg>Profil Free Fire en attente de synchronisation.</div></div>');
 full.hidden=false;requestAnimationFrame(()=>full.classList.add('show'));full.scrollTop=0;
 const coverHtml=player.coverUrl?'<div class="mpp-cover" style="background-image:url(\''+esc(String(player.coverUrl).replace(/'/g,"%27"))+'\');filter:blur('+(Number(player.coverBlur)||0)+'px) brightness('+(1-(Number(player.coverDim)||0)/100)+')"></div>':'';
 full.classList.toggle('has-cover',!!player.coverUrl);
 full.innerHTML=coverHtml+'<div class="stars"></div><div class="mpp-wrap">'
  +'<div class="mpp-top"><button class="back" data-mpp-close>‹</button><span class="tt">PROFIL JOUEUR</span>'
  +'<button class="mpp-views" data-mpp-views><svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg><b data-mpp-vcount>—</b><span>vues</span></button><button class="mpp-pmenu" data-mpp-pmenu aria-label="Options"><svg viewBox="0 0 24 24" style="width:20px;height:20px;fill:currentColor;vertical-align:-4px"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg></button></div>'
  +'<div class="mpp-identity"><div class="av" style="background:'+grad(activeAccent)+'">'+(player.photo?'<img src="'+esc(player.photo)+'" alt="">':letter(player.pseudo))+'</div>'
  +'<div class="copy"><span class="kicker">'+kicker+'</span><h2>'+esc(player.pseudo)+'</h2>'+identitySub+'</div></div>'
  +'<div class="mpp-friend" data-mpp-friendrow></div>'
  +(isMember?memberMiddle:playerMiddle)
  +'<div class="mpp-section"><div class="mpp-section-t"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>Stories</div><div class="mpp-stories-rail" data-mpp-stories><div class="mpp-soon">Chargement des stories…</div></div></div>'
  +'<div class="mpp-section"><div class="mpp-section-t"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/></svg>Publications</div><div data-mpp-posts><div class="mpp-soon">Chargement des publications…</div></div></div>'
  +'</div>';
 full.querySelector('[data-mpp-close]').onclick=closeFull;
 full.querySelector('[data-mpp-views]').onclick=openViews;
 full.querySelector('[data-mpp-pmenu]').onclick=()=>openProfileMenu(player);
 full.querySelectorAll('[data-mpp-acctoggle]').forEach(btn=>btn.onclick=()=>btn.closest('[data-mpp-acc]').classList.toggle('open'));
 loadViews(player.id);
 loadStories(player);
 loadMutual(player);
 full.querySelectorAll('[data-mpp-chief]').forEach(el=>el.onclick=()=>{const name=el.dataset.mppChief;if(!name||name==='—')return;const p=window.MOU_PLAYER_BY_NAME&&window.MOU_PLAYER_BY_NAME(name);if(p){openPreview(p);}else{ppToastMsg(name+' : pas encore inscrit sur Hash.');}});
 friendState(player.id).then(fs=>{
  const st=full.querySelector('[data-mpp-fstatus]');if(st)st.textContent=(player.freeFireProfile?'● ':'')+(statusLabel(fs.status)||'Joueur');
  const row=full.querySelector('[data-mpp-friendrow]');if(row){row.innerHTML=actionButton(player,fs);wireFriendButtons(row,player);}
  loadPosts(player,fs.status==='friend');
 });
}
function closeFull(){full.classList.remove('show');setTimeout(()=>{full.hidden=true;},350);try{window.dispatchEvent(new Event('mou:profile-close'));}catch(e){}}

async function loadPosts(player,isFriend){
 const host=full.querySelector('[data-mpp-posts]');if(!host)return;
 if(window.MOU_RENDER_AUTHOR_POSTS){window.__mppPostsLayout=['grid1','grid2','grid3'].includes(player.postLayout)?player.postLayout:'grid1';host.innerHTML='<div class="community-feed"><div id="mppPostsHost"><div class="mpp-soon">Chargement des publications…</div></div></div>';try{window.MOU_RENDER_AUTHOR_POSTS(player.id);}catch(e){}return;}
 try{
  const d=await api('community-feed?scope='+(isFriend?'friends':'public'));
  const posts=(d.posts||[]).filter(p=>p.authorId===player.id);
  if(!posts.length){host.innerHTML=isFriend?'<div class="mpp-soon">Aucune publication pour le moment.</div>':'<div class="mpp-locked"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>Aucune publication publique.<br>Ajoute '+esc(player.pseudo)+' pour voir ses publications entre amis.</div>';return;}
  host.innerHTML=posts.map(p=>'<div class="mpp-post"><div class="h"><div class="pa" style="background:'+grad(activeAccent)+'">'+(p.photo?'<img src="'+esc(p.photo)+'" alt="">':letter(p.pseudo))+'</div><div><b>'+esc(p.pseudo||player.pseudo)+'</b><small>'+esc(timeAgo(p.created))+'</small></div></div><p>'+esc(p.content)+'</p>'+photoList(p.image).map(u=>(/\.(mp4|webm|mov|m4v)(\?|$)/i.test(u)||u.indexOf('/video/')>-1)?'<video class="media" src="'+esc(u)+'" controls playsinline preload="metadata"></video>':'<img class="media" src="'+esc(u)+'" alt="" loading="lazy">').join('')+'<div class="foot"><span><svg viewBox="0 0 24 24"><path d="M20.8 8.7c0 5.1-8.8 10.2-8.8 10.2S3.2 13.8 3.2 8.7a4.5 4.5 0 0 1 8.8-1.2 4.5 4.5 0 0 1 8.8 1.2Z"/></svg>'+(p.reactions?p.reactions.length:0)+'</span><span><svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'+(p.comments?p.comments.length:0)+'</span></div></div>').join('');
 }catch(e){host.innerHTML='<div class="mpp-soon">Publications indisponibles pour le moment.</div>';}
}
async function loadMutual(player){const sec=full.querySelector('[data-mpp-mutual-sec]'),host=full.querySelector('[data-mpp-mutual]');if(!sec||!host||!token())return;sec.style.display='';host.innerHTML='<div style="color:#aaa295;font-size:12px">Chargement…</div>';try{const d=await api('friends?action=mutual&with='+encodeURIComponent(player.id));if(!d.count){host.innerHTML='<div style="color:#aaa295;font-size:13px">Aucun ami en commun pour le moment</div>';return;}host.innerHTML='<div style="font-size:13px;color:#f3eee5;margin-bottom:10px">'+d.count+' ami(s) en commun</div><div style="display:flex;flex-wrap:wrap;gap:8px">'+(d.friends||[]).map(f=>'<div title="'+esc(f.pseudo)+'" style="width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-weight:900;color:#17120b;overflow:hidden;font-size:15px;background:'+grad(activeAccent)+'">'+(f.photo?'<img src="'+esc(f.photo)+'" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">':letter(f.pseudo))+'</div>').join('')+'</div>';}catch(e){host.innerHTML='<div style="color:#aaa295;font-size:12px">Amis en commun indisponibles</div>';}}
async function loadStories(player){const host=full.querySelector('[data-mpp-stories]');if(!host)return;try{const d=await api('stories');const s=(d.stories||[]).filter(x=>x.authorId===player.id);if(!s.length){host.innerHTML='<div class="mpp-soon">Aucune story active.</div>';return;}host.innerHTML=s.map((st,i)=>'<button class="mpp-story" data-mpp-story="'+i+'"><span class="ring">'+(st.media?'<img src="'+esc(st.media)+'" alt="">':'')+'</span><span class="lbl">Story '+(i+1)+'</span></button>').join('');host.querySelectorAll('[data-mpp-story]').forEach(b=>b.onclick=()=>openStory(s[+b.dataset.mppStory]));}catch(e){host.innerHTML='<div class="mpp-soon">Stories indisponibles.</div>';}}
function openStory(st){const url=st.media||'',isVid=/\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)||url.indexOf('/video/')>-1;const host=storyView.querySelector('.mpp-sv-media');host.innerHTML=isVid?'<video src="'+esc(url)+'" autoplay playsinline loop controls></video>':'<img alt="" src="'+esc(url)+'">';storyView.querySelector('.cap').textContent=st.caption||'';storyView.classList.add('show');if(isVid){const v=host.querySelector('video');if(v){v.muted=false;const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{v.muted=true;v.play().catch(()=>{});});}}}
function timeAgo(iso){if(!iso)return'';const diff=Date.now()-Date.parse(iso);if(!Number.isFinite(diff))return'';const m=Math.floor(diff/60000);if(m<1)return'à l’instant';if(m<60)return'il y a '+m+' min';const h=Math.floor(m/60);if(h<24)return'il y a '+h+' h';const d=Math.floor(h/24);return'il y a '+d+' j';}

function wireFriendButtons(root,player){
 const add=root.querySelector('[data-mpp-add]');
 if(add)add.onclick=async()=>{add.disabled=true;try{await api('friends',{method:'POST',body:JSON.stringify({action:'request',targetId:player.id})});friendCache.delete(player.id);add.outerHTML='<button class="mpp-btn ghost" disabled>Demande envoyée</button>';}catch(e){add.disabled=false;alert(e.message);}};
 const conf=root.querySelector('[data-mpp-confirm]');
 if(conf)conf.onclick=async()=>{conf.disabled=true;const fs=friendCache.get(player.id);try{await api('friends',{method:'POST',body:JSON.stringify({action:'respond',relationId:fs&&fs.relationId,decision:'Acceptée'})});friendCache.delete(player.id);conf.outerHTML='<button class="mpp-btn ghost" disabled>Amis</button>';}catch(e){conf.disabled=false;alert(e.message);}};
}

let currentViews={count:0,visitors:[]};
async function loadViews(id){
 try{api('profile-visits',{method:'POST',body:JSON.stringify({profileId:id})}).catch(()=>{});}catch(e){}
 try{const d=await api('profile-visits?profileId='+encodeURIComponent(id));currentViews={count:d.count||0,visitors:d.visitors||[]};}catch(e){currentViews={count:0,visitors:[]};}
 const c=full.querySelector('[data-mpp-vcount]');if(c)c.textContent=currentViews.count;
}
function openViews(){
 const sub=vSheet.querySelector('[data-mpp-vsub]');if(sub)sub.textContent=currentViews.count+' vue(s) au total';
 const listEl=vSheet.querySelector('[data-mpp-vlist]');
 if(listEl)listEl.innerHTML=currentViews.visitors.length?currentViews.visitors.map(v=>'<div class="mpp-vrow" data-public-player="'+esc(v.pseudo)+'" role="button" tabindex="0" style="cursor:pointer">'+'<div class="va" style="background:'+grad(activeAccent)+'">'+(v.photo?'<img src="'+esc(v.photo)+'" alt="">':letter(v.pseudo))+'</div><div class="vm"><b>'+esc(v.pseudo)+'</b><small>a vu le profil · '+esc(timeAgo(v.date))+'</small></div></div>').join(''):'<div class="mpp-soon">Aucun visiteur pour le moment.</div>';
 vBd.classList.add('show');vSheet.hidden=false;requestAnimationFrame(()=>vSheet.classList.add('show'));
}
function closeViews(){vSheet.classList.remove('show');vBd.classList.remove('show');setTimeout(()=>{vSheet.hidden=true;},400);}
vBd.onclick=closeViews;
function openProfileMenu(player){const fs=friendCache.get(player.id)||{};const bd=document.createElement('div');bd.className='mou-post-menu-bd';bd.innerHTML='<div class="mou-post-menu" role="dialog" aria-modal="true"><div class="mou-pm-title">OPTIONS</div><button type="button" data-ppm="link"><svg viewBox="0 0 24 24" style="width:16px;height:16px;vertical-align:-3px;margin-right:10px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5"/></svg>Copier le lien du profil</button>'+(fs.status==='friend'?'<button type="button" data-ppm="msg"><svg viewBox="0 0 24 24" style="width:16px;height:16px;vertical-align:-3px;margin-right:10px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>Envoyer un message</button>':'<button type="button" data-ppm="msgno" style="opacity:.55"><svg viewBox="0 0 24 24" style="width:16px;height:16px;vertical-align:-3px;margin-right:10px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>Message (amis uniquement)</button>')+'<button type="button" data-ppm="block" style="color:#e8766b"><svg viewBox="0 0 24 24" style="width:16px;height:16px;vertical-align:-3px;margin-right:10px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"><circle cx="12" cy="12" r="9"/><path d="m5.5 5.5 13 13"/></svg>Bloquer</button><button type="button" data-ppm="close">Annuler</button></div>';document.body.appendChild(bd);bd.addEventListener("click",async ev=>{if(ev.target===bd||ev.target.closest('[data-ppm=close]')){bd.remove();return;}const el=ev.target.closest('[data-ppm]');const a=el?el.dataset.ppm:'';if(a==='link'){try{await navigator.clipboard.writeText(location.origin+'/p/'+encodeURIComponent(player.pseudo));}catch(e){}ppToastMsg('Lien du profil copié');bd.remove();return;}if(a==='msgno'){ppToastMsg('Ajoute ce joueur en ami pour lui écrire.');bd.remove();return;}if(a==='msg'){bd.remove();closeFull();const t=document.querySelector('[data-tab=messages]');if(t)t.click();return;}if(a==='block'){bd.remove();try{await api('friends',{method:'POST',body:JSON.stringify({action:'block',targetId:player.id})});friendCache.delete(player.id);ppToastMsg(player.pseudo+' a été bloqué.');closeFull();}catch(err){ppToastMsg(err.message||'Blocage impossible');}return;}});}

/* ---------- interception des clics joueur ---------- */
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-public-player]');if(!el)return;
 const name=el.dataset.publicPlayer;if(!name)return;
 const player=(window.MOU_PLAYER_BY_NAME&&window.MOU_PLAYER_BY_NAME(name))||null;
 if(!player)return; // laisse le comportement par défaut si on n'a pas la donnée
 e.stopImmediatePropagation();e.preventDefault();
 // Ferme la feuille des Vues (classe .show, pas [hidden]) ET le lecteur plein écran
 // AVANT d'ouvrir le profil, sinon le profil apparaît derrière/flou et il faut re-cliquer.
 document.querySelector('.mpp-vsheet')?.classList.remove('show');
 document.querySelector('.mpp-vsheet-bd')?.classList.remove('show');
 if(window.MOU_PV_CLOSE){try{window.MOU_PV_CLOSE();}catch(e){}}
 if(isSelfPlayer(player)){document.body.classList.remove('mou-chat-fullscreen');document.querySelector('#messages .mou-messages-shell')?.classList.remove('chat-open');const t=document.querySelector('[data-tab="profile"]');if(t)t.click();return;}
 openPreview(player);
},true);

async function openVisitsFor(profileId){try{const d=await api('profile-visits?profileId='+encodeURIComponent(profileId));currentViews={count:d.count||0,visitors:d.visitors||[]};}catch(e){currentViews={count:0,visitors:[]};}openViews();}
window.MOU_OPEN_VISITS=openVisitsFor;
window.MOU_VISITS_COUNT=async id=>{try{const d=await api('profile-visits?profileId='+encodeURIComponent(id));return d.count||0;}catch(e){return 0;}};
window.MOU_OPEN_PLAYER_PROFILE=name=>{const p=window.MOU_PLAYER_BY_NAME&&window.MOU_PLAYER_BY_NAME(name);if(p)openPreview(p);};
/* Redirige toutes les ouvertures de profil (stories, etc.) vers la nouvelle page */
(function(){const orig=window.MOU_OPEN_PUBLIC_PLAYER;window.MOU_OPEN_PUBLIC_PLAYER=function(name){const p=window.MOU_PLAYER_BY_NAME&&window.MOU_PLAYER_BY_NAME(name);if(p){openPreview(p);}else if(typeof orig==='function'){orig(name);}};})();
function mppHashOpen(tries){const h=location.hash||'';if(h.indexOf('#player-')!==0)return;const name=decodeURIComponent(h.slice(8));const p=window.MOU_PLAYER_BY_NAME&&window.MOU_PLAYER_BY_NAME(name);if(p){location.hash='';openPreview(p);}else if((tries||0)<20){setTimeout(()=>mppHashOpen((tries||0)+1),500);}}
window.addEventListener('hashchange',()=>mppHashOpen(0));if((location.hash||'').indexOf('#player-')===0)setTimeout(()=>mppHashOpen(0),800);
})();
