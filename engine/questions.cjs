'use strict';
// Server-side prototype: all configuration must come from a trusted source.
const {predicate, UNKNOWN} = require('./evaluator.cjs');
function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
function validAnswer(q, value) {
  if (value === 'unknown') return q.allowUnknown === true;
  if (q.type === 'choice') return Array.isArray(q.options) && q.options.includes(value) && value !== 'unknown';
  if (q.type === 'date') return isDate(value);
  if (q.type === 'number') return typeof value === 'number' && Number.isFinite(value);
  return false;
}
function buildQuestionState({questions, answers}) {
  if (!Array.isArray(questions) || !answers || typeof answers !== 'object' || Array.isArray(answers)) return {ready:false, visible:[], sanitized:{}};
  const visible = [], sanitized = Object.create(null), ids = new Set();
  let ready = true;
  for (const q of questions) {
    if (!q || typeof q.id !== 'string' || !q.id || ids.has(q.id) || !['choice','date','number'].includes(q.type) || typeof q.required !== 'boolean') return {ready:false, visible:[], sanitized:{}};
    ids.add(q.id);
    // Visibility is evaluated only against already visible validated answers,
    // so stale hidden answers cannot enable later questions or affect results.
    const condition = q.when == null ? true : predicate(q.when, sanitized);
    if (condition === UNKNOWN) {ready = false; continue;}
    if (!condition) continue;
    visible.push(q.id);
    const value = answers[q.id];
    if (value === undefined || value === null || value === '') {if (q.required) ready = false; continue;}
    if (!validAnswer(q, value)) {ready = false; continue;}
    sanitized[q.id] = value;
    if (value === 'unknown') ready = false;
  }
  return {ready,visible,sanitized:{...sanitized}};
}
module.exports = {buildQuestionState};
