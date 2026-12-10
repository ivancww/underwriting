'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {buildQuestionState} = require('../engine/questions.cjs');
const questions = [
  {id:'q1',type:'choice',required:true,allowUnknown:true,options:['yes','no']},
  {id:'q2',type:'date',required:true,when:{op:'eq',field:'q1',value:'yes'}},
  {id:'q3',type:'choice',required:false,options:['a','b'],when:{op:'eq',field:'q1',value:'no'}}
];
test('synthetic conditional questions, valid date and hidden-answer filtering',()=>{
  assert.deepEqual(buildQuestionState({questions,answers:{q1:'yes',q2:'2024-02-29',q3:'a'}}),{ready:true,visible:['q1','q2'],sanitized:{q1:'yes',q2:'2024-02-29'}});
  assert.deepEqual(buildQuestionState({questions,answers:{q1:'no',q2:'2024-02-29'}}),{ready:true,visible:['q1','q3'],sanitized:{q1:'no'}});
});
test('unknown answer or missing conditional parent cannot establish readiness',()=>{
  assert.equal(buildQuestionState({questions,answers:{q1:'unknown'}}).ready,false);
  assert.equal(buildQuestionState({questions,answers:{q2:'2024-01-01'}}).ready,false);
});
test('invalid calendar dates, unavailable choices and duplicate IDs cannot establish readiness',()=>{
  for (const date of ['2023-02-29','2024-13-01','tomorrow']) assert.equal(buildQuestionState({questions,answers:{q1:'yes',q2:date}}).ready,false);
  assert.equal(buildQuestionState({questions,answers:{q1:'maybe'}}).ready,false);
  assert.equal(buildQuestionState({questions:[questions[0],questions[0]],answers:{q1:'yes'}}).ready,false);
});
