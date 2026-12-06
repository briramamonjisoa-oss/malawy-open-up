(function(){
'use strict';
if(window.__MOU_SKEL__)return;window.__MOU_SKEL__=true;

const style=document.createElement('style');style.id='mouSkelStyle';style.textContent=`
.mou-skel{position:relative;overflow:hidden;background:rgba(255,255,255,.055);border-radius:12px}
.mou-skel::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgba(216,193,138,.12),transparent);animation:mouSkShimmer 1.25s infinite}
@keyframes mouSkShimmer{100%{transform:translateX(100%)}}
.mou-sk-wrap{display:grid;gap:12px}
.mou-sk-rail{display:flex;gap:12px;overflow:hidden;padding-bottom:4px}
.mou-sk-chip{flex:none;width:90px;display:grid;gap:8px;justify-items:center}
.mou-sk-av{width:60px;height:60px;border-radius:18px}
.mou-sk-av.round{border-radius:50%}
.mou-sk-line{height:11px;border-radius:6px}
.mou-sk-card{padding:15px;border-radius:16px;border:1px solid rgba(216,193,138,.14);background:rgba(20,18,15,.4);display:grid;gap:11px}
.mou-sk-row{display:flex;align-items:center;gap:13px;padding:13px;border-radius:16px;border:1px solid rgba(216,193,138,.12);background:rgba(20,18,15,.4)}
.mou-sk-head{display:flex;align-items:center;gap:10px}
.mou-sk-grow{flex:1;display:grid;gap:7px}
.mou-sk-img{width:100%;height:150px;border-radius:12px}
@media(prefers-reduced-motion:reduce){.mou-skel::after{animation:none}}
`;document.head.appendChild(style);

const chip='<div class="mou-sk-chip"><div class="mou-skel mou-sk-av round"></div><div class="mou-skel mou-sk-line" style="width:72%"></div></div>';
const rail=n=>'<div class="mou-sk-rail">'+Array(n).fill(chip).join('')+'</div>';
const postCard='<div class="mou-sk-card"><div class="mou-sk-head"><div class="mou-skel mou-sk-av round" style="width:40px;height:40px"></div><div class="mou-sk-grow"><div class="mou-skel mou-sk-line" style="width:45%"></div><div class="mou-skel mou-sk-line" style="width:28%"></div></div></div><div class="mou-skel mou-sk-line" style="width:92%"></div><div class="mou-skel mou-sk-line" style="width:76%"></div><div class="mou-skel mou-sk-img"></div></div>';
const posts=n=>'<div class="mou-sk-wrap">'+Array(n).fill(postCard).join('')+'</div>';
const row='<div class="mou-sk-row"><div class="mou-skel mou-sk-av" style="width:46px;height:46px"></div><div class="mou-sk-grow"><div class="mou-skel mou-sk-line" style="width:55%"></div><div class="mou-skel mou-sk-line" style="width:35%"></div></div></div>';
const rows=n=>'<div class="mou-sk-wrap">'+Array(n).fill(row).join('')+'</div>';

const TARGETS=[
 ['homeSuggestedPlayers',()=>rail(5)],
 ['homePublicPosts',()=>posts(2)],
 ['feedPosts',()=>posts(3)],
 ['communityPlayersList',()=>rows(6)],
 ['playersList',()=>rows(2)],
 ['rankingList',()=>rows(6)],
 ['publicMatchList',()=>rows(4)]
];
function loadingState(el){
 if(!el)return false;
 if(el.dataset.skel)return false;
 if(!el.children.length&&!(el.textContent||'').trim())return true;
 if(/chargement/i.test(el.textContent||''))return true;
 return !!el.querySelector('.muted,.mou-friend-empty,.message');
}
function fill(){TARGETS.forEach(([id,tpl])=>{const el=document.getElementById(id);if(loadingState(el)){el.innerHTML=tpl();el.dataset.skel='1';}});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',fill,{once:true});else fill();
// Nouvelle tentative brève au cas où les conteneurs arrivent juste apres.
let tries=0;const t=setInterval(()=>{fill();if(++tries>=5)clearInterval(t);},300);
})();
