'use strict';
const PREFIX = 'ava-underwriting-shell-';
// Deployment staging generates a content revision. Direct source serving is development-only.
try { importScripts('./shell-build.js'); } catch (_) { /* Development fallback. */ }
const stamp = self.AVA_UNDERWRITING_SHELL_REVISION;
const CACHE = PREFIX + (typeof stamp === 'string' && /^[0-9a-f]{40}$/.test(stamp) ? stamp : 'development');
const SHELL = ['./','index.html','manifest.webmanifest','assets/tokens.css','assets/components.css','assets/frontend.css','assets/icon-192.png','assets/icon-512.png','style.css','ui/service.js','ui/assessment.js','ui/results.js','ui/pwa.js','ui/release.js','ui/user-edit.js','ui/admin.js','app.js'];
const allowed = new Set(SHELL.map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL.map(path => new Request(new URL(path, self.registration.scope), {cache:'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('message', event => {
  if (event.data === 'GET_SHELL_VERSION' && event.ports && event.ports[0]) event.ports[0].postMessage(CACHE);
  if (event.data === 'ACTIVATE_PUBLISHED_SHELL') self.skipWaiting();
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url), scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin) return;
  const isAppNavigation = request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === new URL('index.html', scope).pathname);
  const target = isAppNavigation ? new URL('index.html', scope).href : url.href;
  if (!allowed.has(target)) return;
  // Never cache a request or response from GAS; only pre-cached static app assets.
  event.respondWith(caches.open(CACHE).then(cache => cache.match(target)).then(response => response || fetch(request)));
});
