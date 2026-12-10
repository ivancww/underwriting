'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const active='已核實並啟用',v='synthetic';
function fixture(){return {
 '系統設定':[['設定','數值'],['啟用來源版本',v]],'文件版本':[['版本','來源','狀態'],[v,'source','可查閱']],
 '疾病目錄':[['疾病ID','中文名稱','來源版本','狀態','規則完整性','無需提問'],['d','Example',v,active,'完整','是']],
 '疾病提問':[['提問ID','疾病ID','來源版本','狀態']],
 '核保準則':[['規則ID','疾病ID','產品ID','條件','結果','來源版本','PDF頁碼','狀態'],['r','d','p','所有情況','個別考慮*',v,'PDF第40頁',active]],
 '產品分類':[['產品ID','名稱','來源版本','PDF頁碼','狀態'],['p','Product',v,'PDF第40頁',active]]};}
function setup(t, reads = {}){const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:()=> 'sheet'})},SpreadsheetApp:{openById:()=>({getSheetByName:n=>{let rows=t[n];return rows?{getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,getDataRange:()=>({getValues:()=>{reads[n]=(reads[n]||0)+1;return rows;}})}:null;}})}});vm.runInContext(fs.readFileSync('gas/Code.gs','utf8'),c);return c;}
const norm=x=>JSON.parse(JSON.stringify(x));
test('source-checked universal individual result is usable without exposing rules',()=>{const c=setup(fixture());assert.deepEqual(norm(c.publicLookup_({action:'getDiseases'})),{success:true,version:v,diseases:[{id:'d',nameZh:'Example'}]});assert.deepEqual(norm(c.publicLookup_({action:'getQuestions',version:v,diseaseIds:['d']})),{success:true,version:v,questions:[]});const r=norm(c.publicLookup_({action:'evaluate',version:v,diseaseIds:['d'],answers:{}}));assert.deepEqual(r.outcomes,[{category:'Product',outcome:'需個別核保評估'}]);assert.ok(!JSON.stringify(r).includes('所有情況'));});
test('unverified, conditional, unknown, mixed-result, stale or nonempty answer requests cannot disclose rules',()=>{for(const mutate of [t=>t['核保準則'][1][3]='conditional',t=>t['核保準則'][1][4]='標準',t=>t['核保準則'][1][7]='待核實',t=>t['疾病提問'].push(['q','d',v,'待核實'])]){const t=fixture();mutate(t);assert.deepEqual(norm(setup(t).publicLookup_({action:'getDiseases'})).diseases,[]);}const c=setup(fixture());assert.throws(()=>c.publicLookup_({action:'evaluate',version:v,diseaseIds:['d'],answers:{q:'sensitive'}}));assert.throws(()=>c.publicLookup_({action:'getQuestions',version:'stale',diseaseIds:['d']}));});

function conditionalFixture(){const t=fixture();
 t['文件版本'][0]=['版本','來源','狀態'];
 t['疾病目錄'][0]=['疾病ID','分類ID','中文名稱','英文名稱','來源版本','PDF頁碼','狀態','規則完整性','無需提問'];
 t['疾病目錄'][1]=['d','','Example','',v,'PDF第40頁',active,'完整','是'];
 t['疾病目錄'].push(['d2','','Example 2','',v,'PDF第45頁',active,'完整','否']);
 t['疾病提問'][0]=['提問ID','疾病ID','問題','類型','條件','來源版本','PDF頁碼','狀態'];t['疾病提問'].push(['q','d2','Question','選擇','',v,'PDF第45頁',active]);
 t['提問選項']=[['選項ID','提問ID','選項','數值','狀態','判定狀態'],['o1','q','Yes','yes',active,'已知'],['o2','q','Unknown','unknown_value',active,'未知']];
 t['產品分類'][0]=['產品ID','分類','名稱','適用條件','來源版本','PDF頁碼','狀態'];t['產品分類'][1]=['p','','Product','',v,'PDF第40頁',active];t['產品分類'].push(['p2','','Product 2','',v,'PDF第45頁',active]);
 t['核保準則'][0]=['規則ID','疾病ID','產品ID','條件','結果','例外','來源版本','PDF頁碼','狀態'];t['核保準則'][1]=['r','d','p','所有情況','個別考慮*','',v,'PDF第40頁',active];
 t['核保準則'].push(['r2','d2','p2',JSON.stringify({op:'eq',field:'q',value:'yes'}),'標準承保','',v,'PDF第45頁',active]);return t;}
test('conditional lookup returns only questions and approved labels without source rules',()=>{
 const c=setup(conditionalFixture()),list=norm(c.publicLookup_({action:'getDiseases'}));assert.deepEqual(list.diseases.map(d=>d.id),['d','d2']);
 const qs=norm(c.publicLookup_({action:'getQuestions',version:v,diseaseIds:['d2']}));assert.equal(qs.questions.length,1);assert.equal(qs.questions[0].prompt,'Question');
 const out=norm(c.publicLookup_({action:'evaluate',version:v,diseaseIds:['d2'],answers:{q:'yes'}}));assert.equal(out.outcomes[0].outcome,'預期標準承保');assert.ok(!JSON.stringify(out).includes('source'));
 const unknown=norm(c.publicLookup_({action:'evaluate',version:v,diseaseIds:['d2'],answers:{q:'unknown_value'}}));assert.equal(unknown.outcomes[0].outcome,'需個別核保評估');
 assert.throws(()=>c.publicLookup_({action:'evaluate',version:v,diseaseIds:['d2'],answers:{q:'yes',extra:'x'}}));
});
test('one invalid disease does not hide an unrelated source-checked entry',()=>{const t=conditionalFixture();t['核保準則'][2][3]='invalid';const c=setup(t);assert.deepEqual(norm(c.publicLookup_({action:'getDiseases'})).diseases.map(d=>d.id),['d']);});

test('percentage-bearing question or product label is never presented',()=>{for(const mutate of [t=>t['疾病提問'][1][2]='Loading 25%',t=>t['產品分類'][2][2]='Product 25%']){const t=conditionalFixture();mutate(t);const list=norm(setup(t).publicLookup_({action:'getDiseases'}));assert.deepEqual(list.diseases.map(d=>d.id),['d']);}});


test('each lookup reads a Sheet tab only once and later requests see fresh edits',()=>{
  const t=conditionalFixture(), reads={}, c=setup(t,reads);
  assert.equal(c.publicLookup_({action:'getDiseases'}).diseases.length,2);
  assert.ok(Object.keys(reads).length>=7);
  assert.ok(Object.values(reads).every(count=>count===1));
  t['疾病目錄'][2][2]='Updated name';
  assert.equal(c.publicLookup_({action:'getDiseases'}).diseases[1].nameZh,'Updated name');
  assert.ok(Object.values(reads).every(count=>count===2));
});

test('only active, version-matching, source-linked safe perspective fields are projected',()=>{
 const t=conditionalFixture();t['醫生與核保角度']=[['疾病ID','醫生角度','保險公司角度','來源版本','PDF頁碼','狀態'],['d','Doctor example','Insurer example',v,'PDF第40頁',active],['d2','Unsafe 20%','Never present',v,'PDF第45頁',active]];
 const c=setup(t),r=norm(c.publicLookup_({action:'evaluate',version:v,diseaseIds:['d','d2'],answers:{q:'yes'}}));
 assert.deepEqual(r.perspectives,[{disease:'Example',doctor:'Doctor example',insurer:'Insurer example'}]);
 assert.ok(!JSON.stringify(r).includes('PDF第40頁'));assert.ok(!JSON.stringify(r).includes('20%'));
 t['醫生與核保角度'][1][5]='待核實';assert.deepEqual(norm(c.publicLookup_({action:'evaluate',version:v,diseaseIds:['d'],answers:{}})).perspectives,[]);
});
