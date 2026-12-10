import {mkdtempSync,rmSync,mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildShell,SHELL_FILES} from './build_shell.mjs';

// Construct publication metadata only in a temporary build input, never in the repository.
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const output=process.argv[2];if(!output)throw Error('Usage: node scripts/prepare_release.mjs <output>');
const staging=mkdtempSync(resolve(tmpdir(),'ava-underwriting-release-'));
try {
 for(const name of SHELL_FILES){const target=resolve(staging,name);mkdirSync(dirname(target),{recursive:true});copyFileSync(resolve(root,name),target);}
 const path=resolve(staging,'app-release.json'),release=JSON.parse(readFileSync(path,'utf8'));
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Hong_Kong',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const current=release.releases.filter(r=>r.version===release.version);
 if(release.appId!=='underwriting'||release.releaseId!=='underwriting@'+release.version||release.published!==false||current.length!==1||current[0].id!=='underwriting-v'+release.version)throw Error('Invalid draft release metadata');
 release.published=true;release.publishedAt=date;current[0].published=true;current[0].date=date;
 writeFileSync(path,JSON.stringify(release,null,2)+'\n');
 const html=resolve(staging,'index.html'),source=readFileSync(html,'utf8');
 if(!source.includes(' · 開發中'))throw Error('Draft version marker missing');
 writeFileSync(html,source.replace(' · 開發中',''));
 process.stdout.write(buildShell(staging,output)+'\n');
} finally {rmSync(staging,{recursive:true,force:true});}
