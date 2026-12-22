// HASH — photo de couverture en fond plein écran du profil (fixe au défilement).
// Mon profil : couche #mouCoverLayer fixe derrière le contenu de #profile, avec flou +
// assombrissement choisis ; les cartes gardent leur place sur un fond légèrement transparent.
// Profil public (.mpp-full) : couverture appliquée par player-profile-ui.js (classe has-cover).
// Repli sans backdrop-filter / appareil lent : fond semi-opaque (classe body.mou-no-blur).
(() => {
  'use strict';
  if (window.__MOU_PROFILE_COVER__) return;
  window.__MOU_PROFILE_COVER__ = true;

  const supportsBlur = (window.CSS && (CSS.supports('backdrop-filter', 'blur(4px)') || CSS.supports('-webkit-backdrop-filter', 'blur(4px)')));
  const lowPower = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
  if (!supportsBlur || lowPower) document.body.classList.add('mou-no-blur');

  const style = document.createElement('style');
  style.id = 'mouCoverStyle';
  style.textContent = `
  #mouCoverLayer{position:fixed;inset:0;z-index:0;background:#050506 center/cover no-repeat;transform:scale(1.08);opacity:0;transition:opacity .4s;pointer-events:none;will-change:opacity}
  #mouCoverLayer.show{opacity:1}
  #mouCoverLayer::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.12) 0%,rgba(0,0,0,.5) 55%,rgba(0,0,0,.82) 100%)}
  body.has-cover{background:#050506}
  body.has-cover #profile{position:relative;z-index:1}
  body.has-cover #playerProfile.panel{background:rgba(20,18,14,.42);border-color:rgba(255,255,255,.16);backdrop-filter:blur(15px) saturate(1.2);-webkit-backdrop-filter:blur(15px) saturate(1.2)}
  body.has-cover.mou-no-blur #playerProfile.panel{background:rgba(12,11,9,.86)}
  /* profil public plein écran */
  .mpp-cover{position:fixed;inset:0;z-index:0;background:#050506 center/cover no-repeat;transform:scale(1.08);pointer-events:none}
  .mpp-cover::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.2) 0%,rgba(0,0,0,.55) 55%,rgba(0,0,0,.85) 100%)}
  .mpp-full.has-cover{background:transparent!important}
  .mpp-full.has-cover .stars{opacity:.25}
  `;
  document.head.appendChild(style);

  const layer = document.createElement('div');
  layer.id = 'mouCoverLayer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);

  const selfCover = () => { try { const s = window.MOU_SELF && window.MOU_SELF(); return s && s.coverUrl ? s : null; } catch (e) { return null; } };
  function apply() {
    const prof = document.getElementById('profile');
    const onProfile = prof && prof.classList.contains('active');
    const s = selfCover();
    if (onProfile && s) {
      layer.style.backgroundImage = "url('" + String(s.coverUrl).replace(/'/g, "%27") + "')";
      layer.style.filter = 'blur(' + (Number(s.coverBlur) || 0) + 'px) brightness(' + (1 - (Number(s.coverDim) || 0) / 100) + ')';
      layer.classList.add('show');
      document.body.classList.add('has-cover');
    } else {
      layer.classList.remove('show');
      document.body.classList.remove('has-cover');
    }
  }
  window.MOU_APPLY_COVER = apply;
  window.addEventListener('mou:page-change', apply);
  window.addEventListener('mou:cover-updated', () => { setTimeout(apply, 60); setTimeout(apply, 900); });
  window.addEventListener('mou:player-auth', () => setTimeout(apply, 500));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) apply(); });
  setTimeout(apply, 700);
})();
