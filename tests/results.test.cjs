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
