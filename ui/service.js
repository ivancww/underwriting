(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else if (!root.AvaUnderwritingService) root.AvaUnderwritingService = factory(root.fetch.bind(root));
})(typeof globalThis === 'object' ? globalThis : this, function(fetchFn) {
  'use strict';
  const endpoint = 'https://script.google.com/macros/s/AKfycbxw7i0YCGtmcwY4DwhTTlylIgs_AlqBOS60EZ8_H8OVoRJu8dFIgYeqD9L5LNviiWu_Ng/exec';
  let version;
  async function call(body) {
    const response = await fetchFn(endpoint, {method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body),credentials:'omit',cache:'no-store',redirect:'follow'});
    if (!response.ok) throw Error('UNAVAILABLE');
    const value = await response.json();
    if (!value || value.success !== true || typeof value.version !== 'string' || !value.version) throw Error('UNAVAILABLE');
    return value;
  }
  return Object.freeze({
    async directory() { const data=await call({action:'getDiseases'});if(!Array.isArray(data.diseases)) throw Error('UNAVAILABLE');version=data.version;return data.diseases; },
    async questions(diseaseIds) { if(!version) throw Error('UNAVAILABLE');const data=await call({action:'getQuestions',version,diseaseIds});if(data.version!==version || !Array.isArray(data.questions)) throw Error('UNAVAILABLE');return data.questions; },
    async evaluate({diseaseIds,answers}) { if(!version) throw Error('UNAVAILABLE');const data=await call({action:'evaluate',version,diseaseIds,answers});if(data.version!==version || !Array.isArray(data.outcomes)) throw Error('UNAVAILABLE');const perspectives=Array.isArray(data.perspectives)?data.perspectives.filter(p=>p && [p.disease,p.doctor,p.insurer].every(x=>typeof x==='string' && x.trim())).map(p=>({disease:p.disease,doctor:p.doctor,insurer:p.insurer})):[];return {outcomes:data.outcomes,multipleConditions:data.multipleConditions===true,perspectives}; }
  });
});
