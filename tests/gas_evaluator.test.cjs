'use strict';
const {test}=require('node:test'); const assert=require('node:assert/strict'); const fs=require('node:fs'); const vm=require('node:vm');
const c=vm.createContext({}); vm.runInContext(fs.readFileSync('gas/Code.gs','utf8'),c);
const rule={diseaseId:'d',productId:'p',status:'active',verified:true,sourceVersion:'synthetic',sourcePage:1,reviewer:'test',outcome:'標準承保',condition:{op:'eq',field:'q',value:'yes'}};
const release={status:'active',sourceVersion:'synthetic',diseases:[{id:'d',complete:true}],rules:[rule]};
const req={diseaseIds:['d'],productIds:['p'],answers:{q:'yes'}};
const out=(r=req,d=release)=>JSON.parse(JSON.stringify(c.evaluateRelease_(r,d)))[0].outcome;
test('structured source checked synthetic match returns a result',()=>assert.equal(out(),'標準承保'));
test('unknowns, conflicting matches, inactive data and multiple diseases fail closed',()=>{
 for(const [r,d] of [[{...req,answers:{}},release],[req,{...release,rules:[rule,rule]}],[req,{...release,rules:[{...rule,verified:false}]}],[{...req,diseaseIds:['d','d2']},release],[req,{...release,rules:[{...rule,condition:{op:'date',field:'q',value:'yes'}}]}]]) assert.equal(out(r,d),'需進一步核保評估');
});

test('unhandled exception cannot produce a favorable outcome',()=>{ for (const extra of [{exception:'unreviewed'},{exceptionId:'exception-1'}]) assert.equal(out(req,{...release,rules:[{...rule,...extra}]}),'需進一步核保評估'); });

test('date comparisons respect explicit inclusive and exclusive boundaries',()=>{
 for(const [op,value,expected] of [['date_lt','2024-02-29',false],['date_lte','2024-02-29',true],['date_gt','2024-02-28',true],['date_gte','2024-02-29',true]]) assert.equal(c.matchCondition_({op,field:'date',value},{date:'2024-02-29'},0),expected);
 for(const date of ['2023-02-29','2024-13-01','tomorrow']) assert.equal(c.matchCondition_({op:'date_lte',field:'date',value:'2024-02-29'},{date},0),null);
});

test('exception on a verified nonmatching row does not block an independent match',()=>{
 const exceptionRule={...rule,condition:{op:'eq',field:'q',value:'no'},exception:'requires review'};
 assert.equal(out(req,{...release,rules:[rule,exceptionRule]}),'標準承保');
 assert.equal(out({...req,answers:{q:'no'}},{...release,rules:[rule,exceptionRule]}),'需進一步核保評估');
 assert.equal(out({...req,answers:{}},{...release,rules:[rule,exceptionRule]}),'需進一步核保評估');
});
