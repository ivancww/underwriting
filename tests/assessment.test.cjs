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
test('conditional numeric, negated and date operators follow server semantics',()=>{
 const fields=[{id:'n',prompt:'Number',type:'number',required:true}, {id:'d',prompt:'Date',type:'date',required:true}, {id:'conditional',prompt:'Follow-up',type:'number',required:true,when:{op:'all',items:[{op:'gte',field:'n',value:5},{op:'not',item:{op:'date_lt',field:'d',value:'2024-03-01'}}]}}];
 assert.deepEqual(questionState(fields,{n:5,d:'2024-03-01',conditional:10}).visible.map(q=>q.id),['n','d','conditional']);
 assert.deepEqual(questionState(fields,{n:4,d:'2024-03-01',conditional:10}).answers,{n:4,d:'2024-03-01'});
 assert.equal(questionState(fields,{n:5,d:'2024-02-30',conditional:10}).ready,false);
});

test('malformed nested visibility fails closed rather than hiding a required question',()=>{const q=[{id:'x',prompt:'X',type:'number',required:true,when:{op:'not'}}];assert.equal(questionState(q,{}).ready,false);});
test('a source-backed questionless lookup can be submitted without fake answers',async()=>{
 let submitted;const c=createAssessment({directory:async()=>[],questions:async()=>[],evaluate:async x=>(submitted=x)});const state=await c.select(['d']);assert.equal(state.ready,true);await c.evaluate();assert.deepEqual(submitted,{diseaseIds:['d'],answers:{}});
});

test('explicit unknown skips unresolved dependent prompts without blocking lookup',()=>{
 const qs=[{id:'q',prompt:'Question',type:'choice',required:true,options:[{label:'Unknown',value:'not_sure',indeterminate:true}]},{id:'b',prompt:'Dependent',type:'date',required:true,when:{op:'eq',field:'q',value:'yes'}}];
 const state=questionState(qs,{q:'not_sure'});assert.equal(state.ready,true);assert.deepEqual(state.visible.map(q=>q.id),['q']);assert.equal(state.answers.q,'not_sure');
});
