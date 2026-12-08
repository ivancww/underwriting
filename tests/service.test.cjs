'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),factory=require('../ui/service.js');
test('service pins source version, uses POST and discards nonpresentation fields',async()=>{
 const calls=[];const service=factory(async(url,options)=>{const body=JSON.parse(options.body);calls.push({url,options,body});const data={getDiseases:{success:true,version:'v',diseases:[{id:'d',nameZh:'Example'}]},getQuestions:{success:true,version:'v',questions:[]},evaluate:{success:true,version:'v',outcomes:[{category:'P',outcome:'需進一步核保評估'}],privateRules:'should not be returned'}}[body.action];return {ok:true,json:async()=>data};});
 await service.directory();await service.questions(['d']);const result=await service.evaluate({diseaseIds:['d'],answers:{}});assert.equal(result.privateRules,undefined);assert.ok(calls.every(x=>x.options.method==='POST'&&x.options.credentials==='omit'&&x.options.cache==='no-store'));assert.equal(calls[2].body.version,'v');
});
test('service rejects missing session version, failed requests and version changes',async()=>{const service=factory(async()=>({ok:true,json:async()=>({success:true,version:'v',diseases:[]})}));await assert.rejects(service.questions(['d']));await service.directory();await assert.rejects(service.questions(['d']));});
