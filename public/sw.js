// Hält die App-Hülle und Champion-Bilder bereit, damit alles auch ohne Internet öffnet. Private Daten liegen nie hier.
const HUELLE = 'huelle-1', BILDER = 'bilder-1';
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(HUELLE), a = await fetch('./', { cache: 'no-store' }), html = await a.clone().text();
  await c.put('./', a);
  const teile = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
  await Promise.all([...new Set([...teile, './daten/champions.json'])].map((u) => c.add(u).catch(() => {})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== HUELLE && k !== BILDER) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  // Das Handy-Cockpit braucht immer den neuesten Stand und darf die gemerkte Startseite der App nicht ersetzen.
  if (/\/cockpit\//.test(u.pathname)) return;
  // Die Warzone-Seite liegt nur mit unter derselben Adresse und darf die gemerkte Startseite der App nicht ersetzen.
  if (/\/warzone\//.test(u.pathname)) return;
  // Die Vorschau hat ihren eigenen Helfer.
  if (r.method !== 'GET' || (u.pathname.includes('/vorschau/') && !self.registration.scope.endsWith('/vorschau/'))) return;
  if (u.host === 'ddragon.leagueoflegends.com') e.respondWith((async () => {
    const c = await caches.open(BILDER), da = await c.match(u.href);
    if (da) return da;
    const a = await fetch(u.href, { mode: 'cors', credentials: 'omit' });
    if (a.ok) c.put(u.href, a.clone()).then(async () => { const k = await c.keys(); if (k.length > 500) await c.delete(k[0]); });
    return a;
  })());
  else if (u.origin === location.origin) e.respondWith((async () => {
    const c = await caches.open(HUELLE), seite = r.mode === 'navigate', schluessel = seite ? './' : r;
    if (!seite && u.pathname.includes('/assets/')) { const da = await c.match(r); if (da) return da; }
    try { const a = await (seite ? fetch(u.href, { cache: 'no-cache', signal: AbortSignal.timeout(4000) }) : fetch(r, { signal: AbortSignal.timeout(15000) })); if (a.ok) c.put(schluessel, a.clone()); return a; }
    catch { return (await c.match(schluessel)) ?? Response.error(); }
  })());
});
