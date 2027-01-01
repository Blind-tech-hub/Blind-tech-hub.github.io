/* Blind Tech Hub service worker.

   What it is for: a page you have already opened should still open when the
   connection drops, and the stylesheet, scripts and icons should come from the
   phone instead of the network.

   What it deliberately does not do: it never caches the visitor counter, the
   Google sign-in or anything else on another domain, and it never stores
   anything about the person using the site. */

var VERSION = 'bth-v2';
var SHELL = [
  '/style.css',
  '/site.js',
  '/auth.js',
  '/manifest.json',
  '/brand/bth-logo.svg',
  '/brand/icon-192.png',
  '/brand/icon-512.png'
];

var OFFLINE = '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>No connection - Blind Tech Hub</title></head><body>' +
  '<main id="main"><h1>No connection</h1>' +
  '<p>This page has not been opened before, so it is not on this phone yet. ' +
  'Pages you have already visited still open without a connection.</p>' +
  '<p><a href="/">Try the home page</a></p></main></body></html>';

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSION).then(function (cache) {
      return Promise.all(SHELL.map(function (url) {
        return cache.add(new Request(url, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== VERSION) return caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function timedFetch(request, ms) {
  return new Promise(function (resolve, reject) {
    var timer = setTimeout(function () { reject(new Error('timeout')); }, ms);
    fetch(request).then(function (response) {
      clearTimeout(timer);
      resolve(response);
    }).catch(function (error) {
      clearTimeout(timer);
      reject(error);
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* Pages: the network first, so a page is never stale, with the copy on the
     phone as the fallback when the connection is slow or gone. */
  if (request.mode === 'navigate') {
    event.respondWith(
      timedFetch(request, 4000).then(function (response) {
        var copy = response.clone();
        caches.open(VERSION).then(function (cache) { cache.put(request, copy); });
        return response;
      }).catch(function () {
        return caches.match(request).then(function (hit) {
          if (hit) return hit;
          return caches.match('/').then(function (home) {
            return home || new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
          });
        });
      })
    );
    return;
  }

  /* Scripts, styles and data: the network first, so a fix is never held back
     by a copy on the phone, with the stored copy as the fallback. */
  if (/\.(js|css|json)$/.test(url.pathname)) {
    event.respondWith(
      timedFetch(request, 4000).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(VERSION).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () {
        return caches.match(request).then(function (hit) {
          return hit || Response.error();
        });
      })
    );
    return;
  }

  /* Pictures and icons: the copy on the phone first, refreshed in the
     background for next time. */
  event.respondWith(
    caches.match(request).then(function (hit) {
      if (hit) {
        fetch(request).then(function (response) {
          if (response && response.ok) {
            caches.open(VERSION).then(function (cache) { cache.put(request, response); });
          }
        }).catch(function () {});
        return hit;
      }
      return fetch(request).then(function (response) {
        if (response && response.ok && url.pathname.match(/\.(png|svg|ico|woff2?)$/)) {
          var copy = response.clone();
          caches.open(VERSION).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      });
    })
  );
});
