// Cache se turant kholo, internet ho to peeche se naya version le lo
var CACHE = 'dukaan-pro-v9';
var SHELL = ['./manifest.json', './voice-agent.js', './icon-192.png', './icon-512.png'];
var SDK = ['app', 'auth', 'firestore'].map(function(n) { return 'https://www.gstatic.com/firebasejs/10.12.2/firebase-' + n + '-compat.js'; });

self.addEventListener('install', function(e) {
  e.waitUntil(caches.open(CACHE).then(function(c) {
    var page = fetch('./', { cache: 'reload' }).then(function(r) {
      if (!r.ok) throw new Error('page');
      return Promise.all([c.put('./', r.clone()), c.put('./index.html', r)]);
    });
    var sdk = SDK.map(function(u) {
      return fetch(u, { mode: 'no-cors' }).then(function(r) { return c.put(u, r); }).catch(function() {});
    });
    return Promise.all([page, c.addAll(SHELL.map(function(u) { return new Request(u, { cache: 'reload' }); }))].concat(sdk));
  }).then(function() { return self.skipWaiting(); }));
});

self.addEventListener('activate', function(e) {
  e.waitUntil(caches.keys().then(function(keys) {
    return Promise.all(keys.filter(function(k) { return k !== CACHE && k.indexOf('dukaan-pro-') === 0; }).map(function(k) { return caches.delete(k); }));
  }).then(function() { return self.clients.claim(); }));
});

self.addEventListener('fetch', function(e) {
  var req = e.request, url = new URL(req.url);
  var mine = url.origin === self.location.origin && url.pathname.indexOf('/__') !== 0 && url.pathname.indexOf('/.well-known') !== 0;
  if (req.method !== 'GET' || (!mine && SDK.indexOf(req.url) === -1)) return;
  var key = (mine && req.mode === 'navigate') ? './' : req;
  var fresh = fetch(req).then(function(res) {
    if (!(res.ok || res.type === 'opaque') || res.redirected) return res;
    var copy = res.clone();
    return caches.open(CACHE).then(function(c) { return c.put(key, copy); }).then(function() { return res; });
  });
  e.waitUntil(fresh.catch(function() {}));
  e.respondWith(caches.match(key).then(function(hit) { return hit || fresh; }));
});
