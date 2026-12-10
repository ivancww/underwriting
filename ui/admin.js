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
      const official=await call({action:'adminPerspectives',adminSessionProof:session.adminSessionProof});
      if(!official.success || !Array.isArray(official.perspectives))throw Error();
      const title=document.createElement('h2');title.textContent='已核對角度資料';panel.append(title);
      const instruction=document.createElement('p');instruction.textContent='只可按已核對原文維護現有資料；請勿輸入內部核保條件或保費比例。';panel.append(instruction);
      for(const row of official.perspectives){
        if(!row || [row.id,row.doctor,row.insurer,row.version,row.page].some(x=>typeof x!=='string' || !x)) throw Error();
        const form=document.createElement('form'),label=document.createElement('h3'),docLabel=document.createElement('label'),insLabel=document.createElement('label'),doctor=document.createElement('textarea'),insurer=document.createElement('textarea'),button=document.createElement('button'),notice=document.createElement('p');
        label.textContent=row.id+' · '+row.page;docLabel.textContent='醫生角度';insLabel.textContent='保險公司角度';doctor.value=row.doctor;insurer.value=row.insurer;doctor.maxLength=500;insurer.maxLength=500;docLabel.append(doctor);insLabel.append(insurer);button.textContent='儲存 Official 資料';button.type='submit';notice.setAttribute('role','status');form.append(label,docLabel,insLabel,button,notice);panel.append(form);
        let expectedDoctor=row.doctor,expectedInsurer=row.insurer;
        form.addEventListener('submit',async e=>{e.preventDefault();button.disabled=true;notice.textContent='正在儲存…';try{
          const saved=await call({action:'saveAdminPerspective',adminSessionProof:session.adminSessionProof,id:row.id,version:row.version,page:row.page,doctor:doctor.value.trim(),insurer:insurer.value.trim(),expectedDoctor,expectedInsurer});
          if(!saved.success || !saved.perspective || saved.perspective.doctor!==doctor.value.trim() || saved.perspective.insurer!==insurer.value.trim()) throw Error();
          expectedDoctor=saved.perspective.doctor;expectedInsurer=saved.perspective.insurer;notice.textContent='已儲存並確認。';
        }catch(_){notice.textContent='未能儲存；資料可能已變更或授權已失效，請重新開啟管理頁。';}finally{button.disabled=false;}});
      }
    } catch (_) {status.textContent='未能驗證管理員授權。';}
  }
  window.addEventListener('message',onMessage);
  window.opener.postMessage({type:'ava-admin-session-request',appId,launchTicket:ticket,launchNonce:nonce},origin);
})();
