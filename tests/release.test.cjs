'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const {compare,readPublished,updateMode}=require('../ui/release.js');
function version(v,published=true) {return {id:'underwriting-v'+v,version:v,date:'2026-12-09',title:'版本',changes:['示例'],published};}
function manifest(v, ...releases) {
 const c=releases.find(r=>r.version===v);return {appId:'underwriting',version:v,releaseId:'underwriting@'+v,
  published:c?.published??false,publishedAt:c?.date,title:c?.title,changes:c?.changes,releases};
}
test('semver comparisons are numeric and invalid versions are rejected',()=>{
 assert.equal(compare('1.10.0','1.2.0'),1);assert.equal(compare('1.1.0','1.1.0'),0);assert.equal(compare('1.01.0','1.1.0'),null);
});
test('first install, updates once, offline and confirmed stale shell',()=>{
 const r=manifest('1.10.0',version('1.9.0'),version('1.10.0'),version('1.8.0'));
 assert.equal(updateMode('1.10.0',null,r).kind,'baseline');assert.equal(updateMode('1.10.0','1.10.0',r).kind,'none');
 assert.deepEqual(updateMode('1.10.0','1.8.0',r).notes.map(x=>x.version),['1.10.0','1.9.0']);
 assert.equal(updateMode('1.8.0','1.8.0',r).kind,'required');assert.equal(updateMode('1.10.0','1.8.0',null).kind,'none');
});
test('draft notes, wrong app and malformed metadata cannot lock a shell',()=>{
 const hidden=manifest('1.10.0',version('1.10.0',false));
 assert.equal(updateMode('1.8.0','1.8.0',hidden).kind,'none');
 assert.deepEqual(readPublished({...hidden,appId:'mpf',releases:[version('1.10.0')]}),[]);
 assert.deepEqual(readPublished(manifest('1.10.0',version('1.10.0'),version('1.10.0'))),[]);
});
test('draft metadata and visible shell version agree',()=>{
 const release=JSON.parse(fs.readFileSync('app-release.json','utf8'));const index=fs.readFileSync('index.html','utf8');
 const visible=index.match(/id="app-version" data-version="([^"]+)">v([^<]+)</);
 assert.equal(visible[1],visible[2]); assert.equal(visible[1],release.version);
 assert.ok(release.releases.some(r=>r.version===release.version));
 assert.ok(release.releases.every(r=>typeof r.published==='boolean'));
 assert.equal(release.releaseId,'underwriting@'+release.version);
 assert.equal(release.published===true,readPublished(release).length>0);
});
