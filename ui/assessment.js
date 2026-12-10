/* The service must authenticate every request and return only verified data. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AvaAssessment = factory();
})(typeof globalThis === 'object' ? globalThis : this, function() {
  'use strict';
  function isDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T00:00:00Z');
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0,10) === value;
  }
  // Keep visibility semantics aligned with the server; null means unresolved.
  function matches(condition, answers, depth = 0) {
    if (condition == null) return depth === 0 ? true : null;
    if (typeof condition !== 'object' || Array.isArray(condition) || depth > 16) return null;
    if (condition.op === 'all' || condition.op === 'any') {
      if (!Array.isArray(condition.items) || !condition.items.length || condition.items.length > 100) return null;
      const values = condition.items.map(x => matches(x, answers, depth + 1));
      if (condition.op === 'all') return values.includes(false) ? false : values.includes(null) ? null : true;
      return values.includes(true) ? true : values.includes(null) ? null : false;
    }
    if (condition.op === 'not') { const v = matches(condition.item, answers, depth + 1); return v === null ? null : !v; }
    if (typeof condition.field !== 'string' || !Object.hasOwn(answers, condition.field)) return null;
    const a = answers[condition.field], b = condition.value;
    const scalar = x => typeof x === 'string' || typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x));
    if (!scalar(a) || !scalar(b) || a === '' || a === 'unknown' || typeof a !== typeof b) return null;
    if (condition.op === 'eq') return a === b;
    if (condition.op === 'ne') return a !== b;
    if (['date_lt','date_lte','date_gt','date_gte'].includes(condition.op)) {
      if (!isDate(a) || !isDate(b)) return null;
      if (condition.op === 'date_lt') return a < b;
      if (condition.op === 'date_lte') return a <= b;
      if (condition.op === 'date_gt') return a > b;
      return a >= b;
    }
    if (typeof a !== 'number') return null;
    if (condition.op === 'lt') return a < b;
    if (condition.op === 'lte') return a <= b;
    if (condition.op === 'gt') return a > b;
    if (condition.op === 'gte') return a >= b;
    return null;
  }
  function questionState(questions, answers) {
    const visible = [], clean = Object.create(null), conditionAnswers = Object.create(null), seen = new Set();
    let ready = true, unknownSeen = false;
    for (const q of questions) {
      if (!q || typeof q.id !== 'string' || !q.id || typeof q.prompt !== 'string' || !q.prompt.trim() || seen.has(q.id) || !['choice','date','number'].includes(q.type) || typeof q.required !== 'boolean' || (q.type === 'choice' && (!Array.isArray(q.options) || !q.options.length || q.options.some(o => !o || typeof o.value !== 'string' || !o.value || typeof o.label !== 'string' || !o.label.trim()) || new Set(q.options.map(o => o.value)).size !== q.options.length))) throw new TypeError('Invalid question');
      seen.add(q.id);
      const condition = matches(q.when, conditionAnswers);
      if (condition === null) { if (!unknownSeen) ready = false; continue; }
      if (!condition) continue;
      visible.push(q);
      const value = answers[q.id];
      if (value === undefined || value === '') { if (q.required) ready = false; continue; }
      let valid = false;
      if (q.type === 'choice') valid = Array.isArray(q.options) && q.options.some(o => o && typeof o.value === 'string' && o.value === value);
      if (q.type === 'number') valid = typeof value === 'number' && Number.isFinite(value);
      if (q.type === 'date') valid = isDate(value);
      if (!valid) { ready = false; continue; }
      clean[q.id] = value;
      const option = q.type === 'choice' ? q.options.find(o=>o.value===value) : null;
      const unknown = !!option && option.indeterminate === true;
      conditionAnswers[q.id] = unknown ? 'unknown' : value;
      if (unknown) unknownSeen = true;
      if (value === 'unknown' && !unknown) ready = false;
    }
    return {visible, answers:{...clean}, ready};
  }
  // A service is deliberately injected; no unauthenticated public endpoint is assumed.
  function createAssessment(service) {
    if (!service || ['directory','questions','evaluate'].some(k => typeof service[k] !== 'function')) throw new TypeError('Authenticated service required');
    let selected = [], questions = [], answers = {};
    return Object.freeze({
      directory: () => service.directory(),
      async select(ids) {
        if (!Array.isArray(ids) || !ids.length || ids.some(id => typeof id !== 'string' || !id) || new Set(ids).size !== ids.length) throw new TypeError('Invalid selection');
        const result = await service.questions([...ids]);
        if (!Array.isArray(result)) throw new TypeError('Invalid questions');
        questionState(result, {});
        selected = [...ids]; questions = result; answers = {};
        return questionState(questions, answers);
      },
      answer(id, value) { if (!questions.some(q => q.id === id)) throw new TypeError('Unknown question'); answers[id] = value; const state = questionState(questions, answers); answers = state.answers; return state; },
      async evaluate() { const state = questionState(questions, answers); if (!selected.length || !state.ready) throw new Error('Incomplete assessment'); return service.evaluate({diseaseIds:[...selected],answers:state.answers}); }
    });
  }
  return Object.freeze({questionState, createAssessment});
});
