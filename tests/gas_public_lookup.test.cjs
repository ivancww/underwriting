'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const active='已核實並啟用',v='synthetic';
function fixture(){return {
 '系統設定':[['設定','數值'],['啟用來源版本',v]],'文件版本':[['版本','來源','狀態'],[v,'source','可查閱']],
 '疾病目錄':[['疾病ID','中文名稱','來源版本','狀態','規則完整性','無需提問'],['d','Example',v,active,'完整','是']],
 '疾病提問':[['提問ID','疾病ID','來源版本','狀態']],
 '核保準則':[['規則ID','疾病ID','產品ID','條件','結果','來源版本','PDF頁碼','狀態'],['r','d','p','所有情況','個別考慮*',v,'PDF第40頁',active]],
 '產品分類':[['產品ID','名稱','來源版本','PDF頁碼','狀態'],['p','Product',v,'PDF第40頁',active]]};}
function setup(t){const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:()=> 'sheet'})},SpreadsheetApp:{openById:()=>({getSheetByName:n=>{let rows=t[n];return rows?{getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,getDataRange:()=>({getValues:()=>rows})}:null;}})}});vm.runInContext(fs.readFileSync('gas/Code.gs','utf8'),c);return c;}
const norm=x=>JSON.parse(JSON.stringify(x));
test('source-checked universal individual result is usable without exposing rules',()=>{const c=setup(fixture());assert.deepEqual(norm(c.publicLookup_({action:'getDiseases'})),{success:true,version:v,diseases:[{id:'d',nameZh:'Example'}]});assert.deepEqual(norm(c.publicLookup_({action:'getQuestions',version:v,diseaseIds:['d']})),{success:true,version:v,questions:[]});const r=norm(c.publicLookup_({action:'evaluate',version:v,diseaseIds:['d'],answers:{}}));assert.deepEqual(r.outcomes,[{category:'Product',outcome:'需進一步核保評估'}]);assert.ok(!JSON.stringify(r).includes('所有情況'));});
test('unverified, conditional, unknown, mixed-result, stale or nonempty answer requests cannot disclose rules',()=>{for(const mutate of [t=>t['核保準則'][1][3]='conditional',t=>t['核保準則'][1][4]='標準',t=>t['核保準則'][1][7]='待核實',t=>t['疾病提問'].push(['q','d',v,'待核實'])]){const t=fixture();mutate(t);assert.deepEqual(norm(setup(t).publicLookup_({action:'getDiseases'})).diseases,[]);}const c=setup(fixture());assert.throws(()=>c.publicLookup_({action:'evaluate',version:v,diseaseIds:['d'],answers:{q:'sensitive'}}));assert.throws(()=>c.publicLookup_({action:'getQuestions',version:'stale',diseaseIds:['d']}));});
