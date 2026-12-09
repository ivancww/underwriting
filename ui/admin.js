'use strict';
(() => {
  const params=new URLSearchParams(location.search);
  if(params.get('avaEntry')!=='admin') return;
  const panel=document.querySelector('#entry'), ticket=params.get('avaAdminLaunch'), nonce=params.get('avaAdminLaunchNonce');
  const origin='https://ivancww.github.io', appId='underwriting';
  const endpoint='https://script.google.com/macros/s/AKfycbxw7i0YCGtmcwY4DwhTTlylIgs_AlqBOS60EZ8_H8OVoRJu8dFIgYeqD9L5LNviiWu_Ng/exec';
  if(!panel) return;
  const heading=document.createElement('h1'), status=document.createElement('p');
  heading.textContent='核保管理'; status.setAttribute('role','status'); status.textContent='未能驗證管理員授權。'; panel.replaceChildren(heading,status);
  if(!window.opener || !ticket || !nonce || ticket.length>4096 || nonce.length>4096) return;
  let done=false;
  const timer=setTimeout(()=>{done=true;window.removeEventListener('message',onMessage);},30000);
  async function call(payload){const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload),credentials:'omit',cache:'no-store',redirect:'follow'});if(!r.ok)throw Error();return r.json();}
  async function onMessage(event){
    const d=event.data;
    if(done || event.source!==window.opener || event.origin!==origin || !d || d.type!=='ava-admin-session-response' || d.appId!==appId || d.launchTicket!==ticket || d.launchNonce!==nonce || d.contract!=='ava-admin-session-v1' || typeof d.browserProof!=='string' || !d.browserProof || !Number.isFinite(Date.parse(d.expiresAt)) || Date.parse(d.expiresAt)<=Date.now()) return;
    done=true;clearTimeout(timer);window.removeEventListener('message',onMessage);
    history.replaceState(null,'',location.pathname+'?avaEntry=admin');
    try {
      const session=await call({action:'exchangeAdminLaunch',launchTicket:ticket,launchNonce:nonce,browserProof:d.browserProof});
      if(!session.success || session.appId!==appId || session.contract!=='ava-admin-session-v1' || typeof session.adminSessionProof!=='string' || !Number.isFinite(Date.parse(session.expiresAt)) || Date.parse(session.expiresAt)<=Date.now())throw Error();
      const result=await call({action:'adminStatus',adminSessionProof:session.adminSessionProof});
      if(!result.success || !result.counts || typeof result.counts!=='object')throw Error();
      status.textContent='管理員授權已驗證。以下為工作表記錄數目。';
      const list=document.createElement('ul');for(const [name,count] of Object.entries(result.counts)){if(typeof count!=='number' || !Number.isSafeInteger(count) || count<0)throw Error();const li=document.createElement('li');li.textContent=name+'：'+count;list.append(li);}panel.append(list);
    } catch (_) {status.textContent='未能驗證管理員授權。';}
  }
  window.addEventListener('message',onMessage);
  window.opener.postMessage({type:'ava-admin-session-request',appId,launchTicket:ticket,launchNonce:nonce},origin);
})();
