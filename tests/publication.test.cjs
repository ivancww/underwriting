'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const {readPublished}=require('../ui/release.js');
test('publication build contains dated release metadata and preserves the draft source',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'uw-publication-test-'));const before=fs.readFileSync('app-release.json','utf8');
 try{cp.execFileSync(process.execPath,['scripts/prepare_release.mjs',temp]);const published=JSON.parse(fs.readFileSync(path.join(temp,'app-release.json'),'utf8'));assert.equal(published.version,'1.0.0');assert.equal(readPublished(published).length,1);assert.match(published.publishedAt,/^\d{4}-\d{2}-\d{2}$/);assert.doesNotMatch(fs.readFileSync(path.join(temp,'index.html'),'utf8'),/ · 開發中/);assert.ok(fs.existsSync(path.join(temp,'shell-build.js')));assert.equal(JSON.parse(fs.readFileSync(path.join(temp,'user-edit-capability.json'),'utf8')).appId,'underwriting');assert.equal(fs.readFileSync('app-release.json','utf8'),before);}finally{fs.rmSync(temp,{recursive:true,force:true});}
});
