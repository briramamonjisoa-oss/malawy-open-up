const CACHE = 'malawy-v210';

const ASSETS = [
  '/',
  '/index.html',
  '/offline.html',
  '/style.css',
  '/flow-messenger.css',
  '/flow-messenger.js',
  '/app.js',
  '/skeletons.js?v=sk-1',
  '/guild-management.js',
  '/messages-ui.js',
  '/ui-controls.js',
  '/access-forms.js',
  '/signup-wizard.js?v=wizard-2',
  '/members-ui.js?v=members-1',
  '/admin-access.js',
  '/admin-dashboard.js',
  '/navigation-fix.js',
  '/back-navigation.js',
  '/tournaments-ui.js',
  '/battle-royale-scoring.js',
  '/connection-refresh.js',
  '/update-gate.js',
  '/push-notifications.js',
  '/uid-copy.js?v=uid-1',
  '/system-notif.js?v=sys-1',
  '/mute-ui.js?v=mute-1',
  '/admin-reports.js?v=rep-1',
  '/community-feed.js?v=videos-accounts-20261222-1',
  '/stories-presence-ui.js?v=11',
  '/navbar-v2.js?v=meniscus-6-member',
  '/sensi-ui.js?v=sensi-4-multigame',
  '/player-profile-ui.js?v=pp-6-member',
  '/profile-plus.js?v=pp-1',
  '/companion-pets.js?v=cmp-1',
  '/companion/guide-map.js?v=cmp-2-roles',
  '/companion-ui.js?v=cmp-9-roles',
  '/settings-page.js?v=settings-page-20261222-1',
  '/profile-cover.js?v=cover-20261222-1',
  '/overlay-guard.js?v=overlay-guard-20261222-1',
  '/manifest.webmanifest',
  '/icon.svg',
  '/assets/freefire-ranks-hd.webp'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => Promise.allSettled(ASSETS.map(asset => cache.add(asset))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE)
          .map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (
    event.request.method !== 'GET' ||
    new URL(event.request.url).pathname.includes('/.netlify/functions/')
  ) {
    return;
  }
  const path = new URL(event.request.url).pathname;
  if(event.request.mode==='navigate'){
    // Network-first : on charge TOUJOURS la version fraiche quand il y a
    // Internet (l'app l'exige), pour ne jamais rester bloque sur un
    // index.html cache casse. Cache = secours hors-ligne uniquement.
    event.respondWith((async()=>{
      try{
        const fresh=await fetch(event.request);
        if(fresh&&fresh.ok){if(!path.startsWith('/p/')&&!path.startsWith('/post/')){const copy=fresh.clone();caches.open(CACHE).then(cache=>cache.put('/index.html',copy));}return fresh;}
        if(fresh)return fresh;
      }catch(e){}
      const cached=await caches.match('/index.html')||await caches.match(event.request);
      if(cached)return cached;
      const offline=await caches.match('/offline.html');
      return offline||Response.error();
    })());
    return;
  }
  if (['/','/index.html','/app.js','/skeletons.js','/access-forms.js','/signup-wizard.js','/members-ui.js','/admin-access.js','/navigation-fix.js','/back-navigation.js','/access-switch.js','/tournaments-ui.js','/connection-refresh.js','/style.css','/update-gate.js','/app-version.json','/community-feed.js','/stories-presence-ui.js','/navbar-v2.js','/messages-ui.js','/friends-ui.js','/profile-hub.js','/guild-management.js','/flow-messenger.js','/sensi-ui.js','/player-profile-ui.js','/profile-plus.js','/settings-page.js','/profile-cover.js','/overlay-guard.js','/firebase-auth.js','/ui-controls.js','/uid-copy.js','/system-notif.js','/mute-ui.js','/admin-reports.js'].includes(path)) {
    // RÉSEAU D'ABORD quand il y a Internet (l'app l'exige) : les mises à jour apparaissent
    // dès le 1er rechargement. Le cache ne sert que de secours hors-ligne.
    event.respondWith((async()=>{
      try{
        const fresh=await fetch(event.request);
        if(fresh&&fresh.ok){const copy=fresh.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));return fresh;}
        if(fresh)return fresh;
      }catch(e){}
      const cached=await caches.match(event.request,{ignoreSearch:true});
      return cached||Response.error();
    })());
    return;
  }

  event.respondWith(
    caches.match(event.request,{ignoreSearch:true}).then(response =>
      response ||
      fetch(event.request).catch(() => caches.match('/'))
    )
  );
});



// Déconnexion : l'app demande la purge de toute réponse privée mise en cache.
// (Les appels /.netlify/functions/ ne sont déjà pas mis en cache, mais on nettoie par sûreté
//  toute entrée résiduelle pour qu'aucun compte ne voie les données d'un autre.)
self.addEventListener('message', event => {
  if (!event.data || event.data.type !== 'MOU_CLEAR_PRIVATE') return;
  event.waitUntil((async () => {
    const names = await caches.keys();
    for (const name of names) {
      const cache = await caches.open(name);
      const reqs = await cache.keys();
      await Promise.all(reqs.map(req => {
        const u = req.url || '';
        if (u.includes('/.netlify/functions/') || /\/(player-account|friends|messages|notifications|profile-visits|stories|posts)/.test(u)) return cache.delete(req);
        return Promise.resolve(false);
      }));
    }
  })());
});

self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; }
  catch { data = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(data.title || 'HASH', {
    body: data.body || 'Tu as une nouvelle notification.',
    icon: '/icon-192.png', badge: '/icon-192.png', tag: data.tag || 'malawy-notification',
    renotify: false, data: { url: data.url || '/' }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clients) { if ('focus' in client) { await client.navigate(target); return client.focus(); } }
    if (self.clients.openWindow) return self.clients.openWindow(target);
  })());
});
