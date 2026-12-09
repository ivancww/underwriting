'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {read,encode}=require('../ui/user-edit.js');
test('User layer is a fixed nonclinical text size preference',()=>{
 assert.equal(read(null),'standard');assert.equal(read('bad json'),'standard');
 assert.equal(read('{"textSize":"xl"}'),'standard');assert.equal(read(encode('large')),'large');
 assert.deepEqual(JSON.parse(encode('standard')),{textSize:'standard'});
 for(const bad of [{textSize:'large',medical:'not allowed'},'anything',null])assert.throws(()=>encode(bad));
});
