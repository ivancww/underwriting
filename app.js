'use strict';
(() => {
  const entry = document.querySelector('#entry');
  const directory = document.querySelector('#directory');
  const questions = document.querySelector('#questions');
  const results = document.querySelector('#results');
  const back = document.querySelector('#back');
  const progress = document.querySelector('#progress');
  const status = document.querySelector('#directory-status');
  const list = document.querySelector('#disease-list');
  const form = document.querySelector('#disease-form');
  const qform = document.querySelector('#question-form');
  const qlist = document.querySelector('#question-list');
  const qstatus = document.querySelector('#question-status');
  let step = 'entry', assessment, questionState, pending = false, generation = 0;
  const unavailable = '疾病目錄及核保準則尚未完成來源核對，暫時未能進行評估。';
  function show(name) {
    step = name;
    for (const [section, id] of [[entry,'entry'],[directory,'directory'],[questions,'questions'],[results,'results']]) section.hidden = id !== name;
    back.hidden = name === 'entry' || name === 'directory';
    progress.textContent = ({entry:'',directory:'健康狀況',questions:'健康問題',results:'初步結果'})[name];
    const heading = document.querySelector('#' + name + ' h1');
    if (heading) { heading.tabIndex = -1; heading.focus({preventScroll:true}); }
  }
  function node(tag, text, className) {
    const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (className) el.className = className; return el;
  }
  function displayQuestions(state) {
    questionState = state;
    qlist.replaceChildren();
    if (!state.visible.length && state.ready) qlist.append(node('p','這項資料毋須額外問題。'));
    for (const q of state.visible) {
      const field = node('div', undefined, 'ava-field question-field');
      const label = node('label', q.prompt, 'ava-label');
      const input = q.type === 'choice' ? node('select') : node('input');
      input.id = 'question-' + q.id; input.className = 'ava-input'; input.required = q.required; label.htmlFor = input.id;
      if (q.type === 'choice') {
        const placeholder = node('option', '請選擇'); placeholder.value = ''; input.append(placeholder);
        for (const option of q.options) { const item = node('option', option.label); item.value = option.value; input.append(item); }
      } else { input.type = q.type; if (q.type === 'number') input.step = 'any'; }
      if (Object.hasOwn(state.answers, q.id)) input.value = String(state.answers[q.id]);
      input.addEventListener('change', () => {
        document.documentElement.dataset.avaAssessmentDirty = 'true';
        const value = input.value === '' ? '' : q.type === 'number' ? Number(input.value) : input.value;
        displayQuestions(assessment.answer(q.id, value));
      });
      field.append(label, input); qlist.append(field);
    }
    qstatus.textContent = ''; qform.querySelector('button[type="submit"]').disabled = !state.ready;
  }
  async function loadDirectory() {
    const id = ++generation; status.textContent = '正在載入…'; list.replaceChildren(); form.hidden = true;
    try {
      // Only presentation data is requested; the service rejects unavailable entries.
      assessment = AvaAssessment.createAssessment(window.AvaUnderwritingService);
      const diseases = await assessment.directory();
      if (id !== generation) return;
      if (!Array.isArray(diseases) || !diseases.length || diseases.some(d => !d || typeof d.id !== 'string' || !d.id || typeof d.nameZh !== 'string' || !d.nameZh.trim()) || new Set(diseases.map(d => d.id)).size !== diseases.length) throw Error('Invalid directory');
      for (const d of diseases) {
        const label = node('label', undefined, 'disease-option'); const checkbox = node('input'); checkbox.type = 'checkbox'; checkbox.name = 'disease'; checkbox.value = d.id;
        label.append(checkbox, node('span', d.nameZh)); list.append(label);
      }
      status.textContent = '可選擇多項健康狀況。'; form.hidden = false;
    } catch (_) { if (id === generation) status.textContent = unavailable; }
  }
  const params = new URLSearchParams(location.search);
  if (params.get('avaEntry') === 'admin') { entry.replaceChildren(node('h1','此功能尚未啟用')); }
  else { show('directory'); loadDirectory(); }
  document.querySelector('#basics')?.addEventListener('submit', event => {
    event.preventDefault(); if (!event.currentTarget.reportValidity()) return;
    show('directory'); loadDirectory();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault(); if (pending) return;
    const ids = Array.from(form.querySelectorAll('input[name="disease"]:checked'), x => x.value);
    if (!ids.length) { status.textContent = '請至少選擇一項健康狀況。'; return; }
    document.documentElement.dataset.avaAssessmentDirty = 'true';
    const id = ++generation; pending = true; form.querySelector('button').disabled = true;
    try { const state = await assessment.select(ids); if (id !== generation) return; displayQuestions(state); show('questions'); }
    catch (_) { if (id === generation) status.textContent = unavailable; }
    finally { pending = false; form.querySelector('button').disabled = false; }
  });
  qform.addEventListener('submit', async event => {
    event.preventDefault(); if (pending || !questionState.ready) return;
    const id = ++generation; pending = true; qform.querySelector('button').disabled = true;
    try {
      const data = await assessment.evaluate(); if (id !== generation) return;
      const view = AvaUnderwritingResults.createResultsView(document, data, () => {
        ++generation;
        assessment = undefined; questionState = undefined;
        document.documentElement.dataset.avaAssessmentDirty = 'false';
        window.dispatchEvent(new Event('ava-underwriting-assessment-cleared'));
        list.replaceChildren(); qlist.replaceChildren(); results.replaceChildren();
        form.reset(); qform.reset(); document.querySelector('#basics')?.reset();
        show('directory'); loadDirectory();
      });
      results.replaceChildren(view); show('results');
    } catch (_) { if (id === generation) qstatus.textContent = '暫時未能完成評估，請稍後再試。'; }
    finally { pending = false; qform.querySelector('button').disabled = !questionState.ready; }
  });
  back.addEventListener('click', () => { ++generation; if (step === 'directory') show('entry'); else if (step === 'questions') show('directory'); else if (step === 'results') show('questions'); });
  document.querySelector('#admin').addEventListener('click', () => { document.querySelector('#admin-message').hidden = false; });
})();
