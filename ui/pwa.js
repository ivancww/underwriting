'use strict';
(() => {
  if (!('serviceWorker' in navigator)) return;
  let reloaded = false, delayed = false;
  window.addEventListener('ava-underwriting-update-start', () => { reloaded = true; });
  function activate() {
    if (reloaded || !navigator.serviceWorker.controller) return;
    if (document.documentElement.dataset.avaUserEditDirty === 'true' || document.documentElement.dataset.avaAssessmentDirty === 'true') { delayed = true; return; }
    reloaded = true;
    // A newly installed worker also claims an uncontrolled first visit; only
    // reload an already-controlled client when its active shell is replaced.
    if (!wasControlled) return;
    const channel = new MessageChannel();
    channel.port1.onmessage = event => {
      const version = event.data;
      if (typeof version !== 'string' || !version.startsWith('ava-underwriting-shell-')) return;
      try {
        const key = 'ava-underwriting-last-shell-reload';
        if (sessionStorage.getItem(key) === version) return;
        sessionStorage.setItem(key, version);
      } catch (_) { return; } // Avoid an unbounded reload when storage is unavailable.
      location.reload();
    };
    navigator.serviceWorker.controller.postMessage('GET_SHELL_VERSION', [channel.port2]);
  }
  navigator.serviceWorker.addEventListener('controllerchange', activate);
  window.addEventListener('ava-underwriting-user-editor-closed', () => { if (delayed) activate(); });
  window.addEventListener('ava-underwriting-assessment-cleared', () => { if (delayed) activate(); });
  const wasControlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'}).then(registration => {
    const check = () => registration.update().catch(() => {});
    window.addEventListener('focus', check);
    window.setInterval(check, 60 * 60 * 1000);
  }).catch(() => {});
})();
