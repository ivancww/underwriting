'use strict';
const {test}=require('node:test'); const assert=require('node:assert/strict'); const fs=require('node:fs'); const vm=require('node:vm');
function setup(reply,props={AVA_PLATFORM_ENDPOINT:'https://script.google.com/macros/s/test/exec',UNDERWRITING_SHEET_ID:'sheet'}) {
 let reads=0; const context={ContentService:{MimeType:{JSON:'json'},createTextOutput:t=>({text:t,setMimeType(){return this}})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},UrlFetchApp:{fetch:()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify(reply)})},SpreadsheetApp:{openById:()=>{reads++;return {getSheetByName:()=>({getLastRow:()=>2})}}}};
 vm.createContext(context);vm.runInContext(fs.readFileSync('gas/Code.gs','utf8'),context);return {context,reads:()=>reads};
}
const payload={postData:{contents:JSON.stringify({action:'adminStatus',adminSessionProof:'proof'})}};
test('invalid proof never reads sheet',()=>{for(const reply of [{success:false},{success:true,appId:'wrong',contract:'ava-admin-session-v1',operation:'official-read',expiresAt:'2099-01-01T00:00:00Z'},{}]){const s=setup(reply);assert.equal(JSON.parse(s.context.doPost(payload).text).success,false);assert.equal(s.reads(),0)}});
test('verified app-scoped session returns counts only',()=>{const s=setup({success:true,appId:'underwriting',contract:'ava-admin-session-v1',operation:'official-read',expiresAt:'2099-01-01T00:00:00Z'});const result=JSON.parse(s.context.doPost(payload).text);assert.equal(result.success,true);assert.equal(result.counts['核保準則'],1);assert.equal(s.reads(),1)});
test('unauthenticated GET and missing configuration are denied',()=>{const s=setup({},{});assert.equal(JSON.parse(s.context.doGet().text).success,false);assert.equal(JSON.parse(s.context.doPost(payload).text).success,false);assert.equal(s.reads(),0)});

test('malformed and oversized requests never access the workbook',()=>{const s=setup({success:true,appId:'underwriting',contract:'ava-admin-session-v1',operation:'official-read',expiresAt:'2099-01-01T00:00:00Z'}); for(const contents of ['{', ' '.repeat(16385)]) assert.equal(JSON.parse(s.context.doPost({postData:{contents}}).text).success,false); assert.equal(s.reads(),0);});

test('exchange requires one-time app-bound proof and rechecks authorization',()=>{
 const calls=[];const reply={success:true,appId:'underwriting',contract:'ava-admin-session-v1',adminSessionProof:'signed',expiresAt:'2099-01-01T00:00:00Z'};
 const c={ContentService:{MimeType:{JSON:'json'},createTextOutput:t=>({text:t,setMimeType(){return this}})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='AVA_PLATFORM_ENDPOINT'?'https://script.google.com/macros/s/test/exec':'sheet'})},UrlFetchApp:{fetch:(u,o)=>{const body=JSON.parse(o.payload);calls.push(body);return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(body.action==='exchangeAdminSession'?reply:{success:true,appId:'underwriting',contract:'ava-admin-session-v1',operation:'official-read',expiresAt:'2099-01-01T00:00:00Z'})}}}};
 vm.createContext(c);vm.runInContext(fs.readFileSync('gas/Code.gs','utf8'),c);
 const req=x=>JSON.parse(c.doPost({postData:{contents:JSON.stringify(x)}}).text);
 assert.equal(req({action:'exchangeAdminLaunch',launchTicket:'ticket',launchNonce:'nonce',browserProof:'browser'}).success,true);assert.deepEqual(calls.map(x=>x.action),['exchangeAdminSession','verifyAdminSession']);
 calls.length=0;assert.equal(req({action:'exchangeAdminLaunch',launchTicket:'ticket',launchNonce:'nonce'}).success,false);assert.equal(calls.length,0);
});

test('official perspective writes require operation authorization, unchanged source and readback',()=>{
 let writes=0, deny=false, locked=false;const rows=[['疾病ID','醫生角度','保險公司角度','來源版本','PDF頁碼','狀態'],['d','Doctor','Insurer','v','PDF第1頁','已核實並啟用']];
 const sheet={getDataRange:()=>({getValues:()=>rows.map(r=>r.slice())}),getRange:(row,col,n,m)=>({getFormulas:()=>[['','']],setValues:v=>{writes++;rows[row-1][1]=v[0][0];rows[row-1][2]=v[0][1]},getValues:()=>[[rows[row-1][1],rows[row-1][2]]]})};
 const c={ContentService:{MimeType:{JSON:'json'},createTextOutput:t=>({text:t,setMimeType(){return this}})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='AVA_PLATFORM_ENDPOINT'?'https://script.google.com/macros/s/test/exec':'sheet'})},UrlFetchApp:{fetch:(u,o)=>{const a=JSON.parse(o.payload);return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({success:!deny,appId:'underwriting',contract:'ava-admin-session-v1',operation:a.operation,expiresAt:'2099-01-01T00:00:00Z'})}}},SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush(){}},LockService:{getScriptLock:()=>({waitLock(){locked=true},releaseLock(){locked=false}})}};
 vm.createContext(c);vm.runInContext(fs.readFileSync('gas/Code.gs','utf8'),c);const request={action:'saveAdminPerspective',adminSessionProof:'proof',id:'d',version:'v',page:'PDF第1頁',doctor:'New doctor',insurer:'New insurer',expectedDoctor:'Doctor',expectedInsurer:'Insurer'};const call=x=>JSON.parse(c.doPost({postData:{contents:JSON.stringify(x)}}).text);
 deny=true;assert.equal(call(request).success,false);assert.equal(writes,0);deny=false;assert.equal(call({...request,expectedDoctor:'stale'}).success,false);assert.equal(call({...request,doctor:'=IMPORTXML()'}).success,false);assert.equal(writes,0);
 const result=call(request);assert.equal(result.success,true);assert.equal(writes,1);assert.deepEqual(rows[1],['d','New doctor','New insurer','v','PDF第1頁','已核實並啟用']);assert.equal(locked,false);
});
