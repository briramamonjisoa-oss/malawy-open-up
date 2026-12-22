(() => {
  'use strict';
  if (window.__MOU_BACK_LAYERS__) return;
  window.__MOU_BACK_LAYERS__ = true;

  const openLayers = new Map();
  const ignoredClose = new Set();
  let syncingUiClose = false;
  let sequence = 0;

  function visible(el) {
    if (!el || el.hidden || el.getAttribute('aria-hidden') === 'true') return false;
    const style = getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
  }

  function collectLayers() {
    const layers = [];
    const add = (id, el, close) => {
      if (!el || !visible(el) || layers.some(x => x.id === id)) return;
      layers.push({ id, el, close, z: Number.parseInt(getComputedStyle(el).zIndex, 10) || 0 });
    };

    const chatShell = document.querySelector('#messages .mou-messages-shell');
    const chat = document.getElementById('mouChatActive');
    if ((document.body.classList.contains('mou-chat-fullscreen') || chatShell?.classList.contains('chat-open')) && chat && !chat.hidden) {
      add('chat', chat, () => document.getElementById('mouChatBack')?.click());
    }

    const profile = document.getElementById('mouProfileModal');
    add('profile-modal', profile, () => document.getElementById('mouProfileClose')?.click());

    const publicPlayer = document.getElementById('publicPlayerModal');
    add('public-player', publicPlayer, () => publicPlayer?.querySelector('.public-player-close')?.click());

    const sender = document.getElementById('mouSenderProfileModal');
    add('sender-profile', sender, () => sender?.querySelector('.close')?.click());

    const feed = document.getElementById('feedComposer');
    add('feed-composer', feed, () => feed?.querySelector('[data-close]')?.click());

    // Overlays personnalises Hash : profil joueur, menus ..., commentaires.
    // On les ferme avec la bonne action (le handler generique cliquerait le
    // premier bouton, ex. "Modifier", au lieu de fermer).
    // Lecteur plein écran (vignettes profil) : fermé APRÈS le panneau de
    // commentaires (ajouté avant lui = priorité plus basse).
    const pvReader = document.querySelector('.mou-pv-reader.open');
    add('mou-pv-reader', pvReader, () => { if (window.MOU_PV_CLOSE) window.MOU_PV_CLOSE(); else pvReader?.querySelector('.mou-pv-close')?.click(); });
    const ctxMenu = document.querySelector('.mou-post-menu-bd');
    add('mou-ctx-menu', ctxMenu, () => ctxMenu && ctxMenu.remove());
    const ppComments = document.querySelector('.mou-comments-backdrop');
    add('mou-comments', ppComments, () => ppComments && ppComments.remove());
    const ppStory = document.querySelector('.mpp-storyview.show');
    add('mpp-story', ppStory, () => document.querySelector('.mpp-storyview')?.classList.remove('show'));
    const ppViews = document.querySelector('.mpp-vsheet.show');
    add('mpp-views', ppViews, () => { document.querySelector('.mpp-vsheet')?.classList.remove('show'); document.querySelector('.mpp-vsheet-bd')?.classList.remove('show'); });
    const ppPrev = document.querySelector('.mpp-pv.show');
    add('mpp-preview', ppPrev, () => { document.querySelector('.mpp-pv')?.classList.remove('show'); document.querySelector('.mpp-pv-backdrop')?.classList.remove('show'); });
    const ppFull = document.querySelector('.mpp-full.show');
    add('mpp-full', ppFull, () => ppFull?.querySelector('[data-mpp-close]')?.click());
    // Visionneuse photo plein écran (lightbox) — ouverte au-dessus de tout, à
    // fermer en premier avec le bouton retour Android (ex. photos des messages).
    const photoOpen = document.body.classList.contains('mou-photo-view-open');
    add('mou-photo', photoOpen ? document.body : null, () => document.querySelector('.mou-photo-close')?.click());

    // Panneau du compagnon (crème/premium) : le retour le ferme.
    const cmpOv = document.querySelector('.mou-cmp-ov');
    add('mou-companion', cmpOv, () => { const x = cmpOv && cmpOv.querySelector('.mou-cmp-x'); if (x) x.click(); else if (cmpOv) cmpOv.remove(); });

    // Fenêtre SYSTÈME dorée (empilée) : le retour ferme UNE bulle.
    const sysWrap = document.querySelector('.sysn-wrap.show');
    const lastSys = sysWrap ? [...sysWrap.querySelectorAll('.sysn')].pop() : null;
    add('mou-system', lastSys, () => { const x = lastSys && lastSys.querySelector('.sysn-x'); if (x) x.click(); });

    // Fenêtre d'ajout d'e-mail (migration ancien compte UID+PIN).
    const addEmail = document.getElementById('mouAddEmailOverlay');
    add('mou-addemail', addEmail, () => document.getElementById('mouAddEmailLater')?.click());

    // Assistant d'inscription : le retour recule d'une étape (ou ferme à la 1re étape).
    if (window.MOU_SIGNUP_ACTIVE) {
      const sw = document.getElementById('mouSignupWizard');
      add('mou-signup', sw, () => { if (window.MOU_SIGNUP_STEP_BACK) window.MOU_SIGNUP_STEP_BACK(); });
    }

    // Lecteur de sensi (overlay plein écran) : fermé par son bouton ×.
    const sensiOv = document.querySelector('.mou-sensi-overlay.show');
    add('mou-sensi', sensiOv, () => sensiOv?.querySelector('[data-close]')?.click());

    // Page Paramètres plein écran : une sous-page revient d'abord à la liste, puis la page se ferme.
    // (MOU_SETTINGS_BACK gère lui-même les deux niveaux.)
    if (window.MOU_SETTINGS_ACTIVE) {
      const sp = document.getElementById('mouSettingsPage');
      add('mou-settings', sp, () => { if (window.MOU_SETTINGS_BACK) window.MOU_SETTINGS_BACK(); });
    }

    document.querySelectorAll('[role="dialog"][aria-modal="true"]').forEach(dialog => {
      if (dialog.closest('#mouSignupWizard,#mouAddEmailOverlay,.mou-sensi-overlay')) return;
      if (dialog.closest('.mou-post-menu-bd,.mou-comments-backdrop,.mpp-vsheet,.mpp-pv,.mpp-full,.mpp-storyview')) return;
      const root = dialog.closest('#mouProfileModal,#publicPlayerModal,#mouSenderProfileModal,#feedComposer,.public-player-overlay,.mou-sender-profile-modal') || dialog;
      if (root === profile || root === publicPlayer || root === sender || root === feed) return;
      if (!root.dataset.mouBackLayerId) root.dataset.mouBackLayerId = 'dialog-' + (++sequence);
      add(root.dataset.mouBackLayerId, root, () => {
        const close = root.querySelector('[data-close],.close,[aria-label*="Fermer" i],[aria-label*="Close" i],button');
        if (close) close.click();
        else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
    });

    document.querySelectorAll('.admin-accordion[open][data-in-modal="1"],body>.admin-accordion[open]').forEach(el => {
      if (!el.dataset.mouBackLayerId) el.dataset.mouBackLayerId = 'admin-panel-' + (++sequence);
      add(el.dataset.mouBackLayerId, el, () => {
        el.open = false;
        document.body.classList.remove('admin-modal-active');
      });
    });

    return layers.sort((a, b) => a.z - b.z);
  }

  function scan() {
    const current = collectLayers();
    const currentIds = new Set(current.map(layer => layer.id));

    for (const layer of current) {
      if (!openLayers.has(layer.id)) {
        openLayers.set(layer.id, layer);
        history.pushState({ ...(history.state || {}), mouOverlay: true, mouOverlayId: layer.id }, '', location.href);
      } else {
        openLayers.set(layer.id, layer);
      }
    }

    for (const id of [...openLayers.keys()]) {
      if (currentIds.has(id)) continue;
      openLayers.delete(id);
      if (ignoredClose.delete(id)) continue;
      if (history.state?.mouOverlayId === id) {
        syncingUiClose = true;
        history.back();
      }
    }
  }

  let homeQuitAt = 0;
  function quitToast() {
    let t = document.getElementById('mouQuitToast');
    if (!t) {
      t = document.createElement('div'); t.id = 'mouQuitToast';
      t.style.cssText = 'position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483640;background:rgba(8,8,8,.92);border:1px solid rgba(226,202,145,.5);color:#e2ca91;font:700 13px Inter,Arial,sans-serif;padding:11px 18px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.5);opacity:0;transition:opacity .2s;pointer-events:none';
      document.body.appendChild(t);
    }
    t.textContent = 'Appuie encore pour quitter';
    t.style.opacity = '1';
    clearTimeout(quitToast._t); quitToast._t = setTimeout(() => { t.style.opacity = '0'; }, 2000);
  }

  window.addEventListener('popstate', event => {
    if (syncingUiClose) {
      syncingUiClose = false;
      event.stopImmediatePropagation();
      return;
    }
    const layers = collectLayers();
    const top = layers[layers.length - 1];
    if (!top) {
      // Aucun overlay ouvert : sur l'Accueil, 1er retour = « Appuie encore pour quitter »,
      // 2e appui dans les 2 s = on laisse le retour se faire (fermeture de l'app en WebView).
      const activeId = (document.querySelector('main .page.active') || {}).id || 'home';
      if (activeId === 'home') {
        if (Date.now() - homeQuitAt < 2000) { homeQuitAt = 0; return; }
        homeQuitAt = Date.now();
        history.pushState({ ...(history.state || {}), mouHomeGuard: 1 }, '', location.href);
        quitToast();
        event.stopImmediatePropagation();
      }
      return;
    }

    ignoredClose.add(top.id);
    try { top.close(); }
    catch (error) { console.warn('MALAWY back navigation:', error); }
    event.stopImmediatePropagation();
  }, true);

  const start = () => {
    scan();
    const observer = new MutationObserver(scan);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['hidden', 'class', 'style', 'aria-hidden', 'open']
    });
    window.addEventListener('mou:page-change', scan);
  };

  // Déconnexion : purge la pile d'overlays et réarme le garde d'historique pour que le
  // retour Android ne rouvre jamais l'app connectée (reste sur l'écran de connexion).
  window.MOU_RESET_BACK = function () {
    try {
      openLayers.clear();
      ignoredClose.clear();
      homeQuitAt = 0;
      history.replaceState({ mouPage: 'home', mouBase: true }, '', '#home');
      history.pushState({ mouPage: 'home', mouBackGuard: true, mouNavigationManaged: true }, '', '#home');
    } catch (e) { /* no-op */ }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();