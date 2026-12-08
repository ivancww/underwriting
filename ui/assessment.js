/* The service must authenticate every request and return only verified data. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AvaAssessment = factory();
})(typeof globalThis === 'object' ? globalThis : this, function() {
  'use strict';
  function matches(condition, answers) {
    if (!condition) return true;
    if (condition.op === 'all' || condition.op === 'any') {
      if (!Array.isArray(condition.items) || !condition.items.length) return false;
      return condition.op === 'all' ? condition.items.every(x => matches(x, answers)) : condition.items.some(x => matches(x, answers));
    }
    if (condition.op !== 'eq' || typeof condition.field !== 'string' || !Object.hasOwn(answers, condition.field)) return false;
    return answers[condition.field] === condition.value;
  }
  function questionState(questions, answers) {
    const visible = [], clean = Object.create(null), seen = new Set();
    let ready = true;
    for (const q of questions) {
      if (!q || typeof q.id !== 'string' || !q.id || seen.has(q.id) || !['choice','date','number'].includes(q.type) || typeof q.required !== 'boolean') throw new TypeError('Invalid question');
      seen.add(q.id);
      if (!matches(q.when, clean)) continue;
      visible.push(q);
      const value = answers[q.id];
      if (value === undefined || value === '') { if (q.required) ready = false; continue; }
      let valid = false;
      if (q.type === 'choice') valid = Array.isArray(q.options) && q.options.some(o => o && typeof o.value === 'string' && o.value === value);
      if (q.type === 'number') valid = typeof value === 'number' && Number.isFinite(value);
      if (q.type === 'date' && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) { const d = new Date(value + 'T00:00:00Z'); valid = !Number.isNaN(d.valueOf()) && d.toISOString().slice(0,10) === value; }
      if (!valid) { ready = false; continue; }
      clean[q.id] = value;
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
