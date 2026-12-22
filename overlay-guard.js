// HASH — garde anti-superposition.
// Dès qu'un panneau / overlay est ouvert (Paramètres, compagnon, sensi, lecteur,
// commentaires, modales, lightbox…), on marque body.mou-overlay-open : le compagnon flottant
// et le(s) bouton(s) flottant(s) sont masqués pour ne JAMAIS passer au-dessus d'un panneau,
// d'un titre, d'un champ ou d'un menu ouvert. Un seul bouton flottant par écran.
(() => {
  'use strict';
  if (window.__MOU_OVERLAY_GUARD__) return;
  window.__MOU_OVERLAY_GUARD__ = true;

  const style = document.createElement('style');
  style.id = 'mouOverlayGuardStyle';
  style.textContent = `
  /* Compagnon + bulle : masqués quand un panneau/overlay est ouvert (jamais sur un titre/menu). */
  body.mou-overlay-open #mouCmpPet,
  body.mou-overlay-open #mouCmpBubble,
  body.mou-overlay-open .mou-cmp-skip,
  body.mou-panel-open #mouCmpPet,
  body.mou-panel-open #mouCmpBubble{opacity:0!important;visibility:hidden!important;pointer-events:none!important}
  /* Boutons flottants (+ communauté / + profil) : un seul visible par écran, jamais au-dessus
     d'un panneau ou d'une page qui n'est pas la leur. */
  body.mou-overlay-open .mpl-fab,
  body.mou-overlay-open .feed-floating,
  body.mou-panel-open .mpl-fab,
  body.mou-panel-open .feed-floating{opacity:0!important;visibility:hidden!important;pointer-events:none!important}
  .mpl-fab,.feed-floating{transition:opacity .2s}
  /* Clairance de la navbar du bas sur les pages à défilement propre. */
  #profile.page{padding-bottom:calc(96px + env(safe-area-inset-bottom))}
  /* Cible tactile minimale (≥40px) du bouton Paramètres (☰). */
  #settingsToggle.settings-toggle{min-width:40px;min-height:40px}
  `;
  document.head.appendChild(style);

  // Sélecteurs signalant un panneau/overlay ouvert.
  const OPEN = [
    '.mset-ov.open', '.msw-ov.open', '.mou-cmp-ov', '.sysn-wrap.show', '.mou-sensi-overlay.show',
    '.mou-comments-backdrop', '.mou-post-menu-bd', '.mpp-full.show', '.mpp-storyview.show',
    '.mpp-vsheet.show', '.mpp-pv.show', '.mou-pv-reader.open', '.mpl-sheet.show',
    '#mouPhotoLightbox.is-open', '#feedComposer:not([hidden])', '#publicPlayerModal:not([hidden])',
    '#requestsInbox:not([hidden])', '#mouAddEmailOverlay'
  ].join(',');
  const BODY_FLAGS = ['mou-photo-view-open', 'mou-chat-fullscreen', 'mou-panel-open'];

  let raf = 0;
  function evaluate() {
    raf = 0;
    let open = false;
    try { open = !!document.querySelector(OPEN); } catch (e) {}
    if (!open) open = BODY_FLAGS.some(c => document.body.classList.contains(c));
    document.body.classList.toggle('mou-overlay-open', open);
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(evaluate); };

  const obs = new MutationObserver(schedule);
  obs.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'style', 'aria-hidden'] });
  window.addEventListener('mou:page-change', schedule);
  schedule();
})();
