'use strict';
(() => {
  if (!('serviceWorker' in navigator)) return;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded || !navigator.serviceWorker.controller) return;
    reloaded = true;
    // A newly installed worker also claims an uncontrolled first visit; only
    // reload an already-controlled client when its active shell is replaced.
    if (wasControlled) location.reload();
  });
  const wasControlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'}).then(registration => {
    const check = () => registration.update().catch(() => {});
    window.addEventListener('focus', check);
    window.setInterval(check, 60 * 60 * 1000);
  }).catch(() => {});
})();
