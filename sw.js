









const SITE = (() => { try { return new URL(self.registration.scope).pathname; } catch (e) { return '/'; } })();
const CACHE = 'ha-shell-v2:' + SITE;

const FALLBACK = 'ha-index-fallback';
const CFG_FALLBACK = 'ha-family-config-fallback';   








const SW_FETCH = { cache: 'no-cache' };
function swKeep(key, fresh) {
  const copy = fresh.clone();   
  return caches.open(CACHE).then(async (c) => {
    const tag = fresh.headers && fresh.headers.get ? fresh.headers.get('ETag') : null;
    const old = tag ? await c.match(key) : null;
    if (old && old.headers && old.headers.get && old.headers.get('ETag') === tag) {   
      try { if (copy.body && copy.body.cancel) copy.body.cancel(); } catch (e) {}
      return;
    }
    return c.put(key, copy);
  }).catch(() => {});   
}


self.addEventListener('install', (e) => {
  
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    await self.clients.claim();               
    const keys = await caches.keys();          
    await Promise.all(keys.filter(k => k !== CACHE && /^ha-shell-v\d+:/.test(k) && k.slice(k.indexOf(':') + 1) === SITE).map(k => caches.delete(k)));
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  
  const isDoc = req.mode === 'navigate' || (req.method === 'GET' && req.destination === 'document');
  
  
  const isCfg = req.method === 'GET' && /\/family-config\.js$/.test(new URL(req.url).pathname);
  if (isCfg) {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req, SW_FETCH);
        if (fresh && fresh.ok) swKeep(CFG_FALLBACK, fresh);
        return fresh;
      } catch (err) {
        const cached = await caches.open(CACHE).then(c => c.match(CFG_FALLBACK));
        return cached || Response.error();
      }
    })());
    return;
  }
  
  
  
  const lazyM = req.method === 'GET' && /\/(duty|classes|games|env|geo|geoflags|house|us|us_pics_1|us_pics_2|bookset|draw|guest|sitter|meds|raceboard|la_unit|setup|fullhouse|health|acttime|numcheck)\.js$/.exec(new URL(req.url).pathname);   
  if (lazyM) {
    const key = 'ha-lazy-' + lazyM[1];
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req, SW_FETCH);
        if (fresh && fresh.ok) swKeep(key, fresh);
        return fresh;
      } catch (err) {
        const cached = await caches.open(CACHE).then(c => c.match(key));
        return cached || Response.error();
      }
    })());
    return;
  }
  if (!isDoc || /\/practice\.html/.test(req.url)) return; 
  e.respondWith((async () => {
    try {
      
      const fresh = await fetch(req, SW_FETCH);
      swKeep(FALLBACK, fresh);                  
      return fresh;
    } catch (err) {
      const cached = await caches.open(CACHE).then(c => c.match(FALLBACK));
      return cached || Response.error();        
    }
  })());
});
