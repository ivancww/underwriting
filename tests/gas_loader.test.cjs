'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({});vm.runInContext(fs.readFileSync('gas/Code.gs','utf8'),c);
const active='已核實並啟用', version='synthetic', source=[version,1,active];
function fixture(){return {
 '文件版本':[['版本','來源','狀態','審核人','批准人'],[version,'fixture',active,'reviewer','approver']],
 '疾病目錄':[['疾病ID','分類ID','中文名稱','英文名稱','來源版本','PDF頁碼','狀態','規則完整性'],['d','c','Example','',...source,'完整']],
 '疾病提問':[['提問ID','疾病ID','問題','類型','條件','來源版本','PDF頁碼','狀態'],['q','d','Question','選擇','',...source]],
 '提問選項':[['選項ID','提問ID','選項','數值','狀態','判定狀態'],['o','q','Yes','yes',active,'已知']],
 '產品分類':[['產品ID','分類','名稱','適用條件','來源版本','PDF頁碼','狀態'],['p','test','Product','',...source]],
 '核保準則':[['規則ID','疾病ID','產品ID','條件','結果','例外','來源版本','PDF頁碼','狀態','審核人','批准人'],['r','d','p',JSON.stringify({op:'eq',field:'q',value:'yes'}),'標準承保','',...source,'reviewer','approver']]
};}
function workbook(t){return {getSheetByName:n=>{const rows=t[n];return rows?{getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,getDataRange:()=>({getValues:()=>rows})}:null;}};}
test('synthetic sheet release loads, questions omit rules, server validates and evaluates',()=>{const release=c.loadRelease_(workbook(fixture()),version);const view=JSON.parse(JSON.stringify(c.presentationQuestions_(release,['d'])));assert.deepEqual(view,[{id:'q',prompt:'Question',type:'choice',required:true,when:null,options:[{label:'Yes',value:'yes'}]}]);assert.equal(c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{q:'yes'}},release).outcomes[0].outcome,'標準承保');assert.throws(()=>c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{q:'forged'}},release));});
test('inactive releases, relevant drafts, malformed conditions and missing headers fail closed',()=>{for(const modify of [t=>t['文件版本'][1][2]='待核實',t=>t['核保準則'][1][3]='natural language',t=>t['疾病目錄'][0][0]='missing']){const t=fixture();modify(t);assert.throws(()=>c.loadRelease_(workbook(t),version));}});

test('existing physical PDF page references resolve without confusing printed page',()=>{const t=fixture();t['核保準則'][1][7]='PDF第27頁（印刷第26頁）';assert.equal(c.loadRelease_(workbook(t),version).rules[0].sourcePage,27);t['核保準則'][1][7]='印刷第26頁';assert.throws(()=>c.loadRelease_(workbook(t),version));});

test('unrelated disease drafts do not block a selected complete workflow',()=>{const t=fixture();t['疾病目錄'].push(['other','c','Other','',version,1,'待核實','']);t['疾病提問'].push(['other-q','other','Draft','選擇','',version,1,'待核實']);t['核保準則'].push(['draft','other','p','prose','','',version,1,'待核實']);const release=c.loadRelease_(workbook(t),version,['d']);assert.equal(c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{q:'yes'}},release).outcomes[0].outcome,'標準承保');});
test('an inactive rule blocks only its product and an incomplete disease falls back',()=>{const t=fixture();t['產品分類'].push(['p2','test','Product 2','',...source]);t['核保準則'].push(['draft','d','p2','prose','','',version,1,'待核實']);let release=c.loadRelease_(workbook(t),version,['d']);let out=c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{q:'yes'}},release).outcomes;assert.equal(out[0].outcome,'標準承保');assert.equal(out[1].outcome,'需進一步核保評估');t['疾病目錄'][1][7]='';release=c.loadRelease_(workbook(t),version,['d']);assert.equal(c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{q:'yes'}},release).outcomes[0].outcome,'需進一步核保評估');});
test('optional fields and unsupported visibility are handled conservatively',()=>{const t=fixture();t['疾病提問'][0].push('必答');t['疾病提問'][1].push('否');let release=c.loadRelease_(workbook(t),version,['d']);assert.equal(release.questions[0].required,false);assert.equal(c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{}},release).outcomes[0].outcome,'需進一步核保評估');t['疾病提問'][1][4]=JSON.stringify({op:'not',item:{op:'eq',field:'q',value:'yes'}});assert.throws(()=>c.loadRelease_(workbook(t),version,['d']));});

test('explicit unknown option values always fall back and metadata is mandatory',()=>{const t=fixture();t['提問選項'].push(['u','q','不清楚','option_3',active,'未知']);let release=c.loadRelease_(workbook(t),version,['d']);assert.equal(c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{q:'option_3'}},release).outcomes[0].outcome,'需進一步核保評估');t['提問選項'][2][5]='已知';assert.throws(()=>c.loadRelease_(workbook(t),version,['d']));t['提問選項'][0][5]='missing';assert.throws(()=>c.loadRelease_(workbook(t),version,['d']));});

test('unmapped draft product blocks favorable output only for its own disease',()=>{const t=fixture();t['核保準則'].push(['draft','d','missing-product','prose','','',version,1,'待核實']);const release=c.loadRelease_(workbook(t),version,['d']);assert.equal(c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{q:'yes'}},release).outcomes[0].outcome,'需進一步核保評估');});
test('unrelated disease unmapped draft cannot block selected disease',()=>{const t=fixture();t['疾病目錄'].push(['other','c','Other','',version,1,'待核實','']);t['核保準則'].push(['other-draft','other','missing-product','prose','','',version,1,'待核實']);const release=c.loadRelease_(workbook(t),version,['d']);assert.equal(c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{q:'yes'}},release).outcomes[0].outcome,'標準承保');});
test('unsupported product applicability blocks favorable result rather than leaking it',()=>{const t=fixture();t['產品分類'].push(['p2','test','Product 2','unsupported',...source]);t['核保準則'].push(['r2','d','p2','prose','','',version,1,'待核實']);const release=c.loadRelease_(workbook(t),version,['d']);assert.equal(c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{q:'yes'}},release).outcomes[0].outcome,'需進一步核保評估');});

test('explicit complete questionless source can be looked up without fabricated questions',()=>{
 const t=fixture();t['疾病目錄'][0].push('無需提問');t['疾病目錄'][1].push('是');t['疾病提問'].splice(1);t['提問選項'].splice(1);t['核保準則'][1][3]=JSON.stringify({op:'always'});t['核保準則'][1][4]='個別核保評估';
 const release=c.loadRelease_(workbook(t),version,['d']);assert.equal(c.presentationQuestions_(release,['d']).length,0);assert.equal(c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{}},release).outcomes[0].outcome,'個別核保評估');
 t['疾病目錄'][1][8]='';assert.throws(()=>c.loadRelease_(workbook(t),version,['d']));
});

test('source-checked version and rule do not require additional reviewer or approver fields',()=>{
 const t=fixture();t['文件版本'][0]=['版本','來源','狀態'];t['文件版本'][1]=[version,'source','可查閱'];
 t['核保準則'][0]=t['核保準則'][0].slice(0,9);t['核保準則'][1]=t['核保準則'][1].slice(0,9);
 const release=c.loadRelease_(workbook(t),version,['d']);assert.equal(c.evaluateQuestionnaire_({diseaseIds:['d'],answers:{q:'yes'}},release).outcomes[0].outcome,'標準承保');
});

test('source page ranges are bounded and ordered',()=>{const t=fixture();t['疾病提問'][1][6]='PDF第80–81頁';assert.equal(c.loadRelease_(workbook(t),version,['d']).questions.length,1);t['疾病提問'][1][6]='PDF第81–80頁';assert.throws(()=>c.loadRelease_(workbook(t),version,['d']));});
