(() => {
  'use strict';
  const allowed = ['home','community','register','profile','players','messages','matches','ranking','admin'];
  const savedRaw = localStorage.getItem('mou_last_page') || 'home';
  let current = allowed.includes(savedRaw) && (savedRaw !== 'admin' || sessionStorage.getItem('mou_admin_token')) ? savedRaw : 'home';
  const stack = [];
  const pages = () => Array.from(document.querySelectorAll('main .page'));
  // Page réellement active dans le DOM (peut différer de `current` si une autre vue, ex. Tournois, a pris la main).
  function activePageId() { const a = document.querySelector('main .page.active'); return a ? a.id : current; }
  function saveScroll(id) { if (!id) return; try { (window.__mouScroll = window.__mouScroll || {})[id] = window.scrollY || document.documentElement.scrollTop || 0; } catch (_) {} }
  // Le bandeau d'accueil #homeHero vit dans <main> à côté des pages -> on ne le montre que sur l'Accueil.
  function syncHero(id) { const hero = document.getElementById('homeHero'); if (hero) hero.style.display = (id === 'home') ? '' : 'none'; }
  // Restauration SANS animation (le site a scroll-behavior:smooth, c'est ce qui faisait "monter puis redescendre").
  // On réessaie tant que la page n'est pas encore assez haute (contenu en cours de rendu), ~1 s max.
  function restoreScroll(id) {
    const de = document.documentElement, prev = de.style.scrollBehavior, y = (window.__mouScroll && window.__mouScroll[id]) || 0;
    de.style.scrollBehavior = 'auto';
    let tries = 0;
    (function apply() {
      window.scrollTo(0, y); tries++;
      const maxScroll = Math.max(0, (de.scrollHeight || 0) - window.innerHeight);
      if (y > 0 && maxScroll < y && window.scrollY < y - 2 && tries < 24) { setTimeout(apply, 40); }
      else { window.scrollTo(0, y); de.style.scrollBehavior = prev; }
    })();
  }
  function show(id, remember = true) {
    const target = document.getElementById(id);
    if (!target || !target.classList.contains('page')) return;
    const cur = activePageId();
    // Re-toucher l'onglet déjà actif = remonter en haut en douceur (comme Insta/FB).
    if (remember && id === cur) {
      const de = document.documentElement, prev = de.style.scrollBehavior;
      de.style.scrollBehavior = 'smooth'; window.scrollTo(0, 0);
      setTimeout(() => { de.style.scrollBehavior = prev; }, 600);
      (window.__mouScroll = window.__mouScroll || {})[id] = 0;
      current = id; try { localStorage.setItem('mou_last_page', id); } catch (_) {}
      return;
    }
    // Mémorise la position de la page qu'on quitte, pour la retrouver au retour.
    saveScroll(cur);
    if (remember && cur !== id) {
      stack.push(cur);
      history.pushState({ mouNavigationManaged: true, mouPage: id }, '', '#' + id);
    }
    current = id;
    try { localStorage.setItem('mou_last_page', id); } catch (_) {}
    pages().forEach(page => page.classList.toggle('active', page.id === id));
    document.querySelectorAll('[data-tab]').forEach(button => button.classList.toggle('active', button.dataset.tab === id));
    syncHero(id);
    window.dispatchEvent(new CustomEvent('mou:page-change', { detail: { page: id } }));
    restoreScroll(id);
    if (id === 'profile') {
      const login = document.getElementById('playerLoginForm');
      const profile = document.getElementById('playerProfile');
      if (login && profile && !localStorage.getItem('mou_player_token')) { login.hidden = false; profile.hidden = true; }
    }
  }
  window.MOU_SHOW = show;
  document.addEventListener('click', event => {
    const el = event.target instanceof Element ? event.target : event.target.parentElement;
    if (!el) return;
    const tab = el.closest('[data-tab]'), go = el.closest('[data-go]'), back = el.closest('[data-back]');
    if (tab && tab.dataset.tab === 'tournaments') return;
    if (tab || go || back) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (back) {
        if (history.state && !history.state.mouBase && history.length > 1) history.back();
        else show(stack.pop() || 'home', false);
      } else show(tab ? tab.dataset.tab : go.dataset.go);
    }
  }, true);
  window.addEventListener('popstate', event => {
    if (event.state && event.state.mouBase) {
      history.pushState({ mouNavigationManaged: true, mouBackGuard: true, mouPage: current }, '', '#' + current);
      event.stopImmediatePropagation(); return;
    }
    const previous = stack.pop() || (event.state && allowed.includes(event.state.mouPage) ? event.state.mouPage : null) || 'home';
    show(previous, false);
    event.stopImmediatePropagation();
  });
  show(current, false);
})();