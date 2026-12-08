'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const c=vm.createContext({}); vm.runInContext(fs.readFileSync('gas/Code.gs','utf8'),c);
const questions=[{id:'q',diseaseId:'d',type:'choice',required:true,status:'active',verified:true,options:['yes','no']},{id:'date',diseaseId:'d',type:'date',required:true,status:'active',verified:true,when:{op:'eq',field:'q',value:'yes'}}];
const release={status:'active',sourceVersion:'synthetic',diseases:[{id:'d',complete:true}],questions,products:[{id:'p',label:'Synthetic product'}],rules:[{diseaseId:'d',productId:'p',status:'active',verified:true,sourceVersion:'synthetic',sourcePage:1,reviewer:'test',outcome:'標準承保',condition:{op:'eq',field:'q',value:'no'}}]};
const run=answers=>JSON.parse(JSON.stringify(c.evaluateQuestionnaire_({diseaseIds:['d'],answers},release)));
test('server ignores hidden and extra answers before matching',()=>{const result=run({q:'no',date:'2024-01-01',other:'forged'}); assert.deepEqual(result,{outcomes:[{category:'Synthetic product',outcome:'標準承保'}]});});
test('server rejects missing, invalid, unknown and inactive inputs',()=>{for(const answer of [{},{q:'yes'},{q:'yes',date:'2023-02-29'},{q:'unknown'},{q:'forged'}]) assert.throws(()=>run(answer)); assert.throws(()=>c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{q:'no'}},{...release,questions:[{...questions[0],verified:false}]}));});
test('unresolved visibility and missing disease questionnaire cannot produce an outcome',()=>{assert.throws(()=>c.validateQuestionnaire_(['d'],{},[{...questions[0],required:false},questions[1]])); assert.throws(()=>c.validateQuestionnaire_(['other'],{q:'no'},questions));});

test('multiple conditions are looked up separately and an unresolved condition cannot block another',()=>{
 const second={id:'d2',nameZh:'Example B',complete:true};
 const q2={id:'q2',diseaseId:'d2',type:'choice',required:true,status:'active',verified:true,options:['yes','no']};
 const r2={...release.rules[0],diseaseId:'d2',condition:{op:'eq',field:'q2',value:'no'}};
 const dataset={...release,diseases:[{id:'d',nameZh:'Example A',complete:true},second],questions:[...questions,q2],rules:[...release.rules,r2]};
 const result=JSON.parse(JSON.stringify(c.evaluateQuestionnaire_({diseaseIds:['d','d2'],answers:{q:'no'}},dataset)));
 assert.equal(result.multipleConditions,true);assert.equal(result.outcomes[0].outcome,'標準承保');assert.equal(result.outcomes[1].outcome,'需進一步核保評估');
});
