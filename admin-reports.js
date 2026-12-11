// HASH — signalements de commentaires dans le tableau de bord admin.
(() => {
  'use strict';
  const API = location.origin + '/.netlify/functions/community-feed';
  const token = () => sessionStorage.getItem('mou_admin_token') || '';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  async function post(body) { await fetch(API, { method: 'POST', headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  async function render() {
    if (!token()) return;
    const host = document.getElementById('adminContent'); if (!host) return;
    let box = document.getElementById('adminReports');
    if (!box) { box = document.createElement('section'); box.id = 'adminReports'; box.style.marginTop = '18px'; host.appendChild(box); }
    let reports = [];
    try { const r = await fetch(API + '?reports=1', { headers: { Authorization: 'Bearer ' + token() }, cache: 'no-store' }); const d = await r.json(); reports = d.reports || []; } catch (e) { return; }
    box.innerHTML = '<h3>SIGNALEMENTS (' + reports.length + ')</h3>' + (reports.length ? reports.map(r => '<div class="item"><div><b>' + esc(r.author || 'Joueur') + '</b><small>“' + esc((r.text || '').slice(0, 160)) + '”</small><small>Signalé par ' + esc(r.reporter || '?') + '</small></div><div class="item-actions"><button class="danger" data-rdel="' + esc(r.commentId) + '" data-rid="' + esc(r.id) + '">Supprimer le commentaire</button><button class="secondary" data-rig="' + esc(r.id) + '">Ignorer</button></div></div>').join('') : '<p class="muted">Aucun signalement.</p>');
  }
  document.addEventListener('click', async e => {
    const d = e.target.closest('[data-rdel]'), g = e.target.closest('[data-rig]');
    if (d) { try { await post({ action: 'deleteComment', commentId: d.dataset.rdel }); await post({ action: 'resolve-report', reportId: d.dataset.rid }); render(); } catch (x) {} }
    else if (g) { try { await post({ action: 'resolve-report', reportId: g.dataset.rig }); render(); } catch (x) {} }
  });
  window.addEventListener('mou:admin-auth', () => setTimeout(render, 300));
  window.MOU_RENDER_REPORTS = render;
  if (sessionStorage.getItem('mou_admin_token')) setTimeout(render, 900);
})();
