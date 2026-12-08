/**
 * AVA Underwriting administrative status endpoint (development only).
 * No public dataset, underwriting rules or customer assessment endpoint.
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
    if (!payload || !['adminStatus','adminDirectory'].includes(payload.action) || typeof payload.adminSessionProof !== 'string' || !payload.adminSessionProof || payload.adminSessionProof.length > 4096) throw Error('DENIED');
    authorizeAdmin_(payload.adminSessionProof);
    const id = PropertiesService.getScriptProperties().getProperty('UNDERWRITING_SHEET_ID');
    if (!id) throw Error('DENIED');
    const workbook = SpreadsheetApp.openById(id);
    if (payload.action === 'adminDirectory') return jsonResponse_({success:true,diseases:readVerifiedDirectory_(workbook)});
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
function authorizeAdmin_(proof) {
  const url = PropertiesService.getScriptProperties().getProperty('AVA_PLATFORM_ENDPOINT');
  if (!url || !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)) throw Error('DENIED');
  const response = UrlFetchApp.fetch(url, {
    method:'post', contentType:'application/json', muteHttpExceptions:true,
    payload:JSON.stringify({action:'verifyAdminSession',appId:UNDERWRITING_APP_ID,operation:'official-read',adminSessionProof:proof})
  });
  if (response.getResponseCode() !== 200) throw Error('DENIED');
  const result = JSON.parse(response.getContentText());
  if (!result || result.success !== true || result.appId !== UNDERWRITING_APP_ID || result.contract !== 'ava-admin-session-v1' || result.operation !== 'official-read' || !Number.isFinite(Date.parse(result.expiresAt)) || Date.parse(result.expiresAt) <= Date.now()) throw Error('DENIED');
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
    if (String(row[idx['狀態']]).trim() !== '已核實') continue;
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
  return request.productIds.map(productId => {
    const rules = release.rules.filter(r => r && r.diseaseId === request.diseaseIds[0] && r.productId === productId);
    if (!rules.length || rules.some(r => r.status !== 'active' || r.verified !== true || r.sourceVersion !== release.sourceVersion || !Number.isInteger(r.sourcePage) || r.sourcePage < 1 || typeof r.reviewer !== 'string' || !r.reviewer.trim() || !allowed.includes(r.outcome) || !r.condition || typeof r.condition !== 'object' || (r.exception != null && r.exception !== '') || (r.exceptionId != null && r.exceptionId !== ''))) return {productId,outcome:fallback};
    const states = rules.map(r => matchCondition_(r.condition, request.answers, 0));
    if (states.includes(null)) return {productId,outcome:fallback};
    const matches = rules.filter((_, i) => states[i] === true);
    return {productId,outcome:matches.length === 1 ? matches[0].outcome : fallback};
  });
}
// null means unknown; never turn missing input or unsupported predicates into false.
function matchCondition_(p, answers, depth) {
  if (!p || typeof p !== 'object' || Array.isArray(p) || depth > 16) return null;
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
function validateQuestionnaire_(diseaseIds, answers, questions) {
  if (!Array.isArray(diseaseIds) || !diseaseIds.length || diseaseIds.length > 20 || diseaseIds.some(x => typeof x !== 'string' || !x) || new Set(diseaseIds).size !== diseaseIds.length || !answers || typeof answers !== 'object' || Array.isArray(answers) || !Array.isArray(questions)) throw Error('INVALID');
  const selected = new Set(diseaseIds), seen = new Set(), clean = Object.create(null);
  const selectedQuestions = questions.filter(q => q && selected.has(q.diseaseId));
  if (diseaseIds.some(id => !selectedQuestions.some(q => q.diseaseId === id))) throw Error('INVALID');
  for (const q of selectedQuestions) {
    if (typeof q.id !== 'string' || !q.id || seen.has(q.id) || !['choice','date','number'].includes(q.type) || typeof q.required !== 'boolean' || q.status !== 'active' || q.verified !== true) throw Error('INVALID');
    seen.add(q.id);
    const visible = q.when == null ? true : matchCondition_(q.when, clean, 0);
    if (visible === null) throw Error('INVALID');
    if (!visible) continue;
    if (!Object.prototype.hasOwnProperty.call(answers,q.id) || answers[q.id] === '') { if (q.required) throw Error('INVALID'); continue; }
    const value = answers[q.id];
    if (value === 'unknown') throw Error('INVALID');
    let valid = false;
    if (q.type === 'choice') valid = Array.isArray(q.options) && q.options.length > 0 && q.options.every(o => typeof o === 'string' && o !== '') && new Set(q.options).size === q.options.length && typeof value === 'string' && q.options.includes(value);
    if (q.type === 'number') valid = typeof value === 'number' && Number.isFinite(value);
    if (q.type === 'date') valid = validIsoDate_(value);
    if (!valid) throw Error('INVALID');
    clean[q.id] = value;
  }
  return clean;
}

/** Only call with a release from an authenticated, version-pinned loader. */
function evaluateQuestionnaire_(request, release) {
  if (!request || !release || release.status !== 'active' || !Array.isArray(release.questions) || !Array.isArray(release.products) || !release.products.length || release.products.some(p => !p || typeof p.id !== 'string' || !p.id || typeof p.label !== 'string' || !p.label.trim()) || new Set(release.products.map(p => p.id)).size !== release.products.length) throw Error('INVALID');
  const answers = validateQuestionnaire_(request.diseaseIds, request.answers, release.questions);
  const outcomes = evaluateRelease_({diseaseIds:request.diseaseIds, productIds:release.products.map(p => p.id), answers}, release);
  return {outcomes:outcomes.map((result, i) => ({category:release.products[i].label, outcome:result.outcome}))};
}
