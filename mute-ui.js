// HASH — sourdine par conversation (privée + groupe de guilde).
// Bouton 🔔/🔕 dans l'en-tête du chat ; menu 1 h / 8 h / 24 h / Toujours / Réactiver.
// Découplé de messages-ui via window.MOU_CURRENT_CHAT + window.MOU_SELF.
(() => {
  'use strict';
  const API = '/.netlify/functions/notifications';
  const token = () => localStorage.getItem('mou_player_token') || '';
  const auth = j => Object.assign({ Authorization: 'Bearer ' + token() }, j ? { 'Content-Type': 'application/json' } : {});
  let btn, menu, mutedSet = new Set();

  function convKey() {
    const c = window.MOU_CURRENT_CHAT; if (!c) return '';
    if (c.groupId) return 'group:' + c.groupId;
    const me = (window.MOU_SELF && window.MOU_SELF()) || null, self = me && me.id;
    return (self && c.id) ? [self, c.id].sort().join('_') : '';
  }
  async function refreshState() {
    try { const d = await fetch(API + '?settings=1', { headers: auth(), cache: 'no-store' }).then(r => r.json()); mutedSet = new Set((d.mutes || []).map(m => m.conversationKey)); } catch (e) {}
    paint();
  }
  function paint() {
    if (!btn) return;
    const key = convKey();
    if (!key) { btn.hidden = true; return; }
    btn.hidden = false;
    const muted = mutedSet.has(key);
    btn.innerHTML = muted
      ? '<svg viewBox="0 0 24 24" style="width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M18 8a6 6 0 0 0-9-5.2M6 8c0 7-3 9-3 9h13.5M13.7 21a2 2 0 0 1-3.4 0M3 3l18 18"/></svg>'
      : '<svg viewBox="0 0 24 24" style="width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
    btn.setAttribute('aria-label', muted ? 'Réactiver les notifications' : 'Mettre en sourdine');
  }
  async function apply(duration) {
    const key = convKey(); if (!key) return;
    try {
      if (duration === 'off') { await fetch(API, { method: 'POST', headers: auth(true), body: JSON.stringify({ action: 'unmute', conversationKey: key }) }); mutedSet.delete(key); }
      else { await fetch(API, { method: 'POST', headers: auth(true), body: JSON.stringify({ action: 'mute', conversationKey: key, duration }) }); mutedSet.add(key); }
    } catch (e) {}
    paint();
  }
  function openMenu() {
    closeMenu();
    const key = convKey(); if (!key) return;
    const muted = mutedSet.has(key);
    menu = document.createElement('div'); menu.className = 'mou-mute-menu';
    const items = muted ? [['Réactiver', 'off']] : [['1 heure', '1h'], ['8 heures', '8h'], ['24 heures', '24h'], ['Toujours', 'always']];
    menu.innerHTML = '<div class="mou-mute-mt">NOTIFICATIONS</div>' + items.map(i => '<button type="button" data-d="' + i[1] + '">' + i[0] + '</button>').join('');
    document.body.appendChild(menu);
    const r = btn.getBoundingClientRect();
    menu.style.top = (r.bottom + 6) + 'px'; menu.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
    menu.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b) { apply(b.dataset.d); closeMenu(); } });
  }
  function closeMenu() { if (menu) { menu.remove(); menu = null; } }
  document.addEventListener('click', e => { if (menu && !menu.contains(e.target) && e.target !== btn) closeMenu(); });

  function mount() {
    const header = document.querySelector('#mouChatActive .mou-chat-header');
    const nameEl = document.getElementById('mouChatName');
    if (!header || !nameEl || document.getElementById('mouMuteBtn')) return;
    const style = document.createElement('style');
    style.textContent = '#mouMuteBtn{margin-left:auto;flex:0 0 auto;width:38px;height:38px;border-radius:50%;border:1px solid rgba(216,193,138,.3);background:rgba(216,193,138,.08);color:#e2ca91;font-size:17px;cursor:pointer}.mou-mute-menu{position:fixed;z-index:2147483640;min-width:160px;padding:6px;border:1px solid rgba(226,202,145,.35);border-radius:14px;background:#15130c;box-shadow:0 12px 30px rgba(0,0,0,.6)}.mou-mute-mt{font-size:10px;letter-spacing:.12em;color:#928875;padding:6px 10px}.mou-mute-menu button{display:block;width:100%;padding:9px 10px;border:0;background:transparent;color:#f3ead4;border-radius:9px;cursor:pointer;font-size:13px;text-align:left}.mou-mute-menu button:hover{background:rgba(226,202,145,.1)}';
    document.head.appendChild(style);
    btn = document.createElement('button'); btn.type = 'button'; btn.id = 'mouMuteBtn'; btn.innerHTML = '<svg viewBox="0 0 24 24" style="width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>'; btn.hidden = true;
    btn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (menu) closeMenu(); else openMenu(); });
    header.appendChild(btn);
    // Rafraîchit l'état quand on change de conversation (le nom du chat change).
    const obs = new MutationObserver(() => { closeMenu(); refreshState(); });
    obs.observe(nameEl, { childList: true, characterData: true, subtree: true });
    refreshState();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mount, 400), { once: true });
  else setTimeout(mount, 400);
})();
