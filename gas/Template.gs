/**
 * Empty template helper only. Not a web app, not an authorization layer,
 * and not safe for confidential data until access and processing are approved.
 * Call manually from a private test project with a new empty spreadsheet.
 * Never publish this function as an unauthenticated endpoint.
 */
const TEMPLATE_SCHEMA = Object.freeze({
  '疾病分類': ['category_id','name_zh','name_en','sort_order','source_version','pdf_page','status'],
  '疾病目錄': ['disease_id','category_id','name_zh','name_en','aliases','source_version','pdf_page','status'],
  '疾病提問': ['question_id','disease_id','prompt','type','required','visibility_condition','source_version','pdf_page','status'],
  '提問選項': ['option_id','question_id','label','value','sort_order','source_version','pdf_page','status'],
  '核保準則': ['rule_id','disease_id','product_id','condition','outcome','exception_id','source_version','pdf_page','status','reviewer','approver','reviewed_at','approved_at'],
  '核保要求': ['requirement_id','rule_id','type','condition','source_version','pdf_page','status'],
  '產品分類': ['product_id','category_id','name','applicability','source_version','pdf_page','status'],
  '醫生與核保角度': ['disease_id','doctor_text','insurer_text','source_version','pdf_page','status','reviewer','approver'],
  '文件版本': ['source_version','source_id','source_hash','status','reviewer','approver','activated_at'],
  '系統設定': ['key','value']
});
function initializeBlankTemplate_(spreadsheet) {
  if (!spreadsheet || typeof spreadsheet.getSheetByName !== 'function') throw new Error('Spreadsheet required');
  const names = Object.keys(TEMPLATE_SCHEMA);
  // Refuse the entire operation before inserting anything if a target exists.
  for (const name of names) if (spreadsheet.getSheetByName(name)) throw new Error('Target tab already exists');
  for (const name of names) {
    const sheet = spreadsheet.insertSheet(name);
    const header = TEMPLATE_SCHEMA[name];
    sheet.getRange(1,1,1,header.length).setValues([header]);
    sheet.setFrozenRows(1);
  }
  return names.length;
}
