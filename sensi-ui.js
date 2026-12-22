(function(){
'use strict';
if(window.__MOU_SENSI__)return;window.__MOU_SENSI__=true;

/* ---------------- données ---------------- */
const TIERS={1:{name:'Entrée de gamme',color:'#8fb4cf'},2:{name:'Milieu de gamme',color:'#7de0c3'},3:{name:'Haut de gamme',color:'#e3c87d'},4:{name:'Flagship',color:'#f3a9c8'}};
const BASE={
  1:{general:175,redDot:168,scope2x:150,scope4x:128,sniper:92,freeLook:175,dpi:400},
  2:{general:185,redDot:178,scope2x:162,scope4x:140,sniper:100,freeLook:185,dpi:450},
  3:{general:192,redDot:186,scope2x:172,scope4x:150,sniper:110,freeLook:192,dpi:500},
  4:{general:200,redDot:196,scope2x:184,scope4x:160,sniper:120,freeLook:200,dpi:560}};
const LABELS={general:'Général',redDot:'Viseur (point rouge)',scope2x:'Lunette 2x',scope4x:'Lunette 4x',sniper:'Lunette sniper / AWM',freeLook:'Regard libre'};
const ICONS={
  general:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  redDot:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/>',
  scope2x:'<circle cx="11" cy="11" r="7"/><line x1="16" y1="16" x2="21" y2="21"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>',
  scope4x:'<circle cx="11" cy="11" r="7"/><line x1="16" y1="16" x2="21" y2="21"/><path d="M11 7v8M7 11h8"/>',
  sniper:'<path d="M3 12h4M17 12h4M12 3v4M12 17v4"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  freeLook:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>'};
const SIM_DEVICES=[
  {brand:'Infinix',model:'Hot 30',ram:4,cores:8,tier:1},
  {brand:'Tecno',model:'Spark 10',ram:4,cores:8,tier:1},
  {brand:'itel',model:'A70',ram:3,cores:4,tier:1},
  {brand:'Samsung',model:'Galaxy A14',ram:4,cores:8,tier:2},
  {brand:'Xiaomi',model:'Redmi Note 12',ram:6,cores:8,tier:2},
  {brand:'Realme',model:'11 Pro',ram:8,cores:8,tier:3},
  {brand:'Poco',model:'X6 Pro',ram:8,cores:8,tier:3},
  {brand:'Samsung',model:'Galaxy S23',ram:8,cores:8,tier:4},
  {brand:'Apple',model:'iPhone 14 Pro',ram:6,cores:6,tier:4},
  {brand:'Xiaomi',model:'14 Ultra',ram:12,cores:8,tier:4}];

/* ---------------- détection appareil ---------------- */
const BRAND_MAP={samsung:'Samsung',galaxy:'Samsung',xiaomi:'Xiaomi',redmi:'Xiaomi',poco:'Xiaomi',infinix:'Infinix',tecno:'Tecno',itel:'itel',oppo:'Oppo',vivo:'Vivo',realme:'Realme',google:'Google',pixel:'Google',huawei:'Huawei',honor:'Honor',oneplus:'OnePlus',apple:'Apple',iphone:'Apple'};
function prettyBrand(m){if(!m)return 'Appareil';const k=String(m).toLowerCase();for(const key in BRAND_MAP)if(k.includes(key))return BRAND_MAP[key];return m.charAt(0).toUpperCase()+m.slice(1);}
function tierFromSpecs(ram,cores){if(ram){if(ram<=2)return 1;if(ram<=4)return 2;if(ram<=6)return 3;return 4;}if(cores){if(cores<=4)return 1;if(cores<=6)return 2;if(cores<=8)return 3;return 4;}return 2;}
function hash(s){let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return Math.abs(h);}
function clamp(v,lo,hi){return Math.max(lo,Math.min(hi,v));}
function measureHz(){return new Promise(res=>{let frames=0,start=null;function step(t){if(start===null)start=t;frames++;if(t-start>=480)res(Math.round(frames/((t-start)/1000)));else requestAnimationFrame(step);}requestAnimationFrame(step);});}

async function detectReal(){
  const hz=await measureHz();
  const w=Math.round(screen.width*(window.devicePixelRatio||1)),h=Math.round(screen.height*(window.devicePixelRatio||1));
  const scr=w+'×'+h;
  /* pont natif Android (modèle + RAM exacts) */
  try{
    if(window.MalawyAndroid&&typeof window.MalawyAndroid.getDeviceInfo==='function'){
      const info=JSON.parse(window.MalawyAndroid.getDeviceInfo()||'{}');
      if(info&&(info.model||info.manufacturer)){
        const brand=prettyBrand(info.manufacturer||info.model);
        const ram=Number(info.ram)||navigator.deviceMemory||null;
        const cores=Number(info.cores)||navigator.hardwareConcurrency||null;
        return {brand,model:info.model||('Modèle '+brand),ram,cores,hz,screen:scr,tier:tierFromSpecs(ram,cores),source:'native'};
      }
    }
  }catch(e){}
  /* navigateur */
  const ua=navigator.userAgent;let model='';
  const uaData=navigator.userAgentData;
  if(uaData&&uaData.getHighEntropyValues){try{const hi=await uaData.getHighEntropyValues(['model']);if(hi.model)model=hi.model;}catch(e){}}
  if(!model){const mm=ua.match(/;\s*([^;)]+?)\s+Build\//);if(mm)model=mm[1].trim();}
  const isPC=/windows nt|macintosh|linux x86/i.test(ua)&&!/android|mobile/i.test(ua);
  const ram=navigator.deviceMemory||null,cores=navigator.hardwareConcurrency||null;
  let brand=prettyBrand(model||ua);
  if(isPC){brand='Ordinateur';model='Émulateur (MSI / BlueStacks)';}
  else if(!model||model==='K'){model=brand!=='Appareil'?'Modèle '+brand:'Téléphone';}
  return {brand,model,ram,cores,hz,screen:scr,tier:isPC?3:tierFromSpecs(ram,cores),source:'web',pc:isPC};
}
function generate(dev){const base=BASE[dev.tier],seed=hash(dev.brand+dev.model);const s={};let i=0;for(const k of Object.keys(LABELS)){const jitter=((seed>>(i*2))%7)-3;s[k]=clamp(base[k]+jitter,0,200);i++;}s.dpi=clamp(base.dpi+((seed>>9)%3)*20,350,640);return s;}

/* ---------------- styles ---------------- */
const style=document.createElement('style');style.id='mouSensiStyle';style.textContent=`
.mou-sensi-launch{display:flex;align-items:center;gap:14px;width:100%;margin:14px 0 4px;padding:16px;cursor:pointer;
 border-radius:20px;border:1px solid rgba(227,200,125,.3);text-align:left;position:relative;overflow:hidden;
 background:linear-gradient(135deg,rgba(28,25,19,.9),rgba(10,9,12,.92));color:#f4efe4;
 box-shadow:0 14px 40px rgba(0,0,0,.5)}
.mou-sensi-launch::after{content:"";position:absolute;top:0;left:-130%;width:55%;height:100%;
 background:linear-gradient(100deg,transparent,rgba(227,200,125,.22),transparent);transform:skewX(-18deg);animation:mouSensiSheen 5s ease-in-out infinite}
@keyframes mouSensiSheen{0%,62%{left:-130%}82%,100%{left:170%}}
.mou-sensi-launch-ic{width:50px;height:50px;flex:none;border-radius:15px;display:grid;place-items:center;
 background:radial-gradient(circle at 32% 24%,rgba(227,200,125,.3),rgba(10,10,12,.6));border:1px solid rgba(227,200,125,.3)}
.mou-sensi-launch-ic svg{width:26px;height:26px;stroke:#e3c87d;fill:none;stroke-width:1.6}
.mou-sensi-launch-txt{flex:1;min-width:0}
.mou-sensi-launch-txt b{display:block;font-size:16px;font-weight:800;letter-spacing:.02em}
.mou-sensi-launch-txt b span{background:linear-gradient(120deg,#fbeec4,#e3c87d 50%,#b89548);-webkit-background-clip:text;background-clip:text;color:transparent}
.mou-sensi-launch-txt small{display:block;font-size:11.5px;color:#9c958a;margin-top:3px;line-height:1.4}
.mou-sensi-launch-arrow{flex:none;width:22px;height:22px;stroke:#e3c87d;fill:none;stroke-width:2}

.mou-sensi-overlay{position:fixed;inset:0;z-index:120500;overflow:hidden;color:#f4efe4;
 font-family:Inter,-apple-system,Segoe UI,Arial,sans-serif;opacity:0;transition:opacity .34s}
.mou-sensi-overlay[hidden]{display:none!important}
.mou-sensi-overlay.show{opacity:1}
.mou-sensi-overlay .sky{position:absolute;inset:0;z-index:0;background:
 radial-gradient(1200px 520px at 78% -12%,rgba(227,200,125,.17),transparent 55%),
 radial-gradient(1000px 640px at 10% 112%,rgba(227,200,125,.09),transparent 55%),
 linear-gradient(180deg,#08070c,#030304 55%)}
.mou-sensi-overlay .orb{position:absolute;border-radius:50%;filter:blur(60px);opacity:.5;z-index:0}
.mou-sensi-overlay .orb.a{width:280px;height:280px;top:-60px;right:-40px;background:radial-gradient(circle,rgba(227,200,125,.4),transparent 70%);animation:mouOrb1 18s ease-in-out infinite}
.mou-sensi-overlay .orb.b{width:220px;height:220px;bottom:40px;left:-60px;background:radial-gradient(circle,rgba(125,224,195,.18),transparent 70%);animation:mouOrb2 22s ease-in-out infinite}
@keyframes mouOrb1{0%,100%{transform:translate(0,0)}50%{transform:translate(-26px,30px)}}
@keyframes mouOrb2{0%,100%{transform:translate(0,0)}50%{transform:translate(30px,-24px)}}
.mou-sensi-overlay .stars,.mou-sensi-overlay .stars2{position:absolute;inset:-50%;z-index:0;background-repeat:repeat}
.mou-sensi-overlay .stars{background-image:
 radial-gradient(1.5px 1.5px at 20% 30%,rgba(255,255,255,.95),transparent),
 radial-gradient(1.3px 1.3px at 70% 60%,rgba(255,255,255,.75),transparent),
 radial-gradient(1px 1px at 40% 80%,rgba(255,255,255,.6),transparent),
 radial-gradient(1.7px 1.7px at 85% 20%,rgba(227,200,125,.95),transparent),
 radial-gradient(1.4px 1.4px at 10% 70%,rgba(227,200,125,.8),transparent),
 radial-gradient(1.2px 1.2px at 92% 85%,rgba(255,255,255,.7),transparent);
 background-size:380px 380px;animation:mouDrift 140s linear infinite;opacity:.95}
.mou-sensi-overlay .stars2{background-image:
 radial-gradient(1px 1px at 30% 20%,rgba(255,255,255,.55),transparent),
 radial-gradient(1.6px 1.6px at 80% 70%,rgba(227,200,125,.85),transparent),
 radial-gradient(1.3px 1.3px at 15% 90%,rgba(255,255,255,.65),transparent);
 background-size:560px 560px;animation:mouDrift 220s linear infinite,mouTwinkle 5s ease-in-out infinite;opacity:.7}
@keyframes mouDrift{to{transform:translate(-380px,-380px)}}
@keyframes mouTwinkle{0%,100%{opacity:.3}50%{opacity:.8}}
.mou-sensi-overlay .shoot{position:absolute;z-index:0;width:120px;height:1.5px;border-radius:999px;
 background:linear-gradient(90deg,transparent,rgba(255,255,255,.9),rgba(227,200,125,.9));filter:drop-shadow(0 0 6px rgba(227,200,125,.7));opacity:0}
.mou-sensi-overlay .shoot.s1{top:14%;left:-140px;animation:mouShoot 8s ease-in 2s infinite}
.mou-sensi-overlay .shoot.s2{top:48%;left:-140px;animation:mouShoot 11s ease-in 6s infinite}
@keyframes mouShoot{0%{transform:translate(0,0) rotate(18deg);opacity:0}6%{opacity:1}22%{opacity:1}32%{transform:translate(120vw,42vh) rotate(18deg);opacity:0}100%{opacity:0}}

.mou-sensi-scroll{position:relative;z-index:2;height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch}
.mou-sensi-wrap{max-width:560px;margin:0 auto;padding:18px 16px calc(40px + env(safe-area-inset-bottom))}
.mou-sensi-x{position:sticky;top:10px;margin-left:auto;display:flex;align-items:center;justify-content:center;
 width:40px;height:40px;border-radius:50%;z-index:5;cursor:pointer;color:#f4efe4;font-size:24px;line-height:1;
 background:rgba(22,20,17,.6);backdrop-filter:blur(10px);border:1px solid rgba(227,200,125,.28)}
.mou-sensi-head{text-align:center;margin-top:6px}
.mou-sensi-kicker{display:inline-flex;align-items:center;gap:7px;font-size:10px;letter-spacing:.3em;color:#e3c87d;font-weight:800}
.mou-sensi-kicker svg{width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:1.8}
.mou-sensi-title{font-size:32px;font-weight:900;letter-spacing:.02em;margin-top:10px;line-height:1}
.mou-sensi-title .g{background:linear-gradient(120deg,#fbeec4,#e3c87d 50%,#b89548);-webkit-background-clip:text;background-clip:text;color:transparent}
.mou-sensi-lead{color:#9c958a;font-size:13px;margin-top:11px;line-height:1.6;max-width:400px;margin-inline:auto}

.mou-sensi-card{position:relative;margin-top:20px;padding:20px;border-radius:24px;background:rgba(20,18,15,.42);
 backdrop-filter:blur(24px) saturate(125%);-webkit-backdrop-filter:blur(24px) saturate(125%);
 border:1px solid rgba(227,200,125,.22);box-shadow:0 1px 0 rgba(255,255,255,.06) inset,0 24px 64px rgba(0,0,0,.62)}
.mou-sensi-card::before{content:"";position:absolute;inset:0;border-radius:24px;padding:1px;pointer-events:none;
 background:linear-gradient(140deg,rgba(227,200,125,.55),transparent 38%,transparent 72%,rgba(227,200,125,.24));
 -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.mou-sensi-ck{display:flex;align-items:center;gap:9px;font-size:10px;letter-spacing:.22em;color:#e3c87d;font-weight:800;margin-bottom:16px}
.mou-sensi-ck svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:1.7}
.mou-sensi-ck .live{margin-left:auto;display:inline-flex;align-items:center;gap:6px;font-size:9px;letter-spacing:.12em;color:#7de0c3}
.mou-sensi-ck .live .dot{width:6px;height:6px;border-radius:50%;background:#7de0c3;box-shadow:0 0 8px #7de0c3;animation:mouPulse 1.6s ease-in-out infinite}
@keyframes mouPulse{0%,100%{opacity:1}50%{opacity:.3}}
.mou-sensi-dev{display:flex;align-items:center;gap:16px}
.mou-sensi-dev-ic{width:62px;height:62px;flex:none;border-radius:19px;display:grid;place-items:center;position:relative;
 background:radial-gradient(circle at 32% 24%,rgba(227,200,125,.22),rgba(10,10,12,.65));border:1px solid rgba(227,200,125,.22);box-shadow:0 10px 26px rgba(0,0,0,.55)}
.mou-sensi-dev-ic svg{width:30px;height:30px;stroke:#e3c87d;fill:none;stroke-width:1.5;z-index:1}
.mou-sensi-dev-ic::after{content:"";position:absolute;inset:-1px;border-radius:19px;border:1px solid rgba(227,200,125,.5);animation:mouRing 2.4s ease-out infinite;opacity:0}
@keyframes mouRing{0%{transform:scale(1);opacity:.7}100%{transform:scale(1.35);opacity:0}}
.mou-sensi-dev-meta{min-width:0;flex:1}
.mou-sensi-dev-brand{font-size:10.5px;letter-spacing:.22em;color:#9c958a;text-transform:uppercase}
.mou-sensi-dev-model{font-size:21px;font-weight:800;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mou-sensi-badge{display:inline-flex;align-items:center;gap:7px;margin-top:9px;font-size:11px;font-weight:700;letter-spacing:.04em;padding:5px 12px;border-radius:999px;border:1px solid rgba(227,200,125,.22);color:#e3c87d;background:rgba(227,200,125,.14)}
.mou-sensi-badge .dot{width:7px;height:7px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor}
.mou-sensi-badge b{color:#f4efe4;font-weight:800}
.mou-sensi-specs{display:grid;grid-template-columns:repeat(2,1fr);gap:9px;margin-top:18px}
.mou-sensi-chip{display:flex;align-items:center;gap:10px;padding:11px 12px;border-radius:14px;background:rgba(8,8,10,.5);border:1px solid rgba(227,200,125,.14)}
.mou-sensi-chip .ci{width:30px;height:30px;flex:none;border-radius:9px;display:grid;place-items:center;background:rgba(227,200,125,.14)}
.mou-sensi-chip .ci svg{width:16px;height:16px;stroke:#e3c87d;fill:none;stroke-width:1.7}
.mou-sensi-chip .ck{font-size:9px;letter-spacing:.14em;color:#9c958a;text-transform:uppercase}
.mou-sensi-chip .cv{font-size:14px;font-weight:800;margin-top:1px}
.mou-sensi-card.scanning .mou-sensi-dev-meta,.mou-sensi-card.scanning .mou-sensi-specs{opacity:.25}
.mou-sensi-dev-meta,.mou-sensi-specs{transition:opacity .4s}
.mou-sensi-scanline{position:absolute;inset:0;border-radius:24px;overflow:hidden;pointer-events:none;opacity:0;transition:opacity .4s}
.mou-sensi-card.scanning .mou-sensi-scanline{opacity:1}
.mou-sensi-scanline::after{content:"";position:absolute;left:0;right:0;height:120px;top:-120px;background:linear-gradient(180deg,transparent,rgba(227,200,125,.18),transparent);animation:mouScan 1.2s ease-in-out infinite}
@keyframes mouScan{0%{top:-120px}100%{top:100%}}
.mou-sensi-simbar{display:flex;align-items:center;gap:10px;margin-top:18px;padding:11px 14px;border-radius:14px;background:rgba(8,8,10,.4);border:1px dashed rgba(227,200,125,.2)}
.mou-sensi-simbar .si{width:16px;height:16px;flex:none;stroke:#c7a85c;fill:none;stroke-width:1.6}
.mou-sensi-simbar .st{font-size:10.5px;color:#8a8478;flex:1;line-height:1.4}
.mou-sensi-simbar .sel{position:relative;flex:none}
.mou-sensi-simbar select{appearance:none;-webkit-appearance:none;background:rgba(227,200,125,.1);color:#e3c87d;border:1px solid rgba(227,200,125,.22);border-radius:10px;padding:8px 28px 8px 11px;font-size:11px;font-weight:700;font-family:inherit;max-width:150px}
.mou-sensi-simbar .chev{position:absolute;right:9px;top:50%;transform:translateY(-50%);width:13px;height:13px;stroke:#e3c87d;fill:none;stroke-width:2;pointer-events:none}
.mou-sensi-cta{width:100%;margin-top:20px;height:58px;border:none;border-radius:18px;cursor:pointer;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:11px;font-size:15px;font-weight:900;letter-spacing:.07em;color:#1a1409;background:linear-gradient(120deg,#fbeec4,#e3c87d 52%,#c7a85c);box-shadow:0 14px 40px rgba(227,200,125,.34),0 1px 0 rgba(255,255,255,.4) inset;transition:transform .14s}
.mou-sensi-cta::after{content:"";position:absolute;top:0;left:-120%;width:60%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.55),transparent);transform:skewX(-18deg);animation:mouSensiSheen 4.5s ease-in-out infinite}
.mou-sensi-cta:active{transform:translateY(2px)}
.mou-sensi-cta svg{width:20px;height:20px;stroke:#1a1409;fill:none;stroke-width:2}
.mou-sensi-cta.loading .lbl,.mou-sensi-cta.loading svg.ic{display:none}
.mou-sensi-cta .load{display:none}.mou-sensi-cta.loading .load{display:flex}
.mou-sensi-cta .load svg{width:22px;height:22px;animation:mouSp 1s linear infinite}
@keyframes mouSp{to{transform:rotate(360deg)}}

.mou-sensi-backdrop{position:fixed;inset:0;z-index:120600;background:rgba(3,3,4,.58);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);opacity:0;pointer-events:none;transition:opacity .35s}
.mou-sensi-backdrop[hidden]{display:none!important}
.mou-sensi-backdrop.show{opacity:1;pointer-events:auto}
.mou-sensi-sheet{position:fixed;left:0;right:0;bottom:0;z-index:120700;max-width:560px;margin:0 auto;color:#f4efe4;
 font-family:Inter,-apple-system,Segoe UI,Arial,sans-serif;
 background:linear-gradient(180deg,rgba(28,25,19,.95),rgba(10,9,12,.98));
 backdrop-filter:blur(28px) saturate(130%);-webkit-backdrop-filter:blur(28px) saturate(130%);
 border:1px solid rgba(227,200,125,.22);border-bottom:none;border-radius:30px 30px 0 0;
 box-shadow:0 -26px 80px rgba(0,0,0,.72);padding:8px 20px calc(22px + env(safe-area-inset-bottom));
 transform:translateY(112%);transition:transform .46s cubic-bezier(.18,.92,.2,1);max-height:90vh;display:flex;flex-direction:column}
.mou-sensi-sheet[hidden]{display:none!important}
.mou-sensi-sheet.show{transform:translateY(0)}
.mou-sensi-sheet::before{content:"";position:absolute;inset:0;border-radius:30px 30px 0 0;padding:1px;pointer-events:none;background:linear-gradient(140deg,rgba(227,200,125,.55),transparent 42%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.mou-sensi-handle{width:46px;height:5px;border-radius:999px;background:rgba(227,200,125,.45);margin:8px auto 16px;flex:none}
.mou-sensi-sheet-scroll{overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.mou-sensi-rhead{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:6px}
.mou-sensi-skicker{font-size:10px;letter-spacing:.18em;color:#e3c87d;font-weight:800;margin-bottom:4px}
.mou-sensi-rtitle{font-size:14px;font-weight:800;letter-spacing:.03em}
.mou-sensi-tag{font-size:9.5px;font-weight:800;letter-spacing:.14em;padding:5px 11px;border-radius:999px;color:#17120b;white-space:nowrap}
.mou-sensi-dpi{display:flex;align-items:center;gap:13px;margin:16px 0 6px;padding:14px 16px;border-radius:16px;border:1px solid rgba(227,200,125,.22);background:linear-gradient(120deg,rgba(227,200,125,.14),transparent)}
.mou-sensi-dpi .ic{width:38px;height:38px;flex:none;border-radius:11px;display:grid;place-items:center;background:rgba(227,200,125,.12);border:1px solid rgba(227,200,125,.22)}
.mou-sensi-dpi .ic svg{width:20px;height:20px;stroke:#e3c87d;fill:none;stroke-width:1.6}
.mou-sensi-dpi .k{font-size:10px;letter-spacing:.16em;color:#9c958a}
.mou-sensi-dpi .v{font-size:24px;font-weight:900;color:#e3c87d;line-height:1.1;margin-top:2px}
.mou-sensi-row{margin-top:15px}
.mou-sensi-row-top{display:flex;align-items:center;gap:9px;margin-bottom:7px}
.mou-sensi-row-ic{width:17px;height:17px;flex:none;stroke:#e3c87d;fill:none;stroke-width:1.6}
.mou-sensi-row-name{font-size:13px;font-weight:600;flex:1}
.mou-sensi-row-val{font-size:15px;font-weight:900;color:#e3c87d}
.mou-sensi-bar{height:10px;border-radius:999px;background:rgba(255,255,255,.05);overflow:hidden;border:1px solid rgba(255,255,255,.05)}
.mou-sensi-bar > i{display:block;height:100%;border-radius:999px;width:0;background:linear-gradient(90deg,#c7a85c,#e3c87d);box-shadow:0 0 14px rgba(227,200,125,.5);transition:width 1s cubic-bezier(.2,.8,.2,1)}
.mou-sensi-actions{display:flex;gap:11px;margin-top:20px}
.mou-sensi-actions button{flex:1;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;gap:8px;font-size:13px;font-weight:800;letter-spacing:.03em;background:rgba(227,200,125,.08);color:#e3c87d;border:1px solid rgba(227,200,125,.22);cursor:pointer}
.mou-sensi-actions button:active{transform:translateY(1px)}
.mou-sensi-actions button svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:1.8}
.mou-sensi-close{width:100%;height:48px;margin-top:16px;border-radius:14px;border:1px solid rgba(227,200,125,.22);background:transparent;color:#9c958a;font-size:13px;font-weight:700;letter-spacing:.06em;cursor:pointer}
.mou-sensi-toast{position:fixed;left:50%;bottom:32px;transform:translateX(-50%) translateY(20px);opacity:0;z-index:120800;display:flex;align-items:center;gap:8px;background:rgba(22,20,17,.9);backdrop-filter:blur(10px);border:1px solid rgba(227,200,125,.22);color:#f4efe4;padding:12px 18px;border-radius:14px;font-size:13px;transition:.3s;pointer-events:none}
.mou-sensi-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
.mou-sensi-toast svg{width:16px;height:16px;stroke:#e3c87d;fill:none;stroke-width:2}
@media(prefers-reduced-motion:reduce){.mou-sensi-overlay .stars,.mou-sensi-overlay .stars2,.mou-sensi-overlay .shoot,.mou-sensi-launch::after,.mou-sensi-cta::after{animation:none}}
`;document.head.appendChild(style);

/* ---------------- DOM overlay ---------------- */
const overlay=document.createElement('section');
overlay.id='mouSensiOverlay';overlay.className='mou-sensi-overlay';overlay.hidden=true;
overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Trouve ton sensi');
overlay.innerHTML=`
<div class="sky"></div><div class="orb a"></div><div class="orb b"></div>
<div class="stars"></div><div class="stars2"></div><div class="shoot s1"></div><div class="shoot s2"></div>
<div class="mou-sensi-scroll"><div class="mou-sensi-wrap">
 <button class="mou-sensi-x" data-close aria-label="Fermer">×</button>
 <div class="mou-sensi-head">
  <span class="mou-sensi-kicker"><svg viewBox="0 0 24 24"><path d="M12 2l2.4 6.9H21l-5.3 4 2 6.9-5.7-4.2L6.3 19.8l2-6.9L3 8.9h6.6z"/></svg>HASH · FREE FIRE</span>
  <h1 class="mou-sensi-title">TON <span class="g">SENSI</span></h1>
  <p class="mou-sensi-lead">On scanne ton téléphone en vrai, puis on génère des réglages de sensibilité taillés pour ton appareil.</p>
 </div>
 <div class="mou-sensi-games" id="mouSensiGames" role="tablist">
  <button type="button" class="on" data-game="freefire">Free Fire</button>
  <button type="button" data-game="fortnite">Fortnite</button>
  <button type="button" data-game="pubg">PUBG Mobile</button>
 </div>
 <div class="mou-sensi-card scanning" id="mouSensiDeviceCard">
  <div class="mou-sensi-scanline"></div>
  <div class="mou-sensi-ck"><svg viewBox="0 0 24 24"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/></svg>APPAREIL DÉTECTÉ<span class="live"><span class="dot"></span>EN DIRECT</span></div>
  <div class="mou-sensi-dev">
   <div class="mou-sensi-dev-ic"><svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="3"/><line x1="10" y1="18.5" x2="14" y2="18.5"/></svg></div>
   <div class="mou-sensi-dev-meta">
    <div class="mou-sensi-dev-brand" id="mouSensiBrand">Scan en cours…</div>
    <div class="mou-sensi-dev-model" id="mouSensiModel">———</div>
    <span class="mou-sensi-badge" id="mouSensiTierBadge"><span class="dot"></span>Perf : <b id="mouSensiTierName">…</b></span>
   </div>
  </div>
  <div class="mou-sensi-specs">
   <div class="mou-sensi-chip"><span class="ci"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="8" width="16" height="8" rx="2"/><path d="M8 8V6M12 8V6M16 8V6M8 18v-2M12 18v-2M16 18v-2"/></svg></span><div><div class="ck">Mémoire</div><div class="cv" id="mouSensiRam">—</div></div></div>
   <div class="mou-sensi-chip"><span class="ci"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 7V4M14 7V4M10 20v-3M14 20v-3M7 10H4M7 14H4M20 10h-3M20 14h-3"/></svg></span><div><div class="ck">Processeur</div><div class="cv" id="mouSensiCpu">—</div></div></div>
   <div class="mou-sensi-chip"><span class="ci"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="3" width="16" height="18" rx="2"/><line x1="4" y1="17" x2="20" y2="17"/></svg></span><div><div class="ck">Écran</div><div class="cv" id="mouSensiScr">—</div></div></div>
   <div class="mou-sensi-chip"><span class="ci"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3v3M18.3 5.7l-2.1 2.1M21 12h-3M18.3 18.3l-2.1-2.1M12 21v-3M5.7 18.3l2.1-2.1M3 12h3M5.7 5.7l2.1 2.1"/></svg></span><div><div class="ck">Rafraîchissement</div><div class="cv" id="mouSensiHz">—</div></div></div>
  </div>
  <div class="mou-sensi-simbar">
   <svg class="si" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><circle cx="12" cy="8" r=".6" fill="currentColor"/></svg>
   <span class="st">Tu peux aussi simuler un autre modèle</span>
   <span class="sel"><select id="mouSensiSim"><option value="auto">Mon appareil</option></select><svg class="chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></span>
  </div>
  <button class="mou-sensi-cta" id="mouSensiCta">
   <svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><line x1="12" y1="1" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="1" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="23" y2="12"/></svg>
   <span class="lbl">TROUVER MON SENSI</span>
   <span class="load"><svg viewBox="0 0 24 24" stroke="#1a1409" fill="none" stroke-width="2"><path d="M21 12a9 9 0 1 1-6.2-8.5" stroke-linecap="round"/></svg></span>
  </button>
 </div>
 <div class="mou-sensi-gamepanel" id="mouSensiGamePanel" hidden></div>
</div></div>`;
document.body.appendChild(overlay);
(function(){const st=document.createElement('style');st.textContent='#mouSensiGames{display:flex;gap:8px;justify-content:center;margin:0 0 14px;flex-wrap:wrap}#mouSensiGames button{padding:9px 16px;border-radius:999px;border:1px solid rgba(216,193,138,.3);background:rgba(255,255,255,.03);color:#cfc7b6;font:700 13px Inter,Arial,sans-serif;cursor:pointer}#mouSensiGames button.on{background:linear-gradient(145deg,#e3c87d,#c9972e);color:#1a1409;border-color:transparent}.mou-sensi-gamepanel{max-width:560px;margin:0 auto;padding:4px 6px 30px}';document.head.appendChild(st);})();

const backdrop=document.createElement('div');backdrop.className='mou-sensi-backdrop';backdrop.id='mouSensiBackdrop';backdrop.hidden=true;document.body.appendChild(backdrop);
const sheet=document.createElement('div');sheet.className='mou-sensi-sheet';sheet.id='mouSensiSheet';sheet.hidden=true;
sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-label','Ton sensi recommandé');
sheet.innerHTML=`
<div class="mou-sensi-handle"></div>
<div class="mou-sensi-sheet-scroll">
 <div class="mou-sensi-rhead"><div><div class="mou-sensi-skicker">TON SENSI · <span id="mouSensiSheetDev">—</span></div><div class="mou-sensi-rtitle">Réglages recommandés</div></div><span class="mou-sensi-tag" id="mouSensiTag">—</span></div>
 <div class="mou-sensi-dpi"><span class="ic"><svg viewBox="0 0 24 24"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3"/></svg></span><div><div class="k">DPI CONSEILLÉ</div><div class="v" id="mouSensiDpi">—</div></div></div>
 <div id="mouSensiRows"></div>
 <div class="mou-sensi-actions"><button id="mouSensiCopy"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>Copier</button><button id="mouSensiRegen"><svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v4h-4"/></svg>Régénérer</button><button id="mouSensiShareImg"><svg viewBox="0 0 24 24"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v14"/></svg>Partager</button></div>
 <button class="mou-sensi-close" data-close id="mouSensiSheetClose">FERMER</button>
</div>`;
document.body.appendChild(sheet);
const toast=document.createElement('div');toast.className='mou-sensi-toast';toast.innerHTML='<svg viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg><span></span>';document.body.appendChild(toast);

const $=id=>document.getElementById(id);
let detected=null,current=null;

const sim=$('mouSensiSim');
SIM_DEVICES.forEach((d,i)=>{const o=document.createElement('option');o.value=i;o.textContent=d.brand+' '+d.model;sim.appendChild(o);});
{const o=document.createElement('option');o.value='pc';o.textContent='PC / Émulateur (MSI, BlueStacks)';sim.appendChild(o);}

function render(dev){
 $('mouSensiBrand').textContent=dev.brand;$('mouSensiModel').textContent=dev.model;
 const t=TIERS[dev.tier];$('mouSensiTierName').textContent=t.name;
 const b=$('mouSensiTierBadge');b.style.borderColor=t.color+'55';b.style.color=t.color;
 $('mouSensiRam').textContent=dev.ram?dev.ram+' Go':'N.C.';
 $('mouSensiCpu').textContent=dev.cores?dev.cores+' cœurs':'N.C.';
 $('mouSensiScr').textContent=dev.screen||'—';
 $('mouSensiHz').textContent=dev.hz?dev.hz+' Hz':'—';
}
function sensiIsPremium(){ try{ return !!((((window.MOU_SELF&&window.MOU_SELF())||{}).companionUnlocks)||{}).premium; }catch(e){ return false; } }
// Schéma HUD dessiné (aucune capture Garena) : téléphone paysage + zones conseillées.
function hudSchema(fingers){
  return '<svg viewBox="0 0 320 170" style="width:100%;max-width:320px;display:block;margin:8px auto;border-radius:12px;background:#0d0b07">'
    +'<rect x="6" y="6" width="308" height="158" rx="16" fill="none" stroke="#6b5a32" stroke-width="2"/>'
    +'<circle cx="250" cy="120" r="26" fill="rgba(227,200,125,.18)" stroke="#e3c87d" stroke-width="2"/><text x="250" y="124" fill="#e3c87d" font-size="11" text-anchor="middle" font-family="Inter,Arial">TIR</text>'
    +'<circle cx="292" cy="78" r="16" fill="rgba(227,200,125,.1)" stroke="#c8b98f" stroke-width="1.6"/><text x="292" y="82" fill="#c8b98f" font-size="9" text-anchor="middle">SAUT</text>'
    +'<circle cx="210" cy="60" r="16" fill="rgba(227,200,125,.1)" stroke="#c8b98f" stroke-width="1.6"/><text x="210" y="64" fill="#c8b98f" font-size="9" text-anchor="middle">VISÉE</text>'
    +'<circle cx="60" cy="118" r="26" fill="rgba(155,183,201,.12)" stroke="#9bb7c9" stroke-width="2"/><text x="60" y="122" fill="#9bb7c9" font-size="10" text-anchor="middle">DÉPL.</text>'
    +'<circle cx="40" cy="60" r="15" fill="rgba(155,183,201,.08)" stroke="#9bb7c9" stroke-width="1.4"/><text x="40" y="64" fill="#9bb7c9" font-size="9" text-anchor="middle">ACCR.</text>'
    +'<text x="160" y="18" fill="#8a8478" font-size="10" text-anchor="middle">HUD conseillé · '+fingers+'</text></svg>';
}
function sensiPremiumBlock(dev, isPC){
  if(!sensiIsPremium()){
    return '<div style="margin-top:14px;padding:16px;border-radius:16px;border:1px solid rgba(216,193,138,.35);background:linear-gradient(145deg,rgba(216,193,138,.1),rgba(0,0,0,.25))">'
      +'<b style="color:#e3c87d;font-size:14px">🔒 Sensi Premium</b>'
      +'<p style="color:#c8b98f;font-size:12px;line-height:1.55;margin:8px 0 12px">Réglages plus précis adaptés à ton '+(isPC?'émulateur':'téléphone')+' : DPI / largeur minimale (avec retour en arrière), fréquence d’affichage, taille du bouton de tir, disposition HUD avec schéma, et vidéo tuto.</p>'
      +'<button type="button" data-sensi-prem class="mou-sensi-cta" style="height:46px;margin-top:0"><span class="lbl">Passer Premium ✨</span></button></div>';
  }
  const hz = (dev.hz>=120)?'120 Hz':(dev.hz>=90)?'90 Hz':'60 Hz';
  const fingers = isPC ? 'Clavier + souris' : ((dev.tier>=3)?'4 doigts (déplacement + visée + tir + saut)':(dev.tier===2)?'3 doigts':'2 doigts pour commencer');
  const g = (t,b)=>'<div style="margin:10px 0"><b style="color:#e3c87d;font-size:13px">'+t+'</b><div style="color:#cfc7b6;font-size:12px;line-height:1.55;margin-top:3px">'+b+'</div></div>';
  let html = '<div style="margin-top:14px;padding:16px;border-radius:16px;border:1px solid rgba(216,193,138,.3);background:rgba(216,193,138,.05)"><b style="color:#e3c87d;font-size:14px">✨ Sensi Premium — '+(isPC?'PC / Émulateur':'guide pas à pas')+'</b>';
  if(isPC){
    html += g('🖱️ DPI souris','Mets le <b>DPI souris</b> à 800. Dans l’émulateur, garde un DPI d’affichage ~240. La précision vient de la souris, pas d’un réglage magique.');
    html += g('⚙️ Réglages émulateur','Résolution 1920×1080. Active la haute performance (plus de RAM/cœurs si possible). Affichage à '+hz+' si ton écran le permet.');
    html += g('🎯 Sensibilité en jeu','Général max 35, Viseur max 10, le reste à 0. Monte doucement jusqu’à ce que la visée suive sans dépasser.');
    html += g('⌨️ Touches conseillées','ZQSD = déplacement, Souris = visée/tir, Espace = saut, C = accroupi, clic droit = viseur. Garde les mêmes touches pour prendre tes repères.');
  } else {
    html += g('📐 DPI / Largeur minimale','1) <b>Note d’abord ta valeur actuelle</b> (souvent 392 ou 411).<br>2) Réglages → À propos → tape 7× sur « Numéro de build » pour activer les <b>Options développeur</b>.<br>3) Options développeur → <b>Largeur minimale</b> → essaie <b>540 dp</b> (teste entre 500 et 600).<br>↩️ <b>Pour revenir :</b> remets la valeur notée, ou désactive les Options développeur.');
    html += g('🖥️ Fréquence d’affichage','Mets l’écran sur <b>'+hz+'</b> (Réglages → Affichage → Fréquence). Plus c’est élevé, plus la visée est fluide — si la batterie chauffe, redescends.');
    html += g('🔫 Bouton de tir','Taille du bouton de tir ~<b>60 %</b> (entre 55 et 70 %). Assez gros pour ne pas le rater, assez petit pour voir l’écran.');
    html += g('✋ Disposition HUD','Conseillé : <b>'+fingers+'</b>.')+hudSchema(fingers);
  }
  html += '<div style="margin-top:10px"><b style="color:#e3c87d;font-size:13px">▶️ Vidéo tuto</b><div data-sensi-video style="margin-top:6px;height:120px;border-radius:12px;border:1px dashed rgba(216,193,138,.4);display:grid;place-items:center;color:#8a8478;font-size:12px;cursor:pointer">Vidéo bientôt disponible</div></div>';
  html += '<div style="margin-top:10px;font-size:11px;color:#8a8478;line-height:1.5">Ce sont seulement des réglages de confort et de précision — aucune triche, aucun « headshot automatique ».</div></div>';
  return html;
}
function showSheetPC(dev){
 const tag=$('mouSensiTag');tag.textContent='PC · ÉMULATEUR';tag.style.background='#9bb7c9';
 $('mouSensiSheetDev').textContent='Ordinateur · MSI / BlueStacks';
 const lbl=sheet.querySelector('.mou-sensi-dpi .k');if(lbl)lbl.textContent='DPI SOURIS';
 $('mouSensiDpi').textContent='800';
 const sig=String((dev.screen||'')+'|'+(dev.cores||'')+'|'+(dev.hz||'')+'|'+(dev.model||''));const h=hash(sig);
 const pc={general:7+(h%29),redDot:5+(Math.floor(h/29)%6),scope2x:0,scope4x:0,sniper:0,freeLook:0},maxv={general:35,redDot:10,scope2x:1,scope4x:1,sniper:1,freeLook:1};
 const rows=$('mouSensiRows');
 rows.innerHTML='<div style="padding:12px 14px;border-radius:14px;border:1px dashed rgba(216,193,138,.3);background:rgba(216,193,138,.06);font-size:12px;line-height:1.55;color:#c8b98f;margin-bottom:6px"><svg viewBox="0 0 24 24" style="width:15px;height:15px;vertical-align:-2px;margin-right:7px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>Émulateur : <b>MSI</b> ou <b>BlueStacks</b><br>Résolution : <b>1920×1080</b> · DPI émulateur : <b>240</b> · DPI souris : <b>800</b></div>';
 for(const k of Object.keys(LABELS)){const pct=Math.round((pc[k]/maxv[k])*100);
  rows.insertAdjacentHTML('beforeend','<div class="mou-sensi-row"><div class="mou-sensi-row-top"><svg class="mou-sensi-row-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">'+ICONS[k]+'</svg><span class="mou-sensi-row-name">'+LABELS[k]+'</span><span class="mou-sensi-row-val">'+pc[k]+'</span></div><div class="mou-sensi-bar"><i data-w="'+pct+'"></i></div></div>');}
 rows.insertAdjacentHTML('beforeend','<div style="margin-top:10px;font-size:11px;color:#8a8478;line-height:1.55"><svg viewBox="0 0 24 24" style="width:13px;height:13px;vertical-align:-2px;margin-right:6px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>Général : max 35 · Viseur : max 10 (selon ton PC). Le reste doit rester à 0. La précision vient du DPI souris (800), différent du DPI émulateur.</div>');
 rows.insertAdjacentHTML('beforeend',sensiPremiumBlock(dev,true));
 backdrop.hidden=false;sheet.hidden=false;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{backdrop.classList.add('show');sheet.classList.add('show');rows.querySelectorAll('.mou-sensi-bar > i').forEach(b=>b.style.width=b.dataset.w+'%');}));
 window.__mouLastSensi={dev,s:{...pc,dpi:800}};
}
function showSheet(dev){
 if(dev.pc){showSheetPC(dev);return;}
 const t=TIERS[dev.tier],tag=$('mouSensiTag');tag.textContent=t.name.toUpperCase();tag.style.background=t.color;
 $('mouSensiSheetDev').textContent=dev.brand+' '+dev.model;
 const lbl=sheet.querySelector('.mou-sensi-dpi .k');if(lbl)lbl.textContent='DPI CONSEILLÉ';
 const s=generate(dev);$('mouSensiDpi').textContent=s.dpi;
 const rows=$('mouSensiRows');rows.innerHTML='';
 for(const k of Object.keys(LABELS)){const pct=Math.round(s[k]/200*100);
  rows.insertAdjacentHTML('beforeend','<div class="mou-sensi-row"><div class="mou-sensi-row-top"><svg class="mou-sensi-row-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">'+ICONS[k]+'</svg><span class="mou-sensi-row-name">'+LABELS[k]+'</span><span class="mou-sensi-row-val">'+s[k]+'</span></div><div class="mou-sensi-bar"><i data-w="'+pct+'"></i></div></div>');}
 rows.insertAdjacentHTML('beforeend',sensiPremiumBlock(dev,false));
 backdrop.hidden=false;sheet.hidden=false;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{backdrop.classList.add('show');sheet.classList.add('show');rows.querySelectorAll('.mou-sensi-bar > i').forEach(b=>b.style.width=b.dataset.w+'%');}));
 window.__mouLastSensi={dev,s};
}
function closeSheet(){sheet.classList.remove('show');backdrop.classList.remove('show');setTimeout(()=>{sheet.hidden=true;backdrop.hidden=true;},460);}
function toastMsg(m){toast.querySelector('span').textContent=m;toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),1800);}

sim.addEventListener('change',()=>{
 if(sim.value==='auto')current=detected;
 else if(sim.value==='pc')current={brand:'Ordinateur',model:'Émulateur (MSI / BlueStacks)',pc:true,tier:3,hz:(detected&&detected.hz)||60,screen:(detected&&detected.screen)||'—'};
 else{const d=SIM_DEVICES[+sim.value];current={...d,hz:detected&&detected.hz||60,screen:detected&&detected.screen||'—'};}
 render(current);closeSheet();
});
$('mouSensiCta').addEventListener('click',()=>{const c=$('mouSensiCta');c.classList.add('loading');setTimeout(()=>{c.classList.remove('loading');if(current)showSheet(current);},850);});
$('mouSensiRegen').addEventListener('click',()=>{if(!current)return;current.model+=' ';showSheet(current);current.model=current.model.trim();});
$('mouSensiCopy').addEventListener('click',()=>{const o=window.__mouLastSensi;if(!o)return;const txt='HASH SENSI · '+o.dev.brand+' '+o.dev.model+'\nDPI: '+o.s.dpi+'\n'+Object.keys(LABELS).map(k=>LABELS[k]+': '+o.s[k]).join('\n');if(navigator.clipboard)navigator.clipboard.writeText(txt).then(()=>toastMsg('Sensi copié'),()=>toastMsg('Copie impossible'));else toastMsg('Copie indisponible');});
const sensiToken=()=>localStorage.getItem('mou_player_token')||'';
const sEsc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let sensiImgUrlCache=null;
async function sensiEnsureUpload(o){if(sensiImgUrlCache&&sensiImgUrlCache.o===o)return sensiImgUrlCache.url;const blob=await renderSensiImage(o);const fd=new FormData();fd.append('file',blob,'malawy-sensi.png');fd.append('upload_preset','malawy_photos');const up=await fetch('https://api.cloudinary.com/v1_1/owc0mtlg/image/upload',{method:'POST',body:fd});const d=await up.json();if(!up.ok||!d.secure_url)throw Error('Échec de l’envoi de l’image');sensiImgUrlCache={o,url:d.secure_url};return d.secure_url;}
async function sensiNativeShare(o){try{const blob=await renderSensiImage(o);const file=new File([blob],'malawy-sensi.png',{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'Mon sensi Free Fire',text:'Mon sensi HASH'});}else{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='malawy-sensi.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);toastMsg('Image téléchargée');}}catch(e){if(!e||e.name!=='AbortError')toastMsg('Partage impossible');}}
async function openSensiShare(o){if(!o)return;const bd=document.createElement('div');bd.className='mou-post-menu-bd';bd.innerHTML='<div class="mou-post-menu" role="dialog" aria-modal="true" style="max-height:82vh;overflow:auto"><div class="mou-pm-title">PARTAGER LE SENSI</div><button type="button" data-ss="native" style="display:block;width:100%;text-align:left;padding:13px 14px;margin-bottom:10px;border-radius:13px;border:1px solid rgba(216,193,138,.18);background:rgba(255,255,255,.03);color:#f3eee5;font-size:14px;font-weight:700;cursor:pointer">Autres apps / Télécharger l’image</button><div style="margin:12px 4px 8px;font-size:11px;letter-spacing:.1em;color:#8a8478">ENVOYER À UN AMI</div><div data-ss-list style="font-size:13px;color:#cfc7b6">Chargement des amis…</div><button type="button" data-ss-close style="margin-top:12px;width:100%;padding:12px;border-radius:13px;border:1px solid rgba(216,193,138,.22);background:transparent;color:#aaa295;font-weight:800;cursor:pointer">Fermer</button></div>';document.body.appendChild(bd);const listEl=bd.querySelector('[data-ss-list]');bd.addEventListener('click',async e=>{if(e.target===bd||e.target.closest('[data-ss-close]')){bd.remove();return;}if(e.target.closest('[data-ss=native]')){sensiNativeShare(o);return;}const send=e.target.closest('[data-ss-send]');if(send){send.disabled=true;const old=send.textContent;send.textContent='Envoi…';try{const url=await sensiEnsureUpload(o);const payload='[[MOU_MEDIA]]'+JSON.stringify({type:'image',url,name:'malawy-sensi.png',caption:'Mon sensi Free Fire'});const r=await fetch('/.netlify/functions/messages',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+sensiToken()},body:JSON.stringify({action:'send',targetId:send.dataset.ssSend,content:payload})});if(!r.ok){const d=await r.json().catch(()=>({}));throw Error(d.error||'Échec');}send.textContent='Envoyé ✓';send.style.opacity='.6';}catch(err){send.disabled=false;send.textContent=old;toastMsg(err.message||'Échec de l’envoi');}return;}});try{const r=await fetch('/.netlify/functions/friends',{headers:{Authorization:'Bearer '+sensiToken()}});const d=await r.json();const friends=(d.relations||[]).filter(x=>x.status==='Acceptée');listEl.innerHTML=friends.length?friends.map(x=>'<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid rgba(216,193,138,.1)"><span style="display:flex;align-items:center;gap:9px;min-width:0"><span style="width:34px;height:34px;border-radius:50%;overflow:hidden;background:#1a1a1a;display:grid;place-items:center;color:#d8c18a;font-weight:800;flex:none">'+(x.photo?'<img src="'+sEsc(x.photo)+'" alt="" style="width:100%;height:100%;object-fit:cover">':sEsc((x.pseudo||'?').slice(0,1).toUpperCase()))+'</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+sEsc(x.pseudo||'Joueur')+'</span></span><button type="button" data-ss-send="'+sEsc(x.otherId)+'" style="padding:8px 14px;border-radius:11px;border:1px solid rgba(216,193,138,.35);background:rgba(216,193,138,.08);color:#e3c87d;font-weight:800;cursor:pointer;flex:none">Envoyer</button></div>').join(''):'<div style="color:#8a8478;padding:10px 0">Aucun ami pour le moment. Ajoute des amis pour partager ton sensi.</div>';}catch(e){listEl.textContent='Impossible de charger tes amis.';}}
$('mouSensiShareImg')&&$('mouSensiShareImg').addEventListener('click',()=>openSensiShare(window.__mouLastSensi));
function mouRR(x,X,Y,w,h,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath();}
function renderSensiImage(o){return new Promise((resolve,reject)=>{const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0a0810');g.addColorStop(.45,'#070509');g.addColorStop(1,'#030304');x.fillStyle=g;x.fillRect(0,0,W,H);const rg=x.createRadialGradient(W,0,0,W,0,760);rg.addColorStop(0,'rgba(216,193,138,.18)');rg.addColorStop(1,'rgba(216,193,138,0)');x.fillStyle=rg;x.fillRect(0,0,W,H);for(let i=0;i<80;i++){const sx=(i*137.5)%W,sy=(i*263.13)%H,r=((i*53)%3)*0.6+0.4;x.globalAlpha=.25+((i*29)%50)/100;x.fillStyle='#fff';x.beginPath();x.arc(sx,sy,r,0,7);x.fill();}x.globalAlpha=1;x.strokeStyle='rgba(216,193,138,.32)';x.lineWidth=2;mouRR(x,40,40,W-80,H-80,34);x.stroke();x.textAlign='center';x.fillStyle='#d8c18a';x.font='600 26px Inter,Arial,sans-serif';x.fillText('M A L A W Y   O P E N   U P',W/2,132);x.fillStyle='#f3eee5';x.font='800 58px Inter,Arial,sans-serif';x.fillText('SENSIBILITÉ',W/2,212);x.fillText('FREE FIRE',W/2,280);x.fillStyle='#aaa295';x.font='500 28px Inter,Arial,sans-serif';x.fillText(o.dev.brand+' · '+o.dev.model,W/2,344);x.fillStyle='#e3c87d';x.font='800 118px Inter,Arial,sans-serif';x.fillText(String(o.s.dpi),W/2,498);x.fillStyle='#aaa295';x.font='600 25px Inter,Arial,sans-serif';x.fillText(o.dev.pc?'DPI SOURIS':'DPI CONSEILLÉ',W/2,540);const keys=Object.keys(LABELS);const isPC=!!o.dev.pc,maxv={general:35,redDot:10,scope2x:1,scope4x:1,sniper:1,freeLook:1};let ry=636;x.textAlign='left';keys.forEach(k=>{const pct=isPC?Math.min(100,Math.round(o.s[k]/maxv[k]*100)):Math.round(o.s[k]/200*100);x.fillStyle='#f3eee5';x.font='700 30px Inter,Arial,sans-serif';x.fillText(LABELS[k],92,ry);x.textAlign='right';x.fillStyle='#e3c87d';x.font='800 34px Inter,Arial,sans-serif';x.fillText(String(o.s[k]),W-92,ry);x.textAlign='left';const bx=92,bw=W-184,by=ry+20,bh=14;x.fillStyle='rgba(255,255,255,.08)';mouRR(x,bx,by,bw,bh,7);x.fill();const bg2=x.createLinearGradient(bx,0,bx+bw,0);bg2.addColorStop(0,'#d8c18a');bg2.addColorStop(1,'#e3c87d');x.fillStyle=bg2;mouRR(x,bx,by,Math.max(14,bw*(pct||0)/100),bh,7);x.fill();ry+=100;});x.textAlign='center';x.fillStyle='#8a8478';x.font='500 23px Inter,Arial,sans-serif';x.fillText('Généré par HASH',W/2,H-78);try{c.toBlob(b=>b?resolve(b):reject(new Error('blob')),'image/png');}catch(e){reject(e);}});}
sheet.addEventListener('click',e=>{if(e.target.closest('[data-close]'))closeSheet();if(e.target.closest('[data-sensi-prem]')){closeSheet();if(window.MOU_OPEN_PREMIUM)window.MOU_OPEN_PREMIUM();}if(e.target.closest('[data-sensi-video]'))toastMsg('Vidéo tuto bientôt disponible 🎬');});
backdrop.addEventListener('click',closeSheet);

/* ---------------- ouverture / fermeture overlay ---------------- */
let scanned=false;
async function openSensi(){
 overlay.hidden=false;
 currentGame='freefire';overlay.querySelectorAll('#mouSensiGames button').forEach(x=>x.classList.toggle('on',x.dataset.game==='freefire'));renderGamePanel();
 requestAnimationFrame(()=>overlay.classList.add('show'));
 if(!scanned){
  scanned=true;
  detected=await detectReal();current=detected;
  setTimeout(()=>{$('mouSensiDeviceCard').classList.remove('scanning');render(current);},1100);
 }
}
function closeSensi(){
 if(sheet.classList.contains('show')){closeSheet();return;}
 overlay.classList.remove('show');setTimeout(()=>{overlay.hidden=true;},340);
}
overlay.addEventListener('click',e=>{
 if(e.target.closest('[data-close]')){closeSensi();return;}
 if(e.target.closest('[data-sensi-prem]')){if(window.MOU_OPEN_PREMIUM)window.MOU_OPEN_PREMIUM();return;}
 if(e.target.closest('[data-sensi-video]')){toastMsg('Vidéo tuto bientôt disponible 🎬');return;}
 const gb=e.target.closest('#mouSensiGames [data-game]');
 if(gb){currentGame=gb.dataset.game;overlay.querySelectorAll('#mouSensiGames button').forEach(x=>x.classList.toggle('on',x===gb));closeSheet();renderGamePanel();}
});

/* ---------------- Sensi multi-jeux (Free Fire / Fortnite / PUBG Mobile) ---------------- */
let currentGame='freefire';
const GAME_LABEL={freefire:'Free Fire',fortnite:'Fortnite',pubg:'PUBG Mobile'};
const GAME_GUIDES={
 fortnite:{
  freeMobile:'Regard confortable (~4-5 sur 10), aide à la visée activée, boutons Construire/Éditer à portée du pouce.',
  freePC:'DPI souris 800, sensibilité X/Y autour de 7-9 %, touches de construction proches des doigts (Q, F, V, C).',
  premMobile:[['Doigts','3 à 4 doigts : déplacement, visée, tir, saut/construction.'],['Sensibilité','Regard 4.5/10, ADS 3.5/10, construction 2.2x, édition 2.0x — monte doucement.'],['HUD','Boutons Construire/Éditer près des pouces, bouton de tir à ~60 %.']],
  premPC:[['Souris','DPI 800, X/Y 8 %, ADS 55 %, viseur 45 %.'],['Touches','Mur F1, Sol F2, Escalier F3, Toit F4, Éditer G — configuration « Builder Pro » conseillée.'],['Écran','144 Hz si possible, qualité « Performance » pour viser la fluidité.']]
 },
 pubg:{
  freeMobile:'Caméra ~100 %, ADS modérée, gyroscope « pendant la visée » pour corriger le recul.',
  freePC:'Émulateur en 1920×1080, DPI souris 800, ZQSD + souris, clic droit = viseur.',
  premMobile:[['Caméra','Caméra libre 100 %, caméra ADS 60 %.'],['ADS par lunette','Point rouge 50 %, 2x 40 %, 3x 28 %, 4x 22 %, 6x 16 %, 8x 10 %.'],['Gyroscope','« Toujours activé » si tu maîtrises, sinon « pendant la visée » pour stabiliser le recul.']],
  premPC:[['Souris','DPI 800, sensibilité générale 50, ADS ajustée au recul par lunette.'],['Touches','ZQSD déplacement, souris visée/tir, Espace saut, C accroupi, V allongé.'],['Émulateur','1920×1080, DPI 240, mode haute performance, 60 Hz ou plus.']]
 }
};
function buildGamePanel(game){
 const G=GAME_GUIDES[game];if(!G)return'';
 const prem=sensiIsPremium();
 const g=(t,b)=>'<div style="margin:10px 0"><b style="color:#e3c87d;font-size:13px">'+t+'</b><div style="color:#cfc7b6;font-size:12px;line-height:1.55;margin-top:3px">'+b+'</div></div>';
 let html='<div class="mou-sensi-rhead" style="margin-bottom:12px"><div><div class="mou-sensi-skicker">SENSI · '+GAME_LABEL[game]+'</div><div class="mou-sensi-rtitle">Réglages recommandés</div></div></div>';
 html+='<div style="padding:14px;border-radius:16px;border:1px solid rgba(216,193,138,.2);background:rgba(216,193,138,.05)"><b style="color:#e3c87d;font-size:14px">Gratuit — l’essentiel</b>'+g('Mobile',G.freeMobile)+g('PC',G.freePC)+'</div>';
 if(!prem){
  html+='<div style="margin-top:14px;padding:16px;border-radius:16px;border:1px solid rgba(216,193,138,.35);background:linear-gradient(145deg,rgba(216,193,138,.1),rgba(0,0,0,.25))"><b style="color:#e3c87d;font-size:14px">🔒 Sensi Premium — '+GAME_LABEL[game]+'</b><p style="color:#c8b98f;font-size:12px;line-height:1.55;margin:8px 0 12px">Guide détaillé mobile + PC : valeurs précises, disposition des touches, DPI et astuces. Aucune triche.</p><button type="button" data-sensi-prem class="mou-sensi-cta" style="height:46px;margin-top:0"><span class="lbl">Passer Premium ✨</span></button></div>';
 }else{
  html+='<div style="margin-top:14px;padding:16px;border-radius:16px;border:1px solid rgba(216,193,138,.3);background:rgba(216,193,138,.05)"><b style="color:#e3c87d;font-size:14px">✨ Premium — Mobile</b>'+G.premMobile.map(x=>g(x[0],x[1])).join('')+'<b style="color:#e3c87d;font-size:14px">✨ Premium — PC</b>'+G.premPC.map(x=>g(x[0],x[1])).join('')+'<div style="margin-top:10px;font-size:11px;color:#8a8478;line-height:1.5">Réglages de confort et de précision — aucune triche, aucun tir automatique.</div></div>';
 }
 return html;
}
function renderGamePanel(){
 const panel=$('mouSensiGamePanel'),card=$('mouSensiDeviceCard');if(!panel||!card)return;
 if(currentGame==='freefire'){panel.hidden=true;card.hidden=false;return;}
 card.hidden=true;panel.hidden=false;panel.innerHTML=buildGamePanel(currentGame);
}

/* ---------------- lanceur ---------------- */
// Le Sensi n'est plus une pleine page sur le profil : on l'ouvre depuis
// Paramètres > « Trouver mon Sensi » (Joueurs uniquement). On retire l'ancien
// bouton du profil s'il a été injecté par une version en cache.
(function removeOldLauncher(){const old=$('mouSensiLaunch');if(old&&old.remove)old.remove();})();
window.MOU_openSensi=openSensi;
})();
