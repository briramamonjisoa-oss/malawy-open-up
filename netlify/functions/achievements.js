// HASH — moteur de succès (débloqués une seule fois par joueur).
// unlock() insère en D1 (unique par joueur+clé) et, si c'est nouveau, met en file
// une notification 'achievement:<key>' (fenêtre SYSTÈME + push, selon prefs du joueur).
const db = require('../../src/db/index.js');
const { queuePlayerEventNotification } = require('./notifications');

const DEFS = {
  welcome:          { title: 'Succès débloqué', message: '🏆 Bienvenue sur HASH ! Ton compte est créé.' },
  first_post:       { title: 'Succès débloqué', message: '🏆 Première publication partagée avec la communauté !' },
  first_friend:     { title: 'Succès débloqué', message: '🏆 Premier ami ajouté. Ton réseau grandit !' },
  social_10:        { title: 'Succès débloqué', message: '🏆 Papillon social : 10 amis !' },
  likes_100:        { title: 'Succès débloqué', message: '🏆 100 ❤ reçus au total. Tu cartonnes !' },
  first_tournament: { title: 'Succès débloqué', message: '🏆 Première inscription à un tournoi. Bonne chance !' },
  first_win_top1:   { title: 'Succès débloqué', message: '🏆 Premier Top 1 en tournoi. Légende !' },
  guild_member:     { title: 'Succès débloqué', message: "🏆 Membre d'une guilde. Esprit d'équipe !" }
};

async function unlock(playerId, key) {
  const id = String(playerId || '');
  if (!id || !DEFS[key]) return false;
  let fresh = false;
  try { fresh = await db.addAchievement(id, key); } catch (e) { return false; }
  if (!fresh) return false;
  try { await queuePlayerEventNotification(id, DEFS[key].title, DEFS[key].message, '/#profile', 'achievement:' + key + ':' + id); } catch (e) {}
  return true;
}

module.exports = { unlock, DEFS };
