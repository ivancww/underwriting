'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createResultsView} = require('../ui/results.js');
class Element {
  constructor(tag) { this.tag=tag;this.children=[];this.attrs={};this.handlers={};this.open=false; }
  append(...nodes) {this.children.push(...nodes)}
  setAttribute(key,value) {this.attrs[key]=value}
  addEventListener(event,callback) {this.handlers[event]=callback}
  querySelector(tag) {return this.children.find(c=>c.tag===tag) || this.children.map(c=>c.querySelector(tag)).find(Boolean) || null}
  all(tag) {return [...(this.tag===tag?[this]:[]),...this.children.flatMap(c=>c.all(tag))]}
}
const doc={createElement:tag=>new Element(tag)};
const data={outcomes:[{category:'Synthetic X',outcome:'需進一步核保評估'}],perspectives:[{disease:'Synthetic condition',doctor:'Doctor example',insurer:'Insurer example'}]};
test('synthetic results render two perspective cards collapsed with fixed shortcuts',()=>{
  const view=createResultsView(doc,data);
  assert.equal(view.querySelector('details').open,false);
  assert.deepEqual(view.all('h3').map(e=>e.textContent),['醫生角度','保險公司角度']);
  assert.deepEqual(view.all('a').map(e=>e.href),['https://ivancww.github.io/medical/?avaEntry=frontend','https://ivancww.github.io/critical-illness-/?avaEntry=frontend']);
});
test('starting a new synthetic assessment collapses the section',()=>{
  let restarted=false; const view=createResultsView(doc,data,()=>{restarted=true});
  view.querySelector('details').open=true; view.querySelector('button').handlers.click();
  assert.equal(view.querySelector('details').open,false); assert.equal(restarted,true);
});
test('unrecognized results and incomplete perspectives fail closed',()=>{
  assert.throws(()=>createResultsView(doc,{outcomes:[{category:'X',outcome:'unknown'}]}));
  assert.throws(()=>createResultsView(doc,{...data,perspectives:[{disease:'X',doctor:'',insurer:'X'}]}));
});
test('untrusted supplied strings are rendered as text',()=>{
  const bad='<img src=x onerror=alert(1)>'; const view=createResultsView(doc,{outcomes:[{category:bad,outcome:'個別核保評估'}]});
  assert.equal(view.all('h2')[0].textContent,bad); assert.equal(view.all('img').length,0);
});

test('all internal outcomes map to the six approved concise labels without details',()=>{
  const cases=[['標準承保','預期標準承保'],['可考慮標準承保','可考慮承保，條件待定'],['額外保費','可考慮承保，條件待定'],['不保事項','可能有不保事項'],['擱置受保','可能需要暫緩受保'],['拒絕受保','預期未能承保'],['個別核保評估','需個別核保評估'],['需進一步核保評估','需個別核保評估']];
  for(const [internal,expected] of cases){
    const view=createResultsView(doc,{outcomes:[{category:'Synthetic X',outcome:internal,loading:'123%',conditions:'secret condition'}]});
    const text=view.all('p').map(x=>x.textContent).join(' ');
    assert.ok(text.includes(expected)); assert.ok(!text.includes('123%')); assert.ok(!text.includes('secret condition'));
  }
});

test('multiple-condition result explicitly requires individual combined assessment',()=>{
 const view=createResultsView(doc,{outcomes:[{category:'Example',outcome:'標準承保'}],multipleConditions:true});
 assert.ok(view.all('p').some(e=>e.textContent.includes('合併影響需個別核保評估')));
});
