// COMPAGNON HASH — données des 6 compagnons (dessins SVG repris des maquettes design/).
// Expose window.MOU_PETS (tableau) + window.MOU_PET_SVG(id, size). Pas d'IA : chaque
// compagnon a sa personnalité et ses propres phrases, piochées par catégorie.
(function () {
  if (window.MOU_PETS) return;

  // --- Sprite SVG injecté une seule fois (ids préfixés pour éviter les collisions) ---
  const SPRITE = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="mou-pet-maki" viewBox="0 0 120 120">
  <path d="M86 92c14 2 22-8 20-22-1-9-8-14-14-12" fill="none" stroke="#2b2b2b" stroke-width="9" stroke-linecap="round"/>
  <path d="M86 92c14 2 22-8 20-22-1-9-8-14-14-12" fill="none" stroke="#f2f2f2" stroke-width="9" stroke-linecap="round" stroke-dasharray="6 7"/>
  <ellipse cx="58" cy="88" rx="24" ry="20" fill="#9ea3a8"/>
  <ellipse cx="58" cy="92" rx="14" ry="12" fill="#e9e9e9"/>
  <path d="M30 34 22 16 40 26Z" fill="#8b9095"/><path d="M86 34 94 16 76 26Z" fill="#8b9095"/>
  <circle cx="58" cy="50" r="30" fill="#a7acb1"/>
  <path d="M58 34c-16 0-26 10-26 22 0 12 11 18 26 18s26-6 26-18c0-12-10-22-26-22Z" fill="#f4f4f4"/>
  <ellipse cx="46" cy="50" rx="11" ry="12" fill="#2b2b2b"/><ellipse cx="70" cy="50" rx="11" ry="12" fill="#2b2b2b"/>
  <circle cx="46" cy="50" r="7" fill="#f39a1e"/><circle cx="70" cy="50" r="7" fill="#f39a1e"/>
  <circle cx="46" cy="50" r="3.5" fill="#111"/><circle cx="70" cy="50" r="3.5" fill="#111"/>
  <circle cx="44" cy="48" r="1.6" fill="#fff"/><circle cx="68" cy="48" r="1.6" fill="#fff"/>
  <path d="M53 63h10l-5 5Z" fill="#222"/>
  <path d="M54 70q4 3 8 0" fill="none" stroke="#555" stroke-width="1.6" stroke-linecap="round"/>
  <circle cx="38" cy="62" r="3.5" fill="#f2b8c6" opacity=".6"/><circle cx="78" cy="62" r="3.5" fill="#f2b8c6" opacity=".6"/>
</symbol>
<symbol id="mou-pet-cameleon" viewBox="0 0 120 120">
  <path d="M78 84c16 0 22 10 16 18-5 6-14 4-14-3 0-5 6-6 7-2" fill="none" stroke="#3fae5a" stroke-width="7" stroke-linecap="round"/>
  <ellipse cx="58" cy="76" rx="32" ry="22" fill="#4cc46a"/>
  <path d="M34 66q24-14 50 0" fill="none" stroke="#2f9a4a" stroke-width="4" stroke-linecap="round"/>
  <path d="M30 60c-8-4-12-14-6-22 8-10 30-10 40 0 6 6 4 16-4 20" fill="#56d277"/>
  <path d="M24 46q-8-4-6-10" fill="none" stroke="#3fae5a" stroke-width="4" stroke-linecap="round"/>
  <circle cx="46" cy="46" r="13" fill="#7fe39a"/><circle cx="46" cy="46" r="8" fill="#fff"/>
  <circle cx="49" cy="46" r="4.5" fill="#1a1a1a"/><circle cx="50.5" cy="44.5" r="1.5" fill="#fff"/>
  <path d="M26 58q6 4 12 1" fill="none" stroke="#1f6b33" stroke-width="2" stroke-linecap="round"/>
  <circle cx="68" cy="78" r="4" fill="#f4d35e"/><circle cx="56" cy="84" r="3" fill="#f4d35e"/><circle cx="80" cy="74" r="2.5" fill="#f4d35e"/>
  <path d="M44 96v8M70 96v8" stroke="#3fae5a" stroke-width="6" stroke-linecap="round"/>
</symbol>
<symbol id="mou-pet-tortue" viewBox="0 0 120 120">
  <ellipse cx="60" cy="96" rx="40" ry="6" fill="#000" opacity=".25"/>
  <path d="M26 92h12v8H26zM82 92h12v8H82z" fill="#b7955a"/>
  <path d="M12 90c0-30 18-50 44-50s44 20 44 50Z" fill="#3a2a17"/>
  <g fill="#f3c74a">
    <path d="M60 46l4 12-4 6-4-6Z"/><path d="M38 56l10 8-1 7-7-3Z"/><path d="M82 56l-10 8 1 7 7-3Z"/>
    <path d="M30 80l12-2 4 6-10 4Z"/><path d="M90 80l-12-2-4 6 10 4Z"/><path d="M60 70l6 8-6 6-6-6Z"/>
  </g>
  <path d="M16 90h88" stroke="#2a1d10" stroke-width="4"/>
  <path d="M92 84q6-6 10-12" stroke="#c8a868" stroke-width="10" stroke-linecap="round"/>
  <circle cx="104" cy="66" r="13" fill="#d4b373"/>
  <circle cx="108" cy="63" r="3.2" fill="#1a1a1a"/><circle cx="109" cy="62" r="1.1" fill="#fff"/>
  <path d="M109 71q-3 2.5-7 .5" fill="none" stroke="#6b5530" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="99" cy="70" r="2.6" fill="#f2b8c6" opacity=".6"/>
</symbol>
<symbol id="mou-pet-zebu" viewBox="0 0 120 120">
  <path d="M30 34c-12-2-18-12-14-20 6 4 10 10 20 12M90 34c12-2 18-12 14-20-6 4-10 10-20 12" fill="#efe6d2" stroke="#cfc3a6" stroke-width="1.5"/>
  <path d="M38 22q22-14 44 0q4 14-22 18q-26-4-22-18Z" fill="#8a5a36"/>
  <ellipse cx="60" cy="58" rx="30" ry="30" fill="#a46b42"/>
  <ellipse cx="30" cy="54" rx="10" ry="6" fill="#8a5a36" transform="rotate(-25 30 54)"/>
  <ellipse cx="90" cy="54" rx="10" ry="6" fill="#8a5a36" transform="rotate(25 90 54)"/>
  <ellipse cx="60" cy="78" rx="20" ry="14" fill="#e8c9a6"/>
  <ellipse cx="53" cy="79" rx="3" ry="4" fill="#5a3a22"/><ellipse cx="67" cy="79" rx="3" ry="4" fill="#5a3a22"/>
  <circle cx="47" cy="54" r="6" fill="#1a1a1a"/><circle cx="73" cy="54" r="6" fill="#1a1a1a"/>
  <circle cx="48.5" cy="52" r="2" fill="#fff"/><circle cx="74.5" cy="52" r="2" fill="#fff"/>
  <circle cx="40" cy="66" r="4" fill="#f2b8c6" opacity=".55"/><circle cx="80" cy="66" r="4" fill="#f2b8c6" opacity=".55"/>
  <path d="M48 102q12 6 24 0" stroke="#e2ca91" stroke-width="4" fill="none" stroke-linecap="round"/>
  <circle cx="60" cy="106" r="4" fill="#e2ca91"/>
</symbol>
<symbol id="mou-pet-ayeaye" viewBox="0 0 120 120">
  <ellipse cx="28" cy="40" rx="20" ry="24" fill="#3a3530" transform="rotate(-20 28 40)"/>
  <ellipse cx="92" cy="40" rx="20" ry="24" fill="#3a3530" transform="rotate(20 92 40)"/>
  <ellipse cx="28" cy="42" rx="12" ry="15" fill="#c99a8a" transform="rotate(-20 28 42)"/>
  <ellipse cx="92" cy="42" rx="12" ry="15" fill="#c99a8a" transform="rotate(20 92 42)"/>
  <ellipse cx="60" cy="94" rx="22" ry="16" fill="#4a443d"/>
  <circle cx="60" cy="62" r="28" fill="#5a534b"/>
  <path d="M44 40q16-10 32 0" stroke="#7a7268" stroke-width="3" fill="none"/>
  <circle cx="48" cy="60" r="11" fill="#f6d34a"/><circle cx="72" cy="60" r="11" fill="#f6d34a"/>
  <circle cx="48" cy="61" r="6" fill="#1a1a1a"/><circle cx="72" cy="61" r="6" fill="#1a1a1a"/>
  <circle cx="46" cy="58" r="2.2" fill="#fff"/><circle cx="70" cy="58" r="2.2" fill="#fff"/>
  <ellipse cx="60" cy="76" rx="9" ry="7" fill="#e9dccf"/><path d="M57 74h6l-3 3Z" fill="#c26a7a"/>
  <path d="M86 92q14-4 16-20" stroke="#4a443d" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M101 73l1-8" stroke="#4a443d" stroke-width="2" stroke-linecap="round"/>
</symbol>
<symbol id="mou-pet-fossa" viewBox="0 0 120 120">
  <path d="M86 90c18 0 26-8 24-22" fill="none" stroke="#c9972e" stroke-width="8" stroke-linecap="round"/>
  <ellipse cx="58" cy="88" rx="28" ry="16" fill="#d6a640"/>
  <path d="M34 34l-4-16 16 10ZM82 34l4-16-16 10Z" fill="#c9972e"/>
  <path d="M58 26c-18 0-30 12-30 28 0 14 12 24 30 24s30-10 30-24c0-16-12-28-30-28Z" fill="#e8bd55"/>
  <ellipse cx="58" cy="64" rx="16" ry="11" fill="#f7e2a8"/>
  <path d="M44 50q4-5 9 0M63 50q4-5 9 0" fill="none" stroke="#3a2a10" stroke-width="3" stroke-linecap="round"/>
  <path d="M54 60h8l-4 4Z" fill="#3a2a10"/>
  <path d="M58 64v4M58 68q-4 3-7 1M58 68q4 3 7 1" fill="none" stroke="#3a2a10" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M40 22l6-8 6 6 6-9 6 9 6-6 6 8-4 6H44Z" fill="#fff1b8" stroke="#c9972e" stroke-width="1.5"/>
  <circle cx="88" cy="40" r="2" fill="#fff6d2"/><circle cx="26" cy="72" r="1.6" fill="#fff6d2"/>
</symbol>
</defs></svg>`;

  // --- Les 6 compagnons ---
  // accent = teinte chaude de la bulle (jamais noir/or système). price en Ariary.
  const PETS = [
    {
      id: 'maki', name: 'Maki', tier: 'free', accent: '#c9893f',
      desc: 'Joyeux et curieux. Le compagnon par défaut.', personality: 'enthousiaste',
      lines: {
        greet: ['Coucou, c’est Maki ! 🐒 Prêt pour l’arène ?', 'Hey ! Content de te voir 👋'],
        idle: ['Tu veux que je te montre un truc cool ? Touche-moi 👆', 'Il se passe toujours un truc ici 👀', 'Dis, tu as vu les nouveaux joueurs ?'],
        night: ['Il est tard, hein ? 🌙 Repose-toi bien !'],
        morning: ['Bonjour ! ☀️ Belle journée pour grimper au classement.'],
        unread: ['Tu as {n} message(s) non lus 👀', 'Psst… {n} message(s) t’attendent !'],
        requests: ['{n} demande(s) d’ami en attente 🤝', 'On dirait que tu es populaire : {n} demande(s) !'],
        tournamentSoon: ['Ton tournoi approche, prépare-toi ! 🎮'],
        birthday: ['C’est l’anniversaire de {name} aujourd’hui 🎂'],
        noPhoto: ['Tu n’as pas encore de photo de profil 📸 On en met une ?'],
        tip: ['Astuce : touche-moi et dis-moi ce que tu cherches 😉']
      }
    },
    {
      id: 'cameleon', name: 'Caméléon', tier: 'free', accent: '#4cae62',
      desc: 'Calme, change de couleur selon ton humeur.', personality: 'posé',
      lines: {
        greet: ['Je m’adapte à toi… 🦎 Salut !', 'Tout en douceur. Je suis là si besoin.'],
        idle: ['Je peux te guider, tranquillement.', 'Prends ton temps, je t’observe 🙂', 'Besoin d’un coup de main ? Touche-moi.'],
        night: ['Il fait nuit 🌙 pense à dormir bientôt.'],
        morning: ['Doux matin ☀️ on avance à ton rythme.'],
        unread: ['{n} message(s) non lus, quand tu veux.', 'Psst… {n} message(s) t’attendent.'],
        requests: ['{n} demande(s) d’ami à regarder, tranquille.'],
        tournamentSoon: ['Un tournoi approche. Respire, tu es prêt.'],
        birthday: ['Petit rappel : {name} fête son anniversaire 🎂'],
        noPhoto: ['Une photo de profil donnerait des couleurs à ton compte 📸'],
        tip: ['Je peux te montrer une fonction. Touche-moi.']
      }
    },
    {
      id: 'tortue', name: 'Tortue radiée', tier: 'free', accent: '#b98a39',
      desc: 'Patiente et sage, parfaite pour le mode simple.', personality: 'sage',
      lines: {
        greet: ['Doucement mais sûrement 🐢 Bonjour.', 'La patience gagne la course. Salut !'],
        idle: ['Rien ne presse. Je reste près de toi.', 'Un pas après l’autre 🙂', 'Touche-moi pour un petit conseil.'],
        night: ['La nuit, on se repose 🌙 À demain.'],
        morning: ['Bonjour ☀️ Chaque jour un petit progrès.'],
        unread: ['Tu as {n} message(s), prends ton temps.'],
        requests: ['{n} demande(s) d’ami t’attendent sagement.'],
        tournamentSoon: ['Un tournoi arrive. Prépare-toi calmement.'],
        birthday: ['Aujourd’hui, {name} fête son anniversaire 🎂'],
        noPhoto: ['Ajoute une photo de profil quand tu veux 📸'],
        tip: ['Besoin d’aide ? Touche-moi, je te guide.']
      }
    },
    {
      id: 'zebu', name: 'Zébu', tier: 'prem', accent: '#a46b42', price: { month: 5000, year: 50000 },
      desc: 'Fort et fier, avec sa clochette dorée.', personality: 'énergique',
      lines: {
        greet: ['On fonce, champion ! 🐂', 'Prêt à tout casser aujourd’hui 💪'],
        idle: ['Allez, on bouge ! Touche-moi 💪', 'La force, c’est la régularité 🔥', 'Montre-leur qui est le patron !'],
        night: ['Même les champions dorment 🌙 repose-toi.'],
        morning: ['Debout champion ! ☀️ Grosse journée.'],
        unread: ['{n} message(s) ! Réponds vite 💪'],
        requests: ['{n} demande(s) d’ami, agrandis ton équipe !'],
        tournamentSoon: ['Ton tournoi commence bientôt ! 🏆 Prépare-toi !'],
        birthday: ['C’est l’anniv de {name} 🎂 souhaite-lui !'],
        noPhoto: ['Un champion a une photo de profil ! 📸'],
        tip: ['Dis-moi ce que tu veux, je t’y emmène 💨']
      }
    },
    {
      id: 'ayeaye', name: 'Aye-aye', tier: 'prem', accent: '#7a6f63', price: { month: 5000, year: 50000 },
      desc: 'Mystérieux, veille la nuit avec toi.', personality: 'mystérieux',
      lines: {
        greet: ['Je vois tout… 👁 Bienvenue.', 'La nuit me va bien. Salut.'],
        idle: ['Je veille, même quand tu ne regardes pas 👁', 'Un secret ? Touche-moi…', 'Je connais chaque recoin de l’app.'],
        night: ['La nuit est à nous 🌙 je veille sur toi.'],
        morning: ['Déjà le matin ? ☀️ Je ne dors jamais vraiment.'],
        unread: ['Je vois {n} message(s) non lus 👁'],
        requests: ['{n} âme(s) veulent devenir ton ami… 👁'],
        tournamentSoon: ['Un tournoi se prépare dans l’ombre… 🏆'],
        birthday: ['Je n’oublie rien : {name} fête son anniversaire 🎂'],
        noPhoto: ['Ton visage reste caché… ajoute une photo 📸'],
        tip: ['Demande-moi, je connais le chemin.']
      }
    },
    {
      id: 'fossa', name: 'Fossa doré', tier: 'lock', accent: '#c9972e',
      unlock: 'first_win_top1',
      desc: 'À débloquer : gagne ton 1er tournoi.', personality: 'royal',
      lines: {
        greet: ['Le roi est là 👑', 'On règne sur l’arène aujourd’hui.'],
        idle: ['Les autres te regardent… 👑', 'Un champion n’attend pas. Touche-moi.', 'Montre ta couronne !'],
        night: ['Même les rois se reposent 🌙'],
        morning: ['Lève-toi, champion couronné ☀️👑'],
        unread: ['{n} message(s) pour la légende que tu es 👑'],
        requests: ['{n} demande(s) : ton royaume s’agrandit.'],
        tournamentSoon: ['Un tournoi ? Va chercher le Top 1 🏆'],
        birthday: ['{name} fête son anniversaire aujourd’hui 🎂'],
        noPhoto: ['Un roi montre son visage 📸 ajoute une photo.'],
        tip: ['Ordonne, et je te guide 👑']
      }
    }
  ];

  function ensureSprite() {
    if (document.getElementById('mouPetSprite')) return;
    const wrap = document.createElement('div');
    wrap.id = 'mouPetSprite';
    wrap.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    wrap.innerHTML = SPRITE;
    document.body.appendChild(wrap);
  }
  if (document.body) ensureSprite(); else document.addEventListener('DOMContentLoaded', ensureSprite);

  window.MOU_PETS = PETS;
  window.MOU_PET_BY_ID = id => PETS.find(p => p.id === id) || PETS[0];
  window.MOU_PET_SVG = (id, size) => {
    const s = size || 54;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 120 120" aria-hidden="true"><use href="#mou-pet-' + id + '"/></svg>';
  };
})();
