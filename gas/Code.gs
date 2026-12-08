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
function doGet() { return jsonResponse_({success:false,error:'UNAVAILABLE'}); }
function doPost(e) {
  try {
    const payload = JSON.parse(e && e.postData && e.postData.contents || '{}');
    if (!['adminStatus','adminDirectory'].includes(payload.action) || typeof payload.adminSessionProof !== 'string' || !payload.adminSessionProof || payload.adminSessionProof.length > 4096) throw Error('DENIED');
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
