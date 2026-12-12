(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // ---- Paiements Premium (admin) ----
  let premWired = false;
  async function premAction(action, id, reason) {
    const tok = sessionStorage.getItem('mou_admin_token');
    const r = await fetch('/.netlify/functions/premium', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ action, id, reason }) });
    const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Erreur'); return d;
  }
  function premRow(p) {
    return '<div class="item"><div><b>' + (esc(p.pseudo) || esc(p.playerId)) + '</b><small>' + (p.plan === 'year' ? 'Annuel' : 'Mensuel') + ' · ' + esc(p.method) + ' · ' + esc(p.payerNumber) + ' · réf ' + esc(p.reference) + ' · ' + (p.amount || 0) + ' Ar</small></div><div style="display:flex;gap:6px;flex:none"><button type="button" data-prem-ok="' + esc(p.id) + '" class="primary">Valider</button><button type="button" data-prem-no="' + esc(p.id) + '" class="ghost">Refuser</button></div></div>';
  }
  async function loadPremiumPayments(root) {
    const host = $('#adminPremiumList', root || document); if (!host) return;
    const tok = sessionStorage.getItem('mou_admin_token'); if (!tok) { host.innerHTML = '<p class="muted">Connecte-toi en administrateur.</p>'; return; }
    if (!premWired) {
      premWired = true;
      host.addEventListener('click', async e => {
        const ok = e.target.closest('[data-prem-ok]'), no = e.target.closest('[data-prem-no]');
        if (ok) { ok.disabled = true; try { await premAction('validate', ok.dataset.premOk); loadPremiumPayments(root); } catch (err) { ok.disabled = false; alert(err.message); } }
        else if (no) { const reason = prompt('Motif du refus (optionnel) :') || ''; no.disabled = true; try { await premAction('refuse', no.dataset.premNo, reason); loadPremiumPayments(root); } catch (err) { no.disabled = false; alert(err.message); } }
      });
    }
    host.innerHTML = '<p class="muted">Chargement…</p>';
    try {
      const r = await fetch('/.netlify/functions/premium', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ action: 'list', status: 'En attente' }) });
      const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Erreur');
      const items = d.payments || [];
      host.innerHTML = items.length ? items.map(premRow).join('') : '<p class="muted">Aucun paiement en attente.</p>';
    } catch (e) { host.innerHTML = '<p class="muted">' + esc(e.message || 'Erreur') + '</p>'; }
  }
  const definitions = [
    { key: 'requests', icon: '01', title: 'Demandes joueurs', subtitle: 'Valider ou refuser les inscriptions' },
    { key: 'points', icon: '02', title: 'Attribuer des points', subtitle: 'Joueurs et équipes' },
    { key: 'playerStats', icon: '03', title: 'Statistiques des joueurs', subtitle: 'Matchs joués, victoires et défaites' },
    { key: 'matches', icon: '04', title: 'Résultats des matchs', subtitle: 'Ajouter ou modifier les scores classiques' },
    { key: 'battleRoyaleResults', icon: '05', title: 'Résultats Battle Royale', subtitle: 'Maps, Top, kills et classement du tournoi' },
    { key: 'notifications', icon: '06', title: 'Notifications', subtitle: 'Envoyer ou programmer un message' },
    { key: 'tournamentSignups', icon: '07', title: 'Demandes des tournois', subtitle: 'Valider les inscriptions aux compétitions' },
    { key: 'photoConfig', icon: '08', title: 'Configuration des photos', subtitle: 'Paramètres de stockage des photos' },
    { key: 'premiumPayments', icon: '09', title: 'Paiements Premium', subtitle: 'Valider ou refuser les paiements' }
  ];

  function makePanel(element, key, root) {
    if (!element || element.dataset.adminAccordion === '1') return null;
    const definition = definitions.find(item => item.key === key);
    if (!definition) return null;

    const details = document.createElement('details');
    details.className = 'admin-accordion';
    details.dataset.adminPanel = key;

    const summary = document.createElement('summary');
    summary.innerHTML = '<span class="shortcut-icon">' + definition.icon + '</span><span>' + definition.title + '</span>';

    const body = document.createElement('div');
    body.className = 'admin-accordion-body';

    element.dataset.adminAccordion = '1';
    element.parentNode.insertBefore(details, element);
    details.append(summary, body);
    body.append(element);

    if (key === 'requests') {
      const inboxLaunch = $('.admin-inbox-launch', root);
      const inboxPanel = $('#requestsInbox', root);
      if (inboxLaunch) body.append(inboxLaunch);
      if (inboxPanel) body.append(inboxPanel);
      const updateCount = () => {
        const heading = $('#pendingRequestsTitle', root);
        const match = (heading?.textContent || '').match(/\((\d+)\)/);
        let badge = $('.admin-shortcut-count', summary);
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'admin-shortcut-count';
          summary.append(badge);
        }
        badge.textContent = match ? match[1] : '0';
      };
      updateCount();
      const heading = $('#pendingRequestsTitle', root);
      if (heading) new MutationObserver(updateCount).observe(heading, { childList: true, subtree: true, characterData: true });
    }
    return details;
  }

  function setup(root) {
    const toolbar = $('.admin-toolbar', root);
    if (!toolbar) return;

    let grid = $('#adminShortcuts', root);
    if (!grid) {
      grid = document.createElement('div');
      grid.id = 'adminShortcuts';
      grid.className = 'admin-shortcuts';
      toolbar.after(grid);

      definitions.forEach(definition => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'admin-shortcut';
        button.dataset.openAdminPanel = definition.key;
        button.innerHTML =
          '<span class="shortcut-icon">' + definition.icon + '</span>' +
          '<span>' + definition.title + '<small>' + definition.subtitle + '</small></span>';
        button.addEventListener('click', () => {
          if (definition.key === 'tournamentSignups') {
            const tournamentTab = $('[data-tab="tournaments"]');
            if (tournamentTab) tournamentTab.click();
            window.setTimeout(() => {
              const target = document.querySelector('#adminSignups');
              (target || document.querySelector('#tournamentAdmin'))?.scrollIntoView({behavior:'smooth',block:'start'});
            }, 450);
            return;
          }
          const panel = $('[data-admin-panel="' + definition.key + '"]', root);
          if (panel) panel.open = true;
          if (definition.key === 'premiumPayments') loadPremiumPayments(root);
        });
        grid.append(button);
      });
    }

    [...root.querySelectorAll(':scope > .admin-block')].forEach(block => {
      const heading = $('h3', block)?.textContent?.trim() || '';
      let key = '';
      if (heading.startsWith('Demandes en attente')) key = 'requests';
      else if (heading === 'Attribuer des points') key = 'points';
      else if (heading.toLowerCase().includes('statistiques manuelles des joueurs')) key = 'playerStats';
      else if (heading.toLowerCase().startsWith('ajouter / modifier un résultat')) key = 'matches';
      else if (heading.toLowerCase().includes('résultats battle royale')) key = 'battleRoyaleResults';
      else if (heading.toLowerCase().startsWith('configuration des photos')) key = 'photoConfig';
      else if (heading === 'Paiements Premium') key = 'premiumPayments';
      if (key) makePanel(block, key, root);
    });

    const notificationSection = $('#mouNotificationAdmin', root);
    if (notificationSection) makePanel(notificationSection, 'notifications', root);
    installModalBehavior(root);
  }


  function installModalBehavior(root) {
    root.querySelectorAll('.admin-accordion').forEach(panel => {
      if (panel.dataset.modalReady === '1') return;
      panel.dataset.modalReady = '1';
      const placeholder = document.createComment('admin-panel-position');
      panel.parentNode.insertBefore(placeholder, panel);

      panel.addEventListener('toggle', () => {
        if (panel.open) {
          document.querySelectorAll('.admin-accordion[open]').forEach(other => {
            if (other !== panel) other.open = false;
          });
          if (!panel.dataset.inModal) {
            document.body.appendChild(panel);
            panel.dataset.inModal = '1';
          }
          let backdrop = document.querySelector('.admin-modal-backdrop');
          if (!backdrop) {
            backdrop = document.createElement('button');
            backdrop.type = 'button';
            backdrop.className = 'admin-modal-backdrop';
            backdrop.setAttribute('aria-label', 'Fermer le panneau');
            document.body.appendChild(backdrop);
            backdrop.addEventListener('click', () => {
              document.querySelectorAll('.admin-accordion[open]').forEach(item => { item.open = false; });
            });
          }
          document.body.classList.add('admin-modal-active');
          panel.scrollTop = 0;
        } else {
          if (panel.dataset.inModal) {
            if (placeholder.parentNode) placeholder.parentNode.insertBefore(panel, placeholder.nextSibling);
            delete panel.dataset.inModal;
          }
          if (!document.querySelector('.admin-accordion[open]')) {
            document.querySelector('.admin-modal-backdrop')?.remove();
            document.body.classList.remove('admin-modal-active');
          }
        }
      });
    });
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      document.querySelectorAll('.admin-accordion[open]').forEach(panel => { panel.open = false; });
    }
  });

  function init() {
    const root = $('#adminContent');
    if (!root) return;
    const observer = new MutationObserver(() => setup(root));
    observer.observe(root, { childList: true, subtree: true });
    setup(root);
    installModalBehavior(root);
    window.addEventListener('mou:admin-auth', () => { setup(root); installModalBehavior(root); loadPremiumPayments(root); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();