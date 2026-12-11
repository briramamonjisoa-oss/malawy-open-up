// HASH — copie de l'UID Free Fire (bouton « Copier » + repli).
// Le menu long-press et la sélection sont bloqués dans l'APK : on fournit donc
// un bouton explicite. Gère data-copy="<valeur>" OU data-copy-from="#selector".
(() => {
  'use strict';
  function feedback(btn, ok) {
    const original = btn.dataset.label || btn.textContent;
    btn.dataset.label = original;
    btn.textContent = ok ? 'Copié ✓' : 'Réessaie';
    btn.classList.toggle('is-copied', ok);
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.textContent = original; btn.classList.remove('is-copied'); }, 1500);
  }
  async function copy(text, btn) {
    text = String(text || '').replace(/[^0-9A-Za-z]/g, '').trim();
    if (!text) return;
    try {
      if (window.MalawyAndroid && typeof window.MalawyAndroid.copyToClipboard === 'function') {
        window.MalawyAndroid.copyToClipboard(text); feedback(btn, true); return;
      }
    } catch (e) {}
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text); feedback(btn, true); return;
      }
    } catch (e) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.className = 'selectable';
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy'); document.body.removeChild(ta); feedback(btn, ok);
    } catch (e) { feedback(btn, false); }
  }
  function resolve(btn) {
    if (btn.dataset.copy) return btn.dataset.copy;
    if (btn.dataset.copyFrom) {
      const el = document.querySelector(btn.dataset.copyFrom);
      if (el) { const m = (el.textContent || '').match(/[0-9]{4,}/); return m ? m[0] : (el.textContent || ''); }
    }
    return '';
  }
  document.addEventListener('click', e => {
    const btn = e.target.closest('.mou-copy-btn');
    if (!btn) return;
    e.preventDefault(); e.stopPropagation();
    copy(resolve(btn), btn);
  });
  const st = document.createElement('style');
  st.textContent = '.mou-copy-btn{display:inline-flex;align-items:center;gap:4px;margin-left:8px;padding:3px 11px;border:1px solid rgba(216,193,138,.4);border-radius:999px;background:rgba(216,193,138,.1);color:#e4cd94;font:600 11px/1.1 inherit;cursor:pointer;vertical-align:middle;-webkit-user-select:none;user-select:none}.mou-copy-btn:active{transform:scale(.96)}.mou-copy-btn.is-copied{background:rgba(216,193,138,.3);border-color:rgba(216,193,138,.7);color:#fff}';
  document.head.appendChild(st);
})();
