/**
 * AVA Underwriting administrative status endpoint (development only).
 * Public lookup is limited to verified questionless individual-assessment entries.
 * Do not deploy until the actual Platform deployment and end-to-end browser
 * proof have been independently verified, and an access review is complete.
 */
const UNDERWRITING_APP_ID = 'underwriting';
const UNDERWRITING_SHEETS = ['疾病目錄','疾病提問','提問選項','產品分類','核保準則','核保要求'];
function jsonResponse_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
const HEALTH_SCHEMA = Object.freeze({
  '疾病目錄':['疾病ID','分類ID','中文名稱','英文名稱','來源版本','PDF頁碼','狀態'],
  '疾病提問':['提問ID','疾病ID','問題','類型','條件','來源版本','PDF頁碼','狀態'],
  '提問選項':['選項ID','提問ID','選項','數值','狀態'],
  '產品分類':['產品ID','分類','名稱','適用條件','來源版本','PDF頁碼','狀態'],
  '核保準則':['規則ID','疾病ID','產品ID','條件','結果','例外','來源版本','PDF頁碼','狀態','審核人','批准人'],
  '核保要求':['要求ID','規則ID','要求','條件','來源版本','PDF頁碼','狀態']
});
function health_() {
  const id = PropertiesService.getScriptProperties().getProperty('UNDERWRITING_SHEET_ID');
  if (!id) throw Error('UNAVAILABLE');
  const workbook = SpreadsheetApp.openById(id);
  for (const name of Object.keys(HEALTH_SCHEMA)) {
    const sheet = workbook.getSheetByName(name);
    if (!sheet || sheet.getLastRow() < 1 || sheet.getLastColumn() < 1) throw Error('UNAVAILABLE');
    const headers = sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0].map(String);
    if (HEALTH_SCHEMA[name].some(h => headers.filter(x => x === h).length !== 1)) throw Error('UNAVAILABLE');
  }
  return {success:true,appId:UNDERWRITING_APP_ID,gas:'CONNECTED',googleSheet:'CONNECTED',schema:'READY',adminRequired:false,timestamp:new Date().toISOString()};
}
function doGet(e) {
  try { if (e && e.parameter && e.parameter.action === 'health') return jsonResponse_(health_()); }
  catch (_) { return jsonResponse_({success:false,error:'UNAVAILABLE'}); }
  return jsonResponse_({success:false,error:'UNAVAILABLE'});
}
function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents;
    if (typeof raw !== 'string' || raw.length > 16384) throw Error('DENIED');
    const payload = JSON.parse(raw);
    if (payload && payload.action === 'health') return jsonResponse_(health_());
    if (payload && ['version','getDiseases','getQuestions','evaluate'].includes(payload.action)) return jsonResponse_(publicLookup_(payload));
    if (payload && payload.action === 'exchangeAdminLaunch') return jsonResponse_(exchangeAdminLaunch_(payload));
    if (!payload || !['adminStatus','adminDirectory','adminPerspectives','saveAdminPerspective'].includes(payload.action) || typeof payload.adminSessionProof !== 'string' || !payload.adminSessionProof || payload.adminSessionProof.length > 4096) throw Error('DENIED');
    authorizeAdmin_(payload.adminSessionProof,payload.action==='saveAdminPerspective'?'official-write':'official-read');
    const id = PropertiesService.getScriptProperties().getProperty('UNDERWRITING_SHEET_ID');
    if (!id) throw Error('DENIED');
    const workbook = SpreadsheetApp.openById(id);
    if (payload.action === 'adminDirectory') return jsonResponse_({success:true,diseases:readVerifiedDirectory_(workbook)});
    if (payload.action === 'adminPerspectives') return jsonResponse_({success:true,perspectives:readAdminPerspectives_(workbook)});
    if (payload.action === 'saveAdminPerspective') return jsonResponse_(saveAdminPerspective_(workbook,payload));
    const counts = {};
    for (const name of UNDERWRITING_SHEETS) {
      const sheet = workbook.getSheetByName(name);
      if (!sheet) throw Error('DENIED');
      // Status metadata only; no row contents, rules, names or health inputs.
      counts[name] = Math.max(0, sheet.getLastRow() - 1);
    }
    return jsonResponse_({success:true,counts});
  } catch (_) { return jsonResponse_({success:false,error:'UNAVAILABLE'}); }
}
function exchangeAdminLaunch_(payload) {
  for (const key of ['launchTicket','launchNonce','browserProof']) if (typeof payload[key]!=='string' || !payload[key] || payload[key].length>4096) throw Error('DENIED');
  const url=PropertiesService.getScriptProperties().getProperty('AVA_PLATFORM_ENDPOINT');
  if (!url || !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)) throw Error('DENIED');
  const response=UrlFetchApp.fetch(url,{method:'post',contentType:'application/json',muteHttpExceptions:true,payload:JSON.stringify({action:'exchangeAdminSession',appId:UNDERWRITING_APP_ID,launchTicket:payload.launchTicket,launchNonce:payload.launchNonce,browserProof:payload.browserProof})});
  if (response.getResponseCode()!==200) throw Error('DENIED');
  const result=JSON.parse(response.getContentText());
  if (!result || result.success!==true || result.appId!==UNDERWRITING_APP_ID || result.contract!=='ava-admin-session-v1' || typeof result.adminSessionProof!=='string' || !result.adminSessionProof || result.adminSessionProof.length>4096 || !Number.isFinite(Date.parse(result.expiresAt)) || Date.parse(result.expiresAt)<=Date.now()) throw Error('DENIED');
  authorizeAdmin_(result.adminSessionProof);
  return {success:true,appId:UNDERWRITING_APP_ID,adminSessionProof:result.adminSessionProof,expiresAt:result.expiresAt,contract:'ava-admin-session-v1'};
}
function authorizeAdmin_(proof, operation = 'official-read') {
  const url = PropertiesService.getScriptProperties().getProperty('AVA_PLATFORM_ENDPOINT');
  if (!url || !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)) throw Error('DENIED');
  const response = UrlFetchApp.fetch(url, {
    method:'post', contentType:'application/json', muteHttpExceptions:true,
    payload:JSON.stringify({action:'verifyAdminSession',appId:UNDERWRITING_APP_ID,operation,adminSessionProof:proof})
  });
  if (response.getResponseCode() !== 200) throw Error('DENIED');
  const result = JSON.parse(response.getContentText());
  if (!result || result.success !== true || result.appId !== UNDERWRITING_APP_ID || result.contract !== 'ava-admin-session-v1' || result.operation !== operation || !Number.isFinite(Date.parse(result.expiresAt)) || Date.parse(result.expiresAt) <= Date.now()) throw Error('DENIED');
}

/** Official management is limited to existing verified presentation rows. */
function readAdminPerspectives_(workbook) {
  const rows=sheetRows_(workbook,'醫生與核保角度',['疾病ID','醫生角度','保險公司角度','來源版本','PDF頁碼','狀態']);
  return rows.filter(r=>r['狀態']==='已核實並啟用').map(r=>({id:String(r['疾病ID']),doctor:String(r['醫生角度']),insurer:String(r['保險公司角度']),version:String(r['來源版本']),page:String(r['PDF頁碼'])}));
}
function saveAdminPerspective_(workbook,payload) {
  const validText=x=>typeof x==='string' && x.trim()===x && x.length>0 && x.length<=500 && !/[%％]/.test(x) && !/^[=+\-@]/.test(x);
  if (typeof payload.id!=='string' || !payload.id || payload.id.length>128 || !validText(payload.doctor) || !validText(payload.insurer) || !validText(payload.expectedDoctor) || !validText(payload.expectedInsurer) || typeof payload.version!=='string' || typeof payload.page!=='string') throw Error('INVALID');
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try {
    const sheet=workbook.getSheetByName('醫生與核保角度');if(!sheet) throw Error('INVALID');
    const rows=sheet.getDataRange().getValues(),header=rows[0].map(String),expected=['疾病ID','醫生角度','保險公司角度','來源版本','PDF頁碼','狀態'];
    if(expected.some((x,i)=>header[i]!==x || header.filter(y=>y===x).length!==1)) throw Error('INVALID');
    const matches=rows.map((r,i)=>({r,i})).filter(x=>x.i>0 && x.r[0]===payload.id && x.r[3]===payload.version && x.r[4]===payload.page && x.r[5]==='已核實並啟用');
    if(matches.length!==1 || matches[0].r[1]!==payload.expectedDoctor || matches[0].r[2]!==payload.expectedInsurer) throw Error('CONFLICT');
    const range=sheet.getRange(matches[0].i+1,2,1,2);
    if(range.getFormulas()[0].some(Boolean)) throw Error('INVALID');
    let saved;
    try {
      range.setValues([[payload.doctor,payload.insurer]]);SpreadsheetApp.flush();
      saved=range.getValues()[0];if(saved[0]!==payload.doctor || saved[1]!==payload.insurer) throw Error('WRITE_FAILED');
    } catch (error) {
      // Avoid overwriting an unrelated concurrent edit when attempting rollback.
      try {const current=range.getValues()[0];if(current[0]===payload.doctor && current[1]===payload.insurer){range.setValues([[payload.expectedDoctor,payload.expectedInsurer]]);SpreadsheetApp.flush();}} catch (_) { /* report failure; manual recovery may be required */ }
      throw error;
    }
    return {success:true,perspective:{id:payload.id,doctor:saved[0],insurer:saved[1],version:payload.version,page:payload.page}};
  } finally {lock.releaseLock();}
}

/** The administrative directory is not a customer-authentication mechanism. */
function readVerifiedDirectory_(workbook) {
  const sheet = workbook.getSheetByName('疾病目錄');
  if (!sheet) throw Error('DENIED');
  const values = sheet.getDataRange().getValues();
  if (!values.length) throw Error('DENIED');
  const h = values[0].map(String);
  const required = ['疾病ID','分類ID','中文名稱','英文名稱','來源版本','PDF頁碼','狀態'];
  if (required.some(name => h.filter(x => x === name).length !== 1)) throw Error('DENIED');
  const idx = Object.fromEntries(required.map(name => [name,h.indexOf(name)]));
  const result = [], seen = new Set();
  for (const row of values.slice(1)) {
    if (!['已核實','已核實並啟用'].includes(String(row[idx['狀態']]).trim())) continue;
    const id = String(row[idx['疾病ID']] || '').trim();
    const name = String(row[idx['中文名稱']] || '').trim();
    const source = String(row[idx['來源版本']] || '').trim();
    const page = String(row[idx['PDF頁碼']] || '').trim();
    if (!id || !name || !source || !page || seen.has(id)) throw Error('DENIED');
    seen.add(id);
    result.push({id,nameZh:name,nameEn:String(row[idx['英文名稱']] || '').trim(),categoryId:String(row[idx['分類ID']] || '').trim()});
  }
  return result;
}

/**
 * Internal evaluator for a structured, source-checked release. This is not an
 * endpoint: the customer identity contract and release loader are not yet
 * available. Never pass raw Sheet prose to this function as executable rules.
 */
function evaluateRelease_(request, release) {
  const fallback = '需進一步核保評估';
  const allowed = ['標準承保','可考慮標準承保','額外保費','不保事項','擱置受保','拒絕受保','個別核保評估','需進一步核保評估'];
  if (!request || !Array.isArray(request.productIds) || !request.productIds.length || request.productIds.some(x => typeof x !== 'string' || !x) || new Set(request.productIds).size !== request.productIds.length) throw Error('INVALID');
  const defaults = () => request.productIds.map(productId => ({productId, outcome:fallback}));
  if (!Array.isArray(request.diseaseIds) || request.diseaseIds.length !== 1 || typeof request.diseaseIds[0] !== 'string' || !request.diseaseIds[0] || !request.answers || typeof request.answers !== 'object' || Array.isArray(request.answers) || !release || release.status !== 'active' || typeof release.sourceVersion !== 'string' || !release.sourceVersion || !Array.isArray(release.rules)) return defaults();
  if (!Array.isArray(release.diseases) || !release.diseases.some(d => d && d.id === request.diseaseIds[0] && d.complete === true && d.blocked !== true)) return defaults();
  return request.productIds.map(productId => {
    const rules = release.rules.filter(r => r && r.diseaseId === request.diseaseIds[0] && r.productId === productId);
    if (!rules.length || rules.some(r => r.status !== 'active' || r.verified !== true || r.sourceVersion !== release.sourceVersion || !Number.isInteger(r.sourcePage) || r.sourcePage < 1 || !allowed.includes(r.outcome) || !r.condition || typeof r.condition !== 'object')) return {productId,outcome:fallback};
    const states = rules.map(r => matchCondition_(r.condition, request.answers, 0));
    if (states.includes(null)) return {productId,outcome:fallback};
    const matches = rules.filter((_, i) => states[i] === true);
    // A source exception on an applicable row requires individual review.
    // Exceptions on rows known not to apply cannot change this lookup.
    if (matches.length !== 1 || (matches[0].exception != null && matches[0].exception !== '') || (matches[0].exceptionId != null && matches[0].exceptionId !== '')) return {productId,outcome:fallback};
    return {productId,outcome:matches[0].outcome};
  });
}
// null means unknown; never turn missing input or unsupported predicates into false.
function matchCondition_(p, answers, depth) {
  if (!p || typeof p !== 'object' || Array.isArray(p) || depth > 16) return null;
  if (p.op === 'always') return Object.keys(p).length === 1 ? true : null;
  if (p.op === 'all' || p.op === 'any') {
    if (!Array.isArray(p.items) || !p.items.length || p.items.length > 100) return null;
    const states = p.items.map(x => matchCondition_(x, answers, depth + 1));
    if (p.op === 'all') return states.includes(false) ? false : states.includes(null) ? null : true;
    return states.includes(true) ? true : states.includes(null) ? null : false;
  }
  if (p.op === 'not') { const x = matchCondition_(p.item, answers, depth + 1); return x === null ? null : !x; }
  if (typeof p.field !== 'string' || !Object.prototype.hasOwnProperty.call(answers, p.field)) return null;
  const a = answers[p.field], b = p.value;
  const scalar = x => typeof x === 'string' || typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x));
  if (!scalar(a) || !scalar(b) || a === '' || a === 'unknown' || typeof a !== typeof b) return null;
  if (p.op === 'eq') return a === b;
  if (p.op === 'ne') return a !== b;
  // ISO calendar dates compare chronologically only after strict validation.
  if (['date_lt','date_lte','date_gt','date_gte'].includes(p.op)) {
    if (!validIsoDate_(a) || !validIsoDate_(b)) return null;
    if (p.op === 'date_lt') return a < b;
    if (p.op === 'date_lte') return a <= b;
    if (p.op === 'date_gt') return a > b;
    return a >= b;
  }
  if (typeof a !== 'number') return null;
  if (p.op === 'lt') return a < b;
  if (p.op === 'lte') return a <= b;
  if (p.op === 'gt') return a > b;
  if (p.op === 'gte') return a >= b;
  return null;
}

function validIsoDate_(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0,10) === value;
}

/** Validate a selected, source-checked questionnaire entirely on the server.
 * The caller must authenticate and load a complete release before using this.
 * No raw customer answers or rules are persisted or logged here.
 */
function validateQuestionnaire_(diseaseIds, answers, questions, noQuestionIds = []) {
  if (!Array.isArray(diseaseIds) || !diseaseIds.length || diseaseIds.length > 20 || diseaseIds.some(x => typeof x !== 'string' || !x) || new Set(diseaseIds).size !== diseaseIds.length || !answers || typeof answers !== 'object' || Array.isArray(answers) || !Array.isArray(questions)) throw Error('INVALID');
  const selected = new Set(diseaseIds), seen = new Set(), clean = Object.create(null);
  const selectedQuestions = questions.filter(q => q && selected.has(q.diseaseId));
  if (!Array.isArray(noQuestionIds) || diseaseIds.some(id => !selectedQuestions.some(q => q.diseaseId === id) && !noQuestionIds.includes(id))) throw Error('INVALID');
  for (const q of selectedQuestions) {
    if (typeof q.id !== 'string' || !q.id || seen.has(q.id) || !['choice','date','number'].includes(q.type) || typeof q.required !== 'boolean' || q.status !== 'active' || q.verified !== true) throw Error('INVALID');
    seen.add(q.id);
    const visible = q.when == null ? true : matchCondition_(q.when, clean, 0);
    // An unresolved visibility condition hides this question; rules depending
    // on it remain unknown, while independent rules can still be applied.
    if (visible === null || !visible) continue;
    if (!Object.prototype.hasOwnProperty.call(answers,q.id) || answers[q.id] === '') { if (q.required) throw Error('INVALID'); continue; }
    const value = answers[q.id];
    let valid = false, indeterminate = false;
    if (q.type === 'choice' && Array.isArray(q.options)) { const options = q.options.map(o => typeof o === 'string' ? o : o && o.value); valid = options.length > 0 && options.every(o => typeof o === 'string' && o !== '') && new Set(options).size === options.length && typeof value === 'string' && options.includes(value); const selected=q.options.find(o=>o && typeof o==='object' && o.value===value); indeterminate=!!selected && selected.indeterminate===true; }
    if (q.type === 'number') valid = typeof value === 'number' && Number.isFinite(value);
    if (q.type === 'date') valid = validIsoDate_(value);
    if (!valid || (value === 'unknown' && !indeterminate)) throw Error('INVALID');
    clean[q.id] = indeterminate ? 'unknown' : value;
  }
  return clean;
}

/** Only call with a release from an authenticated, version-pinned loader. */
function evaluateQuestionnaire_(request, release) {
  if (!request || !release || release.status !== 'active' || !Array.isArray(release.questions) || !Array.isArray(release.products) || !release.products.length || release.products.some(p => !p || typeof p.id !== 'string' || !p.id || typeof p.label !== 'string' || !p.label.trim()) || new Set(release.products.map(p => p.id)).size !== release.products.length) throw Error('INVALID');
  // Report each condition independently. The PDF does not define how to
  // combine multiple conditions, so do not synthesize an overall decision.
  if (Array.isArray(request.diseaseIds) && request.diseaseIds.length > 1) {
    if (request.diseaseIds.length > 20 || new Set(request.diseaseIds).size !== request.diseaseIds.length || request.diseaseIds.some(id => typeof id !== 'string' || !id) || !request.answers || typeof request.answers !== 'object' || Array.isArray(request.answers) || !Array.isArray(release.diseases) || !Array.isArray(release.rules)) throw Error('INVALID');
    const combined = [];
    for (const id of request.diseaseIds) {
      const disease = release.diseases.find(d => d && d.id === id);
      if (!disease || typeof disease.nameZh !== 'string' || !disease.nameZh.trim()) throw Error('INVALID');
      const productIds = new Set(release.rules.filter(r => r && r.diseaseId === id).map(r => r.productId));
      const products = release.products.filter(p => productIds.has(p.id));
      if (!products.length) throw Error('INVALID');
      let outcomes;
      try { outcomes = evaluateQuestionnaire_({diseaseIds:[id],answers:request.answers},{...release,products}).outcomes; }
      catch (_) { outcomes = products.map(p=>({category:p.label,outcome:'需進一步核保評估'})); }
      for (const row of outcomes) combined.push({category:disease.nameZh + ' — ' + row.category,outcome:row.outcome});
    }
    return {outcomes:combined,multipleConditions:true};
  }
  const noQuestionIds = Array.isArray(release.diseases) ? release.diseases.filter(d=>d && d.complete === true && d.noQuestions === true).map(d=>d.id) : [];
  const answers = validateQuestionnaire_(request.diseaseIds, request.answers, release.questions, noQuestionIds);
  const outcomes = evaluateRelease_({diseaseIds:request.diseaseIds, productIds:release.products.map(p => p.id), answers}, release);
  return {outcomes:outcomes.map((result, i) => ({category:release.products[i].label, outcome:result.outcome}))};
}

/** Internal release reader. Do not expose this object: it contains rules.
 * Structured conditions are JSON. A release must be explicitly marked
 * 已核實並啟用 in 文件版本 and every included row. Existing drafts remain inert.
 * A trusted caller must authorize access and pin the version for every request.
 */
function sheetRows_(workbook, name, required, optional = []) {
  const sheet = workbook.getSheetByName(name);
  if (!sheet || sheet.getLastRow() < 1 || sheet.getLastRow() > 10000 || sheet.getLastColumn() > 100) throw Error('INVALID');
  const values = sheet.getDataRange().getValues(), headers = values[0].map(String);
  if (required.some(h => headers.filter(x => x === h).length !== 1) || optional.some(h => headers.filter(x => x === h).length > 1)) throw Error('INVALID');
  return values.slice(1).filter(row => row.some(v => v !== '')).map(row => {
    const obj = Object.create(null);
    for (const h of required.concat(optional)) if (headers.includes(h)) obj[h] = row[headers.indexOf(h)];
    return obj;
  });
}
function loadRelease_(workbook, version, selectedIds) {
  const active = '已核實並啟用';
  if (typeof version !== 'string' || !version.trim()) throw Error('INVALID');
  const versions = sheetRows_(workbook,'文件版本',['版本','來源','狀態']).filter(r => String(r['版本']) === version && (r['狀態'] === active || r['狀態'] === '可查閱'));
  if (versions.length !== 1 || !versions[0]['來源']) throw Error('INVALID');
  function checked(name, headers) {
    return sheetRows_(workbook,name,headers).filter(r => r['狀態'] === active && String(r['來源版本']) === version);
  }
  function text(v) { return String(v == null ? '' : v).trim(); }
  function unique(items) { if (items.some(x => !x) || new Set(items).size !== items.length) throw Error('INVALID'); }
  function page(v) { const raw=text(v); const match=/^PDF第([0-9]+)(?:[–-]([0-9]+))?頁(?:（印刷第[0-9]+頁）)?$/.exec(raw); const n = match ? Number(match[1]) : (/^[0-9]+$/.test(raw) ? Number(raw) : NaN); const end=match && match[2] ? Number(match[2]) : n; if (!Number.isInteger(n) || n < 1 || n > 285 || !Number.isInteger(end) || end < n || end > 285) throw Error('INVALID'); return n; }
  function condition(v) { try { const p = JSON.parse(String(v)); if (!p || typeof p !== 'object' || Array.isArray(p)) throw Error(); return p; } catch (_) { throw Error('INVALID'); } }
  if (selectedIds !== undefined && (!Array.isArray(selectedIds) || !selectedIds.length || selectedIds.length > 20 || selectedIds.some(x=>typeof x!=='string' || !x) || new Set(selectedIds).size!==selectedIds.length)) throw Error('INVALID');
  const directory = sheetRows_(workbook,'疾病目錄',['疾病ID','分類ID','中文名稱','英文名稱','來源版本','PDF頁碼','狀態'],['規則完整性','無需提問']).filter(r=>r['狀態']===active && String(r['來源版本'])===version && (selectedIds === undefined || selectedIds.includes(text(r['疾病ID']))));
  const diseases = directory.map(r => { page(r['PDF頁碼']); return {id:text(r['疾病ID']),categoryId:text(r['分類ID']),nameZh:text(r['中文名稱']),nameEn:text(r['英文名稱']),complete:r['規則完整性']==='完整',noQuestions:r['無需提問']==='是'}; });
  if (selectedIds && selectedIds.some(id=>!diseases.some(d=>d.id===id))) throw Error('INVALID');
  unique(diseases.map(x=>x.id)); if (!diseases.length || diseases.some(x=>!x.nameZh)) throw Error('INVALID');
  const diseaseIds = new Set(diseases.map(x=>x.id));
  const allQuestions = sheetRows_(workbook,'疾病提問',['提問ID','疾病ID','問題','類型','條件','來源版本','PDF頁碼','狀態'],['必答']).filter(r=>diseaseIds.has(text(r['疾病ID'])) && String(r['來源版本'])===version);
  if (allQuestions.some(r=>r['狀態']!==active)) throw Error('INVALID');
  const qrows = allQuestions;
  const qids = new Set(qrows.map(r=>text(r['提問ID'])));
  const relevantOptions = sheetRows_(workbook,'提問選項',['選項ID','提問ID','選項','數值','狀態','判定狀態']).filter(r=>qids.has(text(r['提問ID'])));
  if (relevantOptions.some(r=>r['狀態']!==active)) throw Error('INVALID');
  const optionRows = relevantOptions;
  unique(optionRows.map(r=>text(r['選項ID'])));
  const questions = qrows.map(r=>{
    const id=text(r['提問ID']), diseaseId=text(r['疾病ID']), prompt=text(r['問題']); page(r['PDF頁碼']);
    const type=({'選擇':'choice','日期':'date','數字':'number'})[text(r['類型'])];
    if (!id || !diseaseIds.has(diseaseId) || !prompt || !type) throw Error('INVALID');
    const when=text(r['條件']) ? condition(r['條件']) : null;
    if (when && !validVisibility_(when, new Set(qrows.slice(0,qrows.indexOf(r)).map(x=>text(x['提問ID']))),0)) throw Error('INVALID');
    const opts=optionRows.filter(o=>text(o['提問ID'])===id).map(o=>{
      const label=text(o['選項']), state=text(o['判定狀態']);
      if (!['已知','未知'].includes(state) || (['不清楚','不知道','不確定','未能確定'].includes(label) && state!=='未知')) throw Error('INVALID');
      return {label,value:text(o['數值']),indeterminate:state==='未知'};
    });
    if (type==='choice') { unique(opts.map(o=>o.value)); if (!opts.length || opts.some(o=>!o.label)) throw Error('INVALID'); }
    else if (opts.length) throw Error('INVALID');
    const requiredCell = r['必答'];
    let required;
    if (requiredCell === undefined || requiredCell === '' || requiredCell === true || requiredCell === '是') required=true;
    else if (requiredCell === false || requiredCell === '否') required=false;
    else throw Error('INVALID');
    return {id,diseaseId,prompt,type,required,when,options:opts,status:'active',verified:true};
  });
  unique(questions.map(x=>x.id)); if (diseases.some(d=>d.noQuestions ? questions.some(q=>q.diseaseId===d.id) : !questions.some(q=>q.diseaseId===d.id))) throw Error('INVALID');
  const ruleRows=sheetRows_(workbook,'核保準則',['規則ID','疾病ID','產品ID','條件','結果','例外','來源版本','PDF頁碼','狀態']).filter(r=>diseaseIds.has(text(r['疾病ID'])) && String(r['來源版本'])===version);
  if (!ruleRows.length) throw Error('INVALID');
  const productIds = new Set(ruleRows.map(r=>text(r['產品ID'])).filter(Boolean));
  const productRows=checked('產品分類',['產品ID','分類','名稱','適用條件','來源版本','PDF頁碼','狀態']).filter(r=>productIds.has(text(r['產品ID'])));
  const products=[], invalidProductIds=new Set();
  for (const r of productRows) {
    const id=text(r['產品ID']);
    try {
      page(r['PDF頁碼']);
      if (!id || !text(r['名稱']) || text(r['適用條件']) || productRows.filter(x=>text(x['產品ID'])===id).length!==1) throw Error('INVALID');
      products.push({id,label:text(r['名稱'])});
    } catch (_) { invalidProductIds.add(id); }
  }
  if (!products.length) throw Error('INVALID');
  const supportedIds=new Set(products.map(p=>p.id));
  // An unmapped product cannot be classified safely. Block favorable results
  // for its own disease, without preventing other diseases from loading.
  for (const d of diseases) d.blocked=ruleRows.some(r=>text(r['疾病ID'])===d.id && (!text(r['產品ID']) || !supportedIds.has(text(r['產品ID'])) || invalidProductIds.has(text(r['產品ID']))));
  // Keep inactive rules as opaque blockers for their own disease/product only.
  // Never evaluate or expose unverified condition text.
  const rules=ruleRows.filter(r=>supportedIds.has(text(r['產品ID']))).map(r=>r['狀態']!==active ? {id:text(r['規則ID']),diseaseId:text(r['疾病ID']),productId:text(r['產品ID']),status:'inactive'} : ({id:text(r['規則ID']),diseaseId:text(r['疾病ID']),productId:text(r['產品ID']),condition:condition(r['條件']),outcome:text(r['結果']),exception:text(r['例外']),sourceVersion:version,sourcePage:page(r['PDF頁碼']),status:'active',verified:true}));
  unique(rules.map(r=>r.id));
  if (diseases.some(d=>!ruleRows.some(r=>text(r['疾病ID'])===d.id))) throw Error('INVALID');
  return {status:'active',sourceVersion:version,diseases,questions,products,rules};
}
function validVisibility_(p, priorIds, depth) {
  if (!p || typeof p !== 'object' || Array.isArray(p) || depth > 16) return false;
  if (p.op === 'all' || p.op === 'any') return Array.isArray(p.items) && p.items.length > 0 && p.items.length <= 100 && p.items.every(x=>validVisibility_(x,priorIds,depth+1));
  return p.op === 'eq' && typeof p.field === 'string' && priorIds.has(p.field) && (typeof p.value === 'string' || typeof p.value === 'boolean' || (typeof p.value === 'number' && Number.isFinite(p.value)));
}
function presentationQuestions_(release, diseaseIds) {
  if (!release || !Array.isArray(diseaseIds) || !diseaseIds.length || diseaseIds.length > 20 || new Set(diseaseIds).size !== diseaseIds.length || diseaseIds.some(id=>!release.diseases.some(d=>d.id===id))) throw Error('INVALID');
  return release.questions.filter(q=>diseaseIds.includes(q.diseaseId)).map(q=>({id:q.id,prompt:q.prompt,type:q.type,required:q.required,when:q.when,options:q.options.map(o=>o.indeterminate ? {label:o.label,value:o.value,indeterminate:true} : {label:o.label,value:o.value})}));
}

/** Customer-safe perspective text is maintained separately from rules. */
function presentationPerspectives_(workbook, version, selected) {
  if (!workbook.getSheetByName('醫生與核保角度')) return [];
  const rows=sheetRows_(workbook,'醫生與核保角度',['疾病ID','醫生角度','保險公司角度','來源版本','PDF頁碼','狀態']);
  const out=[];
  for (const disease of selected) {
    const matches=rows.filter(r=>r['疾病ID']===disease.id && r['來源版本']===version && r['狀態']==='已核實並啟用');
    if (matches.length!==1) continue;
    const row=matches[0], doctor=String(row['醫生角度']||'').trim(), insurer=String(row['保險公司角度']||'').trim(), page=String(row['PDF頁碼']||'').trim();
    const m=/^PDF第([0-9]+)(?:[–-]([0-9]+))?頁$/.exec(page);
    if (!m || +m[1]<1 || +m[1]>285 || (m[2] && (+m[2]<+m[1] || +m[2]>285)) || !doctor || !insurer || doctor.length>500 || insurer.length>500 || /[%％]/.test(doctor+insurer)) continue;
    out.push({disease:disease.nameZh,doctor,insurer});
  }
  return out;
}

/** Public lookup intentionally returns only questions and simplified outcomes.
 * No rule predicates, source text, exceptions, loading percentages or health
 * answers are returned or persisted. Public access was chosen by the owner;
 * repeated queries can nevertheless reveal some underlying associations.
 */
// A lookup tests each disease in isolation. Reuse the same tab values within
// that request instead of calling Sheets again for every disease. Nothing is
// retained between requests or placed in a shared cache.
function requestWorkbook_(workbook) {
  const tabs = new Map();
  return {getSheetByName(name) {
    if (tabs.has(name)) return tabs.get(name);
    const sheet = workbook.getSheetByName(name);
    if (!sheet) { tabs.set(name,null); return null; }
    const rowCount = sheet.getLastRow(), colCount = sheet.getLastColumn();
    let values;
    const snapshot = {
      getLastRow:() => rowCount,
      getLastColumn:() => colCount,
      getDataRange:() => ({getValues:() => {
        if (values === undefined) values = sheet.getDataRange().getValues();
        return values;
      }})
    };
    tabs.set(name,snapshot);
    return snapshot;
  }};
}

function publicLookup_(payload) {
  const id = PropertiesService.getScriptProperties().getProperty('UNDERWRITING_SHEET_ID');
  if (!id) throw Error('INVALID');
  const workbook = requestWorkbook_(SpreadsheetApp.openById(id));
  const settings = sheetRows_(workbook,'系統設定',['設定','數值']).filter(r=>r['設定']==='啟用來源版本');
  if (settings.length !== 1 || typeof settings[0]['數值'] !== 'string' || !settings[0]['數值'].trim()) throw Error('INVALID');
  const version = settings[0]['數值'].trim();
  const docs = sheetRows_(workbook,'文件版本',['版本','來源','狀態']).filter(r=>r['版本']===version && r['狀態']==='可查閱');
  if (docs.length !== 1 || !docs[0]['來源']) throw Error('INVALID');
  if (payload.action === 'version') return {success:true,version};
  const active='已核實並啟用';
  const entries=sheetRows_(workbook,'疾病目錄',['疾病ID','中文名稱','來源版本','狀態','規則完整性','無需提問']).filter(r=>r['來源版本']===version && r['狀態']===active && r['規則完整性']==='完整');
  const questions=sheetRows_(workbook,'疾病提問',['提問ID','疾病ID','來源版本','狀態']);
  const rules=sheetRows_(workbook,'核保準則',['規則ID','疾病ID','產品ID','條件','結果','來源版本','PDF頁碼','狀態']);
  const products=sheetRows_(workbook,'產品分類',['產品ID','名稱','來源版本','PDF頁碼','狀態']);
  const available=[]; const seenIds=new Set();
  const unsafePresentation = value => /[%％]/.test(JSON.stringify(value));
  for (const d of entries) {
    const diseaseId=String(d['疾病ID']||'').trim(), nameZh=String(d['中文名稱']||'').trim();
    if (!diseaseId || !nameZh || seenIds.has(diseaseId)) throw Error('INVALID'); seenIds.add(diseaseId);
    if (d['無需提問']==='是') {
      if (questions.some(q=>q['疾病ID']===diseaseId && q['來源版本']===version)) continue;
      const relevant=rules.filter(r=>r['疾病ID']===diseaseId && r['來源版本']===version);
      if (!relevant.length || relevant.some(r=>r['狀態']!==active || r['條件']!=='所有情況' || !/^個別考慮\*?$/.test(String(r['結果'])) || !/^PDF第[1-9][0-9]*頁/.test(String(r['PDF頁碼'])))) continue;
      const categories=[];let valid=true;const seen=new Set();
      for (const rule of relevant) {
        const matches=products.filter(p=>p['產品ID']===rule['產品ID'] && p['來源版本']===version && p['狀態']===active);
        if (matches.length!==1 || !matches[0]['名稱'] || seen.has(rule['產品ID'])) {valid=false;break;}
        seen.add(rule['產品ID']);categories.push(String(matches[0]['名稱']));
      }
      if (valid && !unsafePresentation({nameZh,categories})) available.push({id:diseaseId,nameZh,categories,questions:[]});
    } else {
      try {
        const release=loadRelease_(workbook,version,[diseaseId]);
        if (!release.diseases[0].complete) continue;
        const displayQuestions=presentationQuestions_(release,[diseaseId]);
        if (unsafePresentation({nameZh,questions:displayQuestions,products:release.products})) continue;
        available.push({id:diseaseId,nameZh,release,questions:displayQuestions});
      } catch (_) { /* Incomplete data for one condition does not hide others. */ }
    }
  }
  if (payload.action==='getDiseases') return {success:true,version,diseases:available.map(d=>({id:d.id,nameZh:d.nameZh}))};
  if (payload.version!==version || !Array.isArray(payload.diseaseIds) || !payload.diseaseIds.length || payload.diseaseIds.length>20 || new Set(payload.diseaseIds).size!==payload.diseaseIds.length || payload.diseaseIds.some(x=>typeof x!=='string' || !available.some(d=>d.id===x))) throw Error('INVALID');
  const selected=payload.diseaseIds.map(id=>available.find(d=>d.id===id));
  const visibleQuestions=selected.flatMap(d=>d.questions);
  if (new Set(visibleQuestions.map(q=>q.id)).size!==visibleQuestions.length) throw Error('INVALID');
  if (payload.action==='getQuestions') return {success:true,version,questions:visibleQuestions};
  if (payload.action==='evaluate') {
    if (!payload.answers || typeof payload.answers!=='object' || Array.isArray(payload.answers) || Object.keys(payload.answers).some(key=>!visibleQuestions.some(q=>q.id===key))) throw Error('INVALID');
    const labels={'標準承保':'預期標準承保','可考慮標準承保':'可考慮承保，條件待定','額外保費':'可考慮承保，條件待定','不保事項':'可能有不保事項','擱置受保':'可能需要暫緩受保','拒絕受保':'預期未能承保','個別核保評估':'需個別核保評估','需進一步核保評估':'需個別核保評估'};
    const multipleConditions=selected.length>1, outcomes=[];
    for (const d of selected) {
      let result;
      if (d.release) {
        try { result=evaluateQuestionnaire_({diseaseIds:[d.id],answers:payload.answers},d.release).outcomes; }
        catch (_) { result=d.release.products.map(p=>({category:p.label,outcome:'需進一步核保評估'})); }
      } else result=d.categories.map(category=>({category,outcome:'需進一步核保評估'}));
      for (const row of result) outcomes.push({category:multipleConditions?d.nameZh+' — '+row.category:row.category,outcome:labels[row.outcome] || '需個別核保評估'});
    }
    return {success:true,version,outcomes,multipleConditions,perspectives:presentationPerspectives_(workbook,version,selected)};
  }
  throw Error('INVALID');
}
