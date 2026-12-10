'use strict';
// Generic server-side prototype only. No official rule data is shipped or activated.
const UNKNOWN = Symbol('unknown');
const FALLBACK = '需進一步核保評估';
const OUTCOMES = new Set(['標準承保', '可考慮標準承保', '額外保費', '不保事項', '擱置受保', '拒絕受保', '個別核保評估', FALLBACK]);
function isScalar(x) { return typeof x === 'string' || typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x)); }
function predicate(p, answers, depth = 0) {
  if (!p || typeof p !== 'object' || Array.isArray(p) || depth > 16) return UNKNOWN;
  if (p.op === 'all' || p.op === 'any') {
    if (!Array.isArray(p.items) || p.items.length === 0 || p.items.length > 100) return UNKNOWN;
    const r = p.items.map(item => predicate(item, answers, depth + 1));
    if (p.op === 'all') return r.includes(false) ? false : r.includes(UNKNOWN) ? UNKNOWN : true;
    return r.includes(true) ? true : r.includes(UNKNOWN) ? UNKNOWN : false;
  }
  if (p.op === 'not') { const x = predicate(p.item, answers, depth + 1); return x === UNKNOWN ? x : !x; }
  if (typeof p.field !== 'string' || !Object.hasOwn(answers, p.field)) return UNKNOWN;
  const a = answers[p.field];
  if (!isScalar(a) || a === '' || a === 'unknown' || !isScalar(p.value)) return UNKNOWN;
  if (typeof a !== typeof p.value) return UNKNOWN;
  if (p.op === 'eq') return a === p.value;
  if (p.op === 'ne') return a !== p.value;
  // Numeric comparisons apply to numbers only; date boundaries require a separately
  // specified, reviewed operator and are intentionally unsupported.
  if (typeof a !== 'number') return UNKNOWN;
  if (p.op === 'lt') return a < p.value;
  if (p.op === 'lte') return a <= p.value;
  if (p.op === 'gt') return a > p.value;
  if (p.op === 'gte') return a >= p.value;
  return UNKNOWN;
}
function validRule(r, version) {
  return r && r.status === 'active' && r.verified === true && r.approved === true &&
    typeof r.reviewer === 'string' && r.reviewer.trim() !== '' &&
    typeof r.approver === 'string' && r.approver.trim() !== '' &&
    r.reviewer !== r.approver && r.sourceVersion === version &&
    Number.isInteger(r.sourcePage) && r.sourcePage > 0 &&
    typeof r.diseaseId === 'string' && r.diseaseId !== '' &&
    typeof r.productId === 'string' && r.productId !== '' &&
    OUTCOMES.has(r.outcome) && r.condition && typeof r.condition === 'object';
}
function evaluate({diseaseIds, productIds, answers, dataset}) {
  if (!Array.isArray(productIds) || productIds.some(x => typeof x !== 'string' || !x) || new Set(productIds).size !== productIds.length) return [];
  const fallback = () => productIds.map(productId => ({productId, outcome: FALLBACK}));
  if (!Array.isArray(diseaseIds) || diseaseIds.length !== 1 || typeof diseaseIds[0] !== 'string' || !diseaseIds[0] || !answers || typeof answers !== 'object' || Array.isArray(answers) || !dataset || dataset.releaseStatus !== 'active' || typeof dataset.sourceVersion !== 'string' || !dataset.sourceVersion || !Array.isArray(dataset.rules)) return fallback();
  return productIds.map(productId => {
    const rules = dataset.rules.filter(r => r && r.diseaseId === diseaseIds[0] && r.productId === productId);
    // Reject the entire relevant set when any rule is unapproved, malformed or
    // indeterminate: a potentially competing exception cannot be ignored.
    if (!rules.length || rules.some(r => !validRule(r, dataset.sourceVersion))) return {productId, outcome: FALLBACK};
    const matches = rules.map(r => [r, predicate(r.condition, answers)]);
    if (matches.some(([, state]) => state === UNKNOWN)) return {productId, outcome: FALLBACK};
    const applicable = matches.filter(([, state]) => state === true);
    if (applicable.length !== 1) return {productId, outcome: FALLBACK};
    // Details, percentages and evidence are deliberately not returned: their
    // safe semantics and source-validation contract have not been implemented.
    return {productId, outcome: applicable[0][0].outcome};
  });
}
module.exports = {evaluate, predicate, UNKNOWN, FALLBACK};
