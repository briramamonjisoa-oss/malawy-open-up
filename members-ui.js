// HASH — onglet « Membres » (comptes account_type='member') : recherche par pseudo,
// ville ou centre d'intérêt. Réutilise l'annuaire chargé par app.js (window.MOU_PLAYERS)
// et l'ouverture de profil public existante (attribut data-public-player géré par app.js).
(() => {
  'use strict';
  if (window.__MOU_MEMBERS_UI__) return;
  window.__MOU_MEMBERS_UI__ = true;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const list = () => $('#membersList');
  const countEl = () => $('#membersCount');
  const searchEl = () => $('#membersSearch');

  function members() {
    const all = (window.MOU_PLAYERS && window.MOU_PLAYERS()) || [];
    return all.filter(p => p && p.accountType === 'member');
  }

  function matches(m, q) {
    if (!q) return true;
    const hay = [m.pseudo, m.city, m.firstName, m.lastName, ...(m.interests || [])].join(' ').toLowerCase();
    return hay.includes(q);
  }

  function row(m) {
    const bits = [];
    if (m.city) bits.push(esc(m.city));
    if (m.interests && m.interests.length) bits.push(esc(m.interests.slice(0, 3).join(' · ')));
    const sub = bits.join(' — ') || 'Membre HASH';
    const av = m.photo ? '<img src="' + esc(m.photo) + '" alt="">' : esc(String(m.pseudo || '?').slice(0, 1).toUpperCase());
    return '<button type="button" class="item mou-member-row" data-public-player="' + esc(m.pseudo) + '" aria-label="Voir le profil de ' + esc(m.pseudo) + '">' +
      '<span class="player-avatar" aria-hidden="true">' + av + '</span>' +
      '<span class="mou-member-meta"><b>' + esc(m.pseudo) + '</b><small>' + sub + '</small></span></button>';
  }

  function render() {
    const host = list(); if (!host) return;
    const q = (searchEl() && searchEl().value || '').trim().toLowerCase();
    const all = members();
    const shown = all.filter(m => matches(m, q));
    if (countEl()) {
      countEl().textContent = all.length
        ? (q ? shown.length + ' membre(s) trouvé(s)' : all.length + ' membre(s)')
        : 'Aucun membre pour l\'instant.';
    }
    host.innerHTML = shown.length
      ? shown.map(row).join('')
      : (all.length ? '<p class="muted">Aucun membre ne correspond à ta recherche.</p>' : '<p class="muted">Les nouveaux membres apparaîtront ici.</p>');
  }

  function style() {
    if (document.getElementById('mouMembersStyle')) return;
    const s = document.createElement('style'); s.id = 'mouMembersStyle';
    s.textContent = '#membersList{display:flex;flex-direction:column;gap:10px}.mou-member-row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;cursor:pointer}.mou-member-row .player-avatar{width:46px;height:46px;min-width:46px;overflow:hidden}.mou-member-row .player-avatar img{width:100%;height:100%;object-fit:cover}.mou-member-meta{min-width:0}.mou-member-meta b{display:block;color:#f0dfb4}.mou-member-meta small{color:#9d957f}';
    document.head.appendChild(s);
  }

  function boot() {
    style();
    const se = searchEl();
    if (se && !se.dataset.bound) { se.dataset.bound = '1'; se.addEventListener('input', render); }
    render();
    // Re-rend quand l'annuaire se remplit (app.js charge les joueurs de façon asynchrone).
    let tries = 0;
    const timer = setInterval(() => { tries++; if (members().length || tries > 20) { render(); if (members().length || tries > 20) clearInterval(timer); } }, 500);
  }

  // Rendu quand la page Membres s'affiche (navigation) + au démarrage.
  window.addEventListener('mou:page-change', e => { if ((e.detail && e.detail.page) === 'members' || $('#members.page.active')) boot(); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-tab="members"],[data-nav-action]'); if (b && (b.dataset.tab === 'members')) setTimeout(boot, 60); }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 400), { once: true });
  else setTimeout(boot, 400);
})();
