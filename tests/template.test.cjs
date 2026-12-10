'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({});
vm.runInContext(fs.readFileSync('gas/Template.gs','utf8'), context);
const initialize = context.initializeBlankTemplate_;
function sheetBook(existing = []) {
  const tabs = new Map(existing.map(n => [n,{}]));
  return {tabs, getSheetByName:n => tabs.get(n), insertSheet:n => {
    const s={getRange:()=>({setValues:v=>{s.headers=v[0]}}),setFrozenRows:n=>{s.frozen=n}};
    tabs.set(n,s); return s;
  }};
}
test('creates only empty named schema headers',()=>{
  const b=sheetBook(); assert.equal(initialize(b),10); assert.equal(b.tabs.size,10);
  for (const s of b.tabs.values()) {assert.ok(s.headers.length>=2);assert.equal(s.frozen,1);}
});
test('preflight collision causes zero writes',()=>{
  const b=sheetBook(['核保準則']); assert.throws(()=>initialize(b)); assert.equal(b.tabs.size,1);
});
