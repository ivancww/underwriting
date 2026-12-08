/*
 * Presentation prototype, not wired to the public frontend or any endpoint.
 * Authentication, source verification and correctness belong on the server.
 * Never infer authorization or rule validity from this component.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AvaUnderwritingResults = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const LINKS = Object.freeze([
    {label:'Medical', href:'https://ivancww.github.io/medical/?avaEntry=frontend'},
    {label:'Critical Illness', href:'https://ivancww.github.io/critical-illness-/?avaEntry=frontend'}
  ]);
  // Display mapping only: does not validate or replace the original backend rules.
  const displayOutcomes = Object.freeze({
    '預期標準承保':'預期標準承保',
    '可考慮承保，條件待定':'可考慮承保，條件待定',
    '可能有不保事項':'可能有不保事項',
    '可能需要暫緩受保':'可能需要暫緩受保',
    '預期未能承保':'預期未能承保',
    '需個別核保評估':'需個別核保評估',
    '標準承保':'預期標準承保',
    '可考慮標準承保':'可考慮承保，條件待定',
    '額外保費':'可考慮承保，條件待定',
    '不保事項':'可能有不保事項',
    '擱置受保':'可能需要暫緩受保',
    '拒絕受保':'預期未能承保',
    '個別核保評估':'需個別核保評估',
    '需進一步核保評估':'需個別核保評估'
  });
  function node(doc, tag, className, text) {
    const el = doc.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function createResultsView(doc, data, onNewAssessment) {
    if (!doc || !data || !Array.isArray(data.outcomes) || !data.outcomes.length ||
      data.outcomes.some(x => !x || typeof x.category !== 'string' || !x.category.trim() || !Object.hasOwn(displayOutcomes, x.outcome))) {
      throw new TypeError('An outcome list with recognized outcome types is required');
    }
    const section = node(doc,'section','ava-card results-view');
    const title = node(doc,'h1','', '預期核保結果');
    section.append(title);
    const list = node(doc,'div','results-list');
    for (const result of data.outcomes) {
      const card = node(doc,'article','ava-card result-item');
      card.append(node(doc,'h2','',result.category), node(doc,'p','result-outcome',displayOutcomes[result.outcome]));
      list.append(card);
    }
    section.append(list);
    if (data.multipleConditions === true) section.append(node(doc,'p','results-disclaimer','各項狀況分別查閱；多項狀況的合併影響需個別核保評估。'));
    section.append(node(doc,'p','results-disclaimer','以上只屬初步預期，最終核保結果以保險公司審核為準。'));
    // Only show disease-specific copy when separately supplied. Do not invent it.
    if (Array.isArray(data.perspectives) && data.perspectives.length) {
      if (data.perspectives.some(p => !p || [p.disease,p.doctor,p.insurer].some(v => typeof v !== 'string' || !v.trim()))) throw new TypeError('Incomplete disease perspective');
      const details = node(doc,'details','perspectives');
      details.open = false;
      details.append(node(doc,'summary','', '醫生與保險公司的角度'));
      for (const p of data.perspectives) {
        const block = node(doc,'section','perspective-disease');
        block.append(node(doc,'h2','',p.disease));
        const grid = node(doc,'div','perspective-grid');
        for (const [label, text] of [['醫生角度',p.doctor],['保險公司角度',p.insurer]]) {
          const card = node(doc,'article','ava-card');
          card.append(node(doc,'h3','',label),node(doc,'p','',text));
          grid.append(card);
        }
        block.append(grid); details.append(block);
      }
      section.append(details);
    }
    const shortcuts = node(doc,'nav','results-shortcuts');
    shortcuts.setAttribute('aria-label','相關保障');
    for (const link of LINKS) {
      const a = node(doc,'a','ava-card ava-card--interactive',link.label);
      a.href = link.href; shortcuts.append(a);
    }
    section.append(shortcuts);
    const restart = node(doc,'button','ava-button ava-button--secondary','開始新評估');
    restart.type = 'button';
    restart.addEventListener('click', () => {
      const detail = section.querySelector('details');
      if (detail) detail.open = false;
      if (typeof onNewAssessment === 'function') onNewAssessment();
    });
    section.append(restart);
    return section;
  }
  return Object.freeze({createResultsView});
});
