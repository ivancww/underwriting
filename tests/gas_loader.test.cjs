'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({});vm.runInContext(fs.readFileSync('gas/Code.gs','utf8'),c);
const active='已核實並啟用', version='synthetic', source=[version,1,active];
function fixture(){return {
 '文件版本':[['版本','來源','狀態','審核人','批准人'],[version,'fixture',active,'reviewer','approver']],
 '疾病目錄':[['疾病ID','分類ID','中文名稱','英文名稱','來源版本','PDF頁碼','狀態'],['d','c','Example','',...source]],
 '疾病提問':[['提問ID','疾病ID','問題','類型','條件','來源版本','PDF頁碼','狀態'],['q','d','Question','選擇','',...source]],
 '提問選項':[['選項ID','提問ID','選項','數值','狀態'],['o','q','Yes','yes',active]],
 '產品分類':[['產品ID','分類','名稱','適用條件','來源版本','PDF頁碼','狀態'],['p','test','Product','',...source]],
 '核保準則':[['規則ID','疾病ID','產品ID','條件','結果','例外','來源版本','PDF頁碼','狀態','審核人','批准人'],['r','d','p',JSON.stringify({op:'eq',field:'q',value:'yes'}),'標準承保','',...source,'reviewer','approver']]
};}
function workbook(t){return {getSheetByName:n=>{const rows=t[n];return rows?{getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,getDataRange:()=>({getValues:()=>rows})}:null;}};}
test('synthetic sheet release loads, questions omit rules, server validates and evaluates',()=>{const release=c.loadRelease_(workbook(fixture()),version);const view=JSON.parse(JSON.stringify(c.presentationQuestions_(release,['d'])));assert.deepEqual(view,[{id:'q',prompt:'Question',type:'choice',required:true,when:null,options:[{label:'Yes',value:'yes'}]}]);assert.equal(c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{q:'yes'}},release).outcomes[0].outcome,'標準承保');assert.throws(()=>c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{q:'forged'}},release));});
test('inactive releases, relevant drafts, malformed conditions and missing headers fail closed',()=>{for(const modify of [t=>t['文件版本'][1][2]='待核實',t=>t['核保準則'].push(['draft','d','p','draft','','',version,1,'待核實']),t=>t['核保準則'][1][3]='natural language',t=>t['疾病目錄'][0][0]='missing']){const t=fixture();modify(t);assert.throws(()=>c.loadRelease_(workbook(t),version));}});

test('existing physical PDF page references resolve without confusing printed page',()=>{const t=fixture();t['核保準則'][1][7]='PDF第27頁（印刷第26頁）';assert.equal(c.loadRelease_(workbook(t),version).rules[0].sourcePage,27);t['核保準則'][1][7]='印刷第26頁';assert.throws(()=>c.loadRelease_(workbook(t),version));});
