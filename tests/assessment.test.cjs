'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createAssessment,questionState}=require('../ui/assessment.js');
const questions=[{id:'a',prompt:'A',type:'choice',required:true,options:[{value:'yes',label:'Yes'},{value:'no',label:'No'}]},{id:'b',prompt:'B',type:'date',required:true,when:{op:'eq',field:'a',value:'yes'}}];
test('conditional answers are discarded when hidden and invalid dates block evaluation',()=>{
 assert.equal(questionState(questions,{a:'yes',b:'2023-02-29'}).ready,false);
 assert.deepEqual(questionState(questions,{a:'no',b:'2024-02-29'}).answers,{a:'no'});
});
test('multiple diseases and only currently visible answers reach the service',async()=>{
 let submitted; const c=createAssessment({directory:async()=>[],questions:async()=>questions,evaluate:async x=>(submitted=x)});
 await c.select(['d1','d2']); c.answer('a','yes'); c.answer('b','2024-02-29'); c.answer('a','no'); await c.evaluate();
 assert.deepEqual(submitted,{diseaseIds:['d1','d2'],answers:{a:'no'}});
});
test('incomplete and malformed questions fail closed',async()=>{
 const c=createAssessment({directory:async()=>[],questions:async()=>questions,evaluate:async()=>{throw Error('must not call')}});
 await c.select(['d']); await assert.rejects(c.evaluate(),/Incomplete/);
 assert.throws(()=>questionState([questions[0],questions[0]],{}),/Invalid/);
});

test('unresolved visibility never enables evaluation',()=>{ assert.equal(questionState([{id:'optional',prompt:'Optional',type:'choice',required:false,options:[{value:'yes',label:'Yes'}]}, {id:'dependent',prompt:'Dependent',type:'date',required:true,when:{op:'eq',field:'optional',value:'yes'}}],{}).ready,false); });
