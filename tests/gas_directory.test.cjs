'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
function run(rows){const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync('gas/Code.gs','utf8'),ctx);return ctx.readVerifiedDirectory_({getSheetByName:()=>({getDataRange:()=>({getValues:()=>rows})})});}
const h=['疾病ID','分類ID','中文名稱','英文名稱','來源版本','PDF頁碼','狀態'];
test('directory excludes draft and returns only source-backed verified entries',()=>{const data=run([h,['d1','c1','Example','','v1','1','已核實'],['d2','','Draft','','v1','2','待核實']]);assert.equal(data.length,1);assert.equal(data[0].id,'d1')});
test('directory fails closed on missing sources, duplicate ids and schema mismatch',()=>{for(const rows of [[h,['d1','','Example','','v1','','已核實']],[h,['d1','','A','','v1','1','已核實'],['d1','','B','','v1','1','已核實']],[['bad']]])assert.throws(()=>run(rows))});
