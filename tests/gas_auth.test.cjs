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
