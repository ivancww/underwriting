'use strict';
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else factory().install(root);
})(globalThis, function () {
  const APP_ID = 'underwriting';
  const VERSION = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
  function parseVersion(raw) {
    return typeof raw === 'string' && VERSION.test(raw) ? raw.split('.').map(Number) : null;
  }
  function compare(a, b) {
    const aa = parseVersion(a), bb = parseVersion(b);
    if (!aa || !bb) return null;
    for (let i = 0; i < 3; i++) if (aa[i] !== bb[i]) return aa[i] < bb[i] ? -1 : 1;
    return 0;
  }
  function readPublished(raw) {
    if (!raw || raw.appId !== APP_ID || raw.published !== true || !parseVersion(raw.version) ||
      raw.releaseId !== APP_ID + '@' + raw.version || typeof raw.publishedAt !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(raw.publishedAt) || !Array.isArray(raw.changes) ||
      !Array.isArray(raw.releases) || raw.releases.length > 100) return [];
    const seen = new Set(), versions = new Set(), notes = [];
    for (const r of raw.releases) {
      if (!r || r.published !== true) continue;
      if (!parseVersion(r.version) || compare(r.version, raw.version) > 0 ||
        r.id !== APP_ID + '-v' + r.version || seen.has(r.id) || versions.has(r.version) ||
        typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) ||
        typeof r.title !== 'string' || !r.title.trim() || r.title.length > 80 ||
        !Array.isArray(r.changes) || !r.changes.length || r.changes.length > 10 ||
        r.changes.some(x => typeof x !== 'string' || !x.trim() || x.length > 200)) return [];
      seen.add(r.id); versions.add(r.version);
      notes.push({id:r.id,version:r.version,date:r.date,title:r.title,changes:[...r.changes]});
    }
    const current=notes.find(r=>r.version===raw.version);
    if (!current || current.date!==raw.publishedAt || current.title!==raw.title ||
      JSON.stringify(current.changes)!==JSON.stringify(raw.changes)) return [];
    return notes.sort((a,b) => compare(b.version,a.version));
  }
  function updateMode(current, observed, raw) {
    const notes = readPublished(raw);
    if (!parseVersion(current) || !notes.length) return {kind:'none',notes:[]};
    if (compare(notes[0].version,current) > 0) return {kind:'required',notes:[notes[0]]};
    if (!parseVersion(observed)) return {kind:'baseline',notes:[]};
    const changed = notes.filter(r => compare(r.version,current) <= 0 && compare(r.version,observed) > 0);
    return changed.length ? {kind:'noticed',notes:changed.slice(0,3)} : {kind:'none',notes:[]};
  }
  function install(w) {
    const d = w.document, displayed = d.querySelector('#app-version'), dialog=d.querySelector('#release-dialog');
    if (!displayed || !dialog || typeof dialog.showModal !== 'function') return;
    const current = displayed.dataset.version, history=d.querySelector('#release-history');
    if (!parseVersion(current)) return;
    const title=dialog.querySelector('h2'), content=dialog.querySelector('[data-notes]'),
      action=dialog.querySelector('[data-release-action]');
    const observedKey='ava:'+APP_ID+':observed-release', reloadKey=APP_ID + '-app-release-reload';
    function get(storage, key) { try { return w[storage].getItem(key); } catch (_) { return null; } }
    function set(storage, key, v) { try { w[storage].setItem(key,v); return true; } catch (_) { return false; } }
    let manifest, busy=false, mode='none';
    function show(kind,notes) {
      mode=kind;
      title.textContent=kind==='required'?'必須更新':kind==='noticed'?'更新通知':'更新紀錄';
      action.textContent=kind==='required'?'立即更新':kind==='noticed'?'了解，開始使用':'關閉';
      content.replaceChildren();
      for (const r of notes) {
        const h=d.createElement('h3');h.textContent='AVA Underwriting v'+r.version+' · '+r.title;
        const date=d.createElement('p');date.textContent=r.date;
        const list=d.createElement('ul');
        for (const c of r.changes) {const li=d.createElement('li');li.textContent=c;list.append(li);}
        content.append(h,date,list);
      }
      if (!notes.length) {const p=d.createElement('p');p.textContent='暫未有已發佈的更新紀錄。';content.append(p);}
      if (!dialog.open) dialog.showModal();
    }
    function acknowledge() {
      if (mode==='noticed') set('localStorage',observedKey,current);
      mode='none';
    }
    dialog.addEventListener('cancel', e=>{if(mode==='required')e.preventDefault();else acknowledge();});
    action.addEventListener('click', async ()=>{
      if (mode!=='required') { acknowledge(); dialog.close(); return; }
      if (d.documentElement.dataset.avaAssessmentDirty==='true' && !w.confirm('更新會清除目前尚未完成的查閱答案。要繼續嗎？')) return;
      const target=readPublished(manifest)[0]?.version;
      if (!target || get('sessionStorage',reloadKey)===target) {
        action.textContent='更新未完成，請稍後重開 App';return;
      }
      action.disabled=true;
      w.dispatchEvent(new Event('ava-underwriting-update-start'));
      try {
        const sw=w.navigator.serviceWorker;
        if (sw?.controller) {
          const activated=new Promise(resolve=>sw.addEventListener('controllerchange',resolve,{once:true}));
          const changed = await Promise.race([
            sw.getRegistration().then(registration=>registration ? registration.update().then(async ()=>{
              if (!registration.waiting && registration.installing) await new Promise((resolve,reject)=>{
                const worker=registration.installing;
                const check=()=>{if(worker.state==='installed') resolve(); else if(worker.state==='redundant') reject(Error('New shell failed'));};
                worker.addEventListener('statechange',check); check();
              });
              if (!registration.waiting) throw Error('New shell is not ready');
              registration.waiting.postMessage('ACTIVATE_PUBLISHED_SHELL');
              return activated.then(()=>true);
            }) : undefined),
            new Promise(resolve=>w.setTimeout(()=>resolve(false),3500))
          ]);
          if (!changed) throw Error('New shell activation timed out');
        }
        if (!set('sessionStorage',reloadKey,target)) throw Error('Cannot bound reload');
      } catch (_) { action.disabled=false; action.textContent='更新未完成，請重試'; return; }
      w.location.reload();
    });
    history?.addEventListener('click', ()=>show('history',readPublished(manifest)));
    async function check() {
      if (busy) return;
      busy=true;
      try {
        const url=new URL('app-release.json',w.location.href);
        if (url.origin!==w.location.origin) return;
        const response=await w.fetch(url,{cache:'no-store',redirect:'error',credentials:'same-origin'});
        if (!response.ok || new URL(response.url).origin!==url.origin) return;
        const raw=await response.json(), published=readPublished(raw);
        if (!published.length) return;
        manifest=raw;
        const state=updateMode(current,get('localStorage',observedKey),raw);
        if (state.kind==='baseline') set('localStorage',observedKey,current);
        else if (state.kind==='required') {
          if(d.documentElement.dataset.avaUserEditDirty==='true') {
            w.dispatchEvent(new Event('ava-underwriting-release-pending'));
          } else show('required',state.notes);
        }
        else if (state.kind==='noticed' && !dialog.open) show('noticed',state.notes);
      } catch (_) { /* Offline, blocked, or invalid: keep the last usable app shell. */ }
      finally { busy=false; }
    }
    w.addEventListener('pageshow',check);w.addEventListener('focus',check);w.addEventListener('online',check);w.addEventListener('ava-underwriting-user-editor-closed',check);
    w.addEventListener('offline',()=>{if (mode==='required') {mode='none';dialog.close();}});
    d.addEventListener('visibilitychange',()=>{if(d.visibilityState==='visible')check();});
    check();
  }
  return {compare, readPublished, updateMode, install};
});
