'use strict';
(function (root,factory) {
  if (typeof module==='object' && module.exports) module.exports=factory();
  else factory().install(root);
})(globalThis, function () {
  const key='ava:underwriting:user-presentation:v1';
  const values=['standard','large'];
  function read(value) {
    try { const size=JSON.parse(value)?.textSize; return values.includes(size) ? size : 'standard'; }
    catch (_) { return 'standard'; }
  }
  // A fixed whitelist: no free text, clinical values, answers, or official defaults.
  function encode(size) {
    if (!values.includes(size)) throw Error('Unsupported presentation setting');
    return JSON.stringify({textSize:size});
  }
  function install(w) {
    const d=w.document, root=d.documentElement, bar=d.querySelector('#user-presentation'), main=d.querySelector('main');
    if (!bar || !main) return;
    const isUser=new URL(w.location.href).searchParams.get('avaEntry')==='user';
    let saved='standard';
    try { saved=read(w.localStorage.getItem(key)); } catch (_) {}
    function apply(v) { root.dataset.avaTextSize=v; }
    apply(saved);
    if (!isUser) return;
    bar.hidden=false;
    const edit=bar.querySelector('[data-ui-edit]'), form=bar.querySelector('form'), picker=form.querySelector('select'),
      preview=bar.querySelector('[data-ui-preview]'), revise=bar.querySelector('[data-ui-revise]'),
      save=bar.querySelector('[data-ui-save]'), cancel=bar.querySelector('[data-ui-cancel]'),
      status=bar.querySelector('[role="status"]');
    function state(s,msg) {
      edit.hidden=s!=='idle';form.hidden=s==='idle';picker.disabled=s==='preview';preview.hidden=s==='preview';
      revise.hidden=s!=='preview';save.hidden=s!=='preview';cancel.hidden=s==='idle';main.inert=s!=='idle';
      root.dataset.avaUserEditDirty=String(s!=='idle');status.textContent=msg||'';
    }
    function finish(msg) {
      apply(saved);state('idle',msg);edit.focus();
      w.dispatchEvent(new Event('ava-underwriting-user-editor-closed'));
    }
    function beginEdit(){picker.value=saved;state('edit');picker.focus();}
    edit.addEventListener('click',beginEdit);
    form.addEventListener('submit',e=>e.preventDefault());
    preview.addEventListener('click',()=>{if(!values.includes(picker.value))return;apply(picker.value);state('preview','預覽中，尚未儲存。');save.focus();});
    revise.addEventListener('click',()=>{apply(saved);state('edit');picker.focus();});
    cancel.addEventListener('click',()=>{if(picker.value!==saved && !w.confirm('尚有未儲存的修改。要放棄修改嗎？'))return;finish('已取消變更。');});
    save.addEventListener('click',()=>{
      try { const encoded=encode(picker.value); w.localStorage.setItem(key,encoded); if(w.localStorage.getItem(key)!==encoded) throw Error('Readback failed'); }
      catch (_) { status.textContent='暫時未能儲存到此裝置，可取消後繼續。';return; }
      saved=picker.value;finish('已儲存到此裝置。');
    });
    w.addEventListener('ava-underwriting-release-pending',()=>{status.textContent='有新版本。請先儲存或取消版面設定。';});
    w.addEventListener('beforeunload',event=>{if(root.dataset.avaUserEditDirty==='true' && picker.value!==saved){event.preventDefault();event.returnValue='';}});
    d.querySelector('.return')?.addEventListener('click',event=>{if(root.dataset.avaUserEditDirty==='true' && picker.value!==saved && !w.confirm('尚有未儲存的修改。要放棄修改嗎？'))event.preventDefault();});
    beginEdit();
  }
  return {read,encode,install};
});
