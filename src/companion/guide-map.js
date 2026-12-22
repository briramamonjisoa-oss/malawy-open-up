// CARTE DE L'APPLI — catalogue des fonctions que le COMPAGNON HASH sait montrer.
// Source unique : le client l'utilise (window.MOU_GUIDE_MAP) ET la future IA côté serveur
// (module.exports). Si une fonction change de place, il suffit de modifier ce fichier.
//
// Chaque entrée :
//   id       : identifiant stable
//   title    : libellé « Je veux… »
//   keywords : mots-clés de recherche (FR + quelques mots malgaches)
//   page     : onglet à ouvrir avant de guider (home|community|messages|profile|players|ranking|register|members) ou null
//   roles    : à qui la fonction s'adresse : ['player'] | ['member'] | ['both'].
//              Le compagnon ne guide/suggère JAMAIS un Membre vers une fonction Joueur.
//   steps    : étapes ; chaque étape = { sel: sélecteur CSS de l'élément à montrer,
//              say: phrase du compagnon, open?: sélecteur à cliquer d'abord (menu ⋮, etc.) }
(function () {
  const GUIDE_MAP = [
    { id: 'publish', title: 'Publier une photo, une vidéo ou un texte', keywords: ['publier', 'poster', 'publication', 'photo', 'video', 'vidéo', 'texte', 'partager', 'zara', 'sary'], page: 'community', roles: ['both'],
      steps: [{ sel: '#feedOpenComposer', say: 'Pour <b>publier</b>, touche ici ✨ Tu peux mettre du texte, des photos ou une vidéo.' }] },
    { id: 'story', title: 'Créer une story (24 h)', keywords: ['story', 'statut', '24h', 'moment', 'sary'], page: 'community', roles: ['both'],
      steps: [{ sel: '#mouAddStory', say: 'Touche <b>Ma story</b> pour partager un moment 📸 Il disparaît après 24 h.' }] },
    { id: 'react', title: 'Aimer une publication', keywords: ['aimer', 'jaime', 'jadore', 'reagir', 'réagir', 'like', 'coeur', 'cœur'], page: 'community', roles: ['both'],
      steps: [{ sel: '[data-react]', say: 'Touche le <b>cœur</b> pour aimer une publication ❤️' }] },
    { id: 'comment', title: 'Commenter une publication', keywords: ['commenter', 'commentaire', 'repondre', 'répondre', 'avis'], page: 'community', roles: ['both'],
      steps: [{ sel: '[data-comments]', say: 'Touche la <b>bulle</b> pour écrire un commentaire 💬' }] },
    { id: 'share-post', title: 'Partager / envoyer une publication', keywords: ['partager', 'envoyer', 'lien', 'zara'], page: 'community', roles: ['both'],
      steps: [{ sel: '[data-share]', say: 'Touche l’<b>avion</b> pour partager cette publication ✈️' }] },
    { id: 'post-menu', title: 'Modifier, supprimer ou envoyer ma publication', keywords: ['modifier', 'supprimer', 'envoyer a un ami', 'options', 'publication', 'editer'], page: 'community', roles: ['both'],
      steps: [{ sel: '[data-postmenu]', say: 'Touche les <b>trois points ⋮</b> : Modifier, Supprimer ou Envoyer à un ami.' }] },
    { id: 'videos', title: 'Regarder les vidéos (plein écran)', keywords: ['video', 'vidéo', 'videos', 'vidéos', 'tiktok', 'regarder', 'fil'], page: null, roles: ['member'],
      steps: [{ sel: '[data-nav-action="videos"]', say: 'Touche <b>Vidéos</b> pour regarder le fil vidéo en plein écran 🎬' }] },
    { id: 'members', title: 'Trouver des membres', keywords: ['membres', 'rencontrer', 'rencontre', 'ville', 'interets', 'intérêts', 'namana'], page: 'members', roles: ['member'],
      steps: [{ sel: '#membersSearch', say: 'Cherche des membres par <b>pseudo, ville ou intérêt</b> 🔍' }] },
    { id: 'copy-uid', title: 'Copier mon UID Free Fire', keywords: ['uid', 'identifiant', 'copier', 'id', 'numero'], page: 'profile', roles: ['player'],
      steps: [{ sel: '.mou-copy-btn[data-copy-from="#profileUid"]', say: 'Touche <b>Copier</b> pour copier ton UID 📋' }] },
    { id: 'change-photo', title: 'Changer ma photo de profil', keywords: ['photo', 'profil', 'avatar', 'image', 'sary'], page: 'profile', roles: ['both'],
      steps: [
        { sel: '#profilePhoto', say: 'Choisis une image ici 📸' },
        { sel: '#saveProfilePhoto', say: 'Puis touche <b>Enregistrer ma photo</b> ✅' }] },
    { id: 'change-name', title: 'Changer mon pseudo', keywords: ['pseudo', 'nom', 'renommer', 'changer de nom', 'anarana'], page: 'profile', roles: ['both'],
      steps: [
        { sel: '#settingsToggle', say: 'Ouvre les paramètres <b>⚙️</b>' },
        { sel: '#setNameBtn', open: '#settingsToggle', say: 'Touche <b>Nom / pseudo</b> (1 fois toutes les 2 semaines) ✏️' }] },
    { id: 'profile-color', title: 'Changer la couleur de mon profil', keywords: ['couleur', 'personnaliser', 'theme', 'thème', 'loko'], page: 'profile', roles: ['both'],
      steps: [
        { sel: '#mplFab', say: 'Touche le bouton <b>+</b> de ton profil ✨' },
        { sel: '[data-mpl-color]', open: '#mplFab', say: 'Choisis <b>Couleur</b> 🎨' },
        { sel: '[data-mpl-swatches]', say: 'Puis touche la teinte que tu préfères !' }] },
    { id: 'grid-layout', title: 'Changer la disposition (Grille 1/2/3)', keywords: ['grille', 'disposition', 'affichage', 'publications', 'colonnes'], page: 'profile', roles: ['both'],
      steps: [
        { sel: '[data-pg-menu]', say: 'Touche <b>⋮</b> au-dessus de tes publications.' },
        { sel: '[data-pg-set="grid3"]', open: '[data-pg-menu]', say: 'Choisis <b>Grille 1, 2 ou 3</b> 📐' }] },
    { id: 'sensi', title: 'Trouver mon Sensi (Free Fire, Fortnite, PUBG)', keywords: ['sensi', 'sensibilite', 'sensibilité', 'reglages', 'réglages', 'visee', 'visée', 'lalao', 'fortnite', 'pubg'], page: 'profile', roles: ['player'],
      steps: [
        { sel: '#settingsToggle', say: 'Ouvre les paramètres <b>⚙️</b>' },
        { sel: '#setSensiBtn', open: '#settingsToggle', say: 'Touche <b>Trouver mon Sensi</b> pour tes réglages 🎯' }] },
    { id: 'my-views', title: 'Voir qui a visité mon profil', keywords: ['vues', 'visiteurs', 'qui a vu', 'profil', 'visites'], page: 'profile', roles: ['both'],
      steps: [{ sel: '#mplEye', say: 'Touche l’<b>œil 👁</b> pour voir qui a visité ton profil.' }] },
    { id: 'friends', title: 'Voir mes amis', keywords: ['amis', 'ami', 'namana', 'reseau', 'réseau', 'liste'], page: 'profile', roles: ['both'],
      steps: [{ sel: '[data-friend-view="friends"]', say: 'Voici tes <b>amis</b> 👥' }] },
    { id: 'search-player', title: 'Rechercher un joueur', keywords: ['rechercher', 'chercher', 'trouver', 'joueur', 'namana', 'uid'], page: 'profile', roles: ['both'],
      steps: [
        { sel: '[data-friend-view="search"]', say: 'Touche <b>Rechercher</b>.' },
        { sel: '#mouFriendSearch', open: '[data-friend-view="search"]', say: 'Tape un pseudo ou un UID ici 🔍' }] },
    { id: 'requests', title: 'Voir mes demandes d’ami', keywords: ['demandes', 'demande', 'invitation', 'accepter', 'namana'], page: 'profile', roles: ['both'],
      steps: [{ sel: '[data-friend-view="requests"]', say: 'Les <b>demandes d’amis</b> reçues sont ici 🤝' }] },
    { id: 'blocked', title: 'Gérer les comptes bloqués', keywords: ['bloquer', 'debloquer', 'débloquer', 'bloque', 'bloqué'], page: 'profile', roles: ['both'],
      steps: [{ sel: '#mouBlockedBtn', say: 'Gère les <b>comptes bloqués</b> ici 🚫' }] },
    { id: 'presence', title: 'Masquer ma présence en ligne', keywords: ['en ligne', 'presence', 'présence', 'masquer', 'statut'], page: 'profile', roles: ['both'],
      steps: [{ sel: '#mouHidePresence', say: 'Coche pour <b>masquer ta présence</b> en ligne 👻' }] },
    { id: 'messages', title: 'Envoyer un message privé', keywords: ['messages', 'message', 'hafatra', 'prive', 'privé', 'discussion', 'ecrire'], page: 'messages', roles: ['both'],
      steps: [{ sel: '#mouMessageContacts', say: 'Choisis un ami pour discuter en <b>privé</b> ✉️' }] },
    { id: 'settings', title: 'Ouvrir les paramètres', keywords: ['parametres', 'paramètres', 'reglages', 'réglages', 'options'], page: 'profile', roles: ['both'],
      steps: [{ sel: '#settingsToggle', say: 'Touche <b>⚙️</b> pour ouvrir les paramètres.' }] },
    { id: 'companion-settings', title: 'Choisir et régler mon compagnon', keywords: ['compagnon', 'animal', 'maki', 'biby', 'reglage compagnon'], page: 'profile', roles: ['both'],
      steps: [
        { sel: '#settingsToggle', say: 'Ouvre les paramètres <b>⚙️</b>' },
        { sel: '#setCompanionBtn', open: '#settingsToggle', say: 'Touche <b>Mon compagnon</b> pour le choisir et le régler 🐾' }] },
    { id: 'theme', title: 'Passer en mode clair ou sombre', keywords: ['mode sombre', 'mode clair', 'theme', 'thème', 'nuit', 'jour'], page: 'profile', roles: ['both'],
      steps: [
        { sel: '#settingsToggle', say: 'Ouvre les paramètres <b>⚙️</b>' },
        { sel: '#themeToggle', open: '#settingsToggle', say: 'Touche ici pour <b>clair / sombre</b> 🌙☀️' }] },
    { id: 'change-pin', title: 'Changer mon code PIN (ancien compte)', keywords: ['pin', 'code', 'securite', 'sécurité'], page: 'profile', roles: ['player'],
      steps: [
        { sel: '#settingsToggle', say: 'Ouvre les paramètres <b>⚙️</b>' },
        { sel: '#pinResetWrap', open: '#settingsToggle', say: 'Change ton <b>code PIN</b> ici 🔐' }] },
    { id: 'notifications', title: 'Régler mes notifications', keywords: ['notifications', 'alertes', 'preferences', 'préférences', 'sons'], page: 'profile', roles: ['both'],
      steps: [
        { sel: '#settingsToggle', say: 'Ouvre les paramètres <b>⚙️</b>' },
        { sel: '[data-notif-settings]', open: '#settingsToggle', say: 'Règle tes <b>notifications</b> ici 🔔' }] },
    { id: 'ranking', title: 'Voir le classement', keywords: ['classement', 'rang', 'top', 'meilleurs', 'podium'], page: 'ranking', roles: ['player'],
      steps: [{ sel: '#rankingList', say: 'Voici le <b>classement</b> des joueurs 🏆' }] },
    { id: 'companion', title: 'Ouvrir mon compagnon', keywords: ['compagnon', 'animal', 'maki', 'guide', 'assistant', 'biby'], page: 'profile', roles: ['both'],
      steps: [{ sel: '[data-companion-open]', say: 'Choisis et règle ton <b>compagnon</b> ici 🐾' }] }
  ];

  if (typeof window !== 'undefined') window.MOU_GUIDE_MAP = GUIDE_MAP;
  if (typeof module !== 'undefined' && module.exports) module.exports = GUIDE_MAP;
})();
