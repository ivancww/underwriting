'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {evaluate, predicate, UNKNOWN, FALLBACK} = require('../engine/evaluator.cjs');
// Synthetic scenarios only; no medical or official source data.
const rule = overrides => ({status:'active',verified:true,approved:true,reviewer:'reviewer-1',approver:'reviewer-2',sourceVersion:'test-1',sourcePage:1,diseaseId:'sample-a',productId:'sample-x',outcome:'標準承保',condition:{op:'eq',field:'answer',value:'yes'},...overrides});
const input = overrides => ({diseaseIds:['sample-a'],productIds:['sample-x','sample-y'],answers:{answer:'yes'},dataset:{releaseStatus:'active',sourceVersion:'test-1',rules:[rule()]},...overrides});
test('synthetic product decisions are independent and absence is never standard', () => {
  assert.deepEqual(evaluate(input()),[{productId:'sample-x',outcome:'標準承保'},{productId:'sample-y',outcome:FALLBACK}]);
});
test('missing, unknown, wrong types, malformed predicates and unimplemented date operators never match', () => {
  for (const answers of [{},{answer:'unknown'},{answer:1}]) assert.equal(evaluate(input({answers}))[0].outcome,FALLBACK);
  for (const condition of [null,{}, {op:'date-lte',field:'answer',value:'2020-01-01'}, {op:'all',items:[]}]) assert.equal(evaluate(input({dataset:{releaseStatus:'active',sourceVersion:'test-1',rules:[rule({condition})]}}))[0].outcome,FALLBACK);
});
test('unverified, unapproved, self-approved, stale or sourceless rules are never used', () => {
  for (const changes of [{verified:false},{approved:false},{approver:'reviewer-1'},{status:'draft'},{sourceVersion:'old'},{sourcePage:0},{reviewer:''}]) assert.equal(evaluate(input({dataset:{releaseStatus:'active',sourceVersion:'test-1',rules:[rule(changes)]}}))[0].outcome,FALLBACK);
  assert.equal(evaluate(input({dataset:{releaseStatus:'draft',sourceVersion:'test-1',rules:[rule()]}}))[0].outcome,FALLBACK);
});
test('overlap, uncertainty in an exception and unverified competing rules fail closed', () => {
  for (const second of [rule(), rule({condition:{op:'eq',field:'missing',value:'yes'}}), rule({verified:false,condition:{op:'eq',field:'answer',value:'no'}})]) assert.equal(evaluate(input({dataset:{releaseStatus:'active',sourceVersion:'test-1',rules:[rule(),second]}}))[0].outcome,FALLBACK);
});
test('multiple diseases never combine or produce a determinate result', () => {
  assert.deepEqual(evaluate(input({diseaseIds:['sample-a','sample-b']})),[{productId:'sample-x',outcome:FALLBACK},{productId:'sample-y',outcome:FALLBACK}]);
});
test('three-valued boolean and numeric boundary semantics', () => {
  assert.equal(predicate({op:'all',items:[{op:'eq',field:'a',value:1},{op:'eq',field:'b',value:2}]},{a:1}),UNKNOWN);
  assert.equal(predicate({op:'any',items:[{op:'eq',field:'a',value:1},{op:'eq',field:'b',value:2}]},{a:1}),true);
  assert.equal(predicate({op:'not',item:{op:'eq',field:'a',value:1}},{}),UNKNOWN);
  assert.equal(predicate({op:'gte',field:'age',value:18},{age:18}),true);
  assert.equal(predicate({op:'gt',field:'age',value:18},{age:18}),false);
});
