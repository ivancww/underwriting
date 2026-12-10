'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {read,encode}=require('../ui/user-edit.js');
test('User layer is a fixed nonclinical text size preference',()=>{
 assert.equal(read(null),'standard');assert.equal(read('bad json'),'standard');
 assert.equal(read('{"textSize":"xl"}'),'standard');assert.equal(read(encode('large')),'large');
 assert.deepEqual(JSON.parse(encode('standard')),{textSize:'standard'});
 for(const bad of [{textSize:'large',medical:'not allowed'},'anything',null])assert.throws(()=>encode(bad));
});

test('directory title is local presentation data and rejects invalid input',()=>{
 assert.deepEqual(JSON.parse(encode('large',' 健康狀況查閱 ')),{textSize:'large',directoryTitle:'健康狀況查閱'});
 assert.throws(()=>encode('large','  '));assert.throws(()=>encode('large','x'.repeat(41)));
});
