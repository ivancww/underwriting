import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {SHELL_FILES} from './build_shell.mjs';
const base=process.argv[2];
if (!base || !/^[0-9a-f]{40}$/.test(base)) throw new Error('Require GitHub base commit SHA');
const draft=JSON.parse(readFileSync('app-release.json','utf8'));
const match=/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
if (!match.test(draft.version)) throw new Error('Invalid App semantic version');
const diff=execFileSync('git',['diff','--name-only',base,'HEAD'],{encoding:'utf8'}).split('\n');
if (!diff.some(p=>SHELL_FILES.includes(p)||p.startsWith('gas/')||p.startsWith('engine/'))) process.exit(0);
const tracked=execFileSync('git',['ls-tree','--name-only',base,'app-release.json'],{encoding:'utf8'}).trim();
if (!tracked) process.exit(0);  // Initial version: no prior App release in base.
const previous=JSON.parse(execFileSync('git',['show',base+':app-release.json'],{encoding:'utf8'}));
if (!match.test(previous.version)) throw new Error('Base release version invalid');
const a=draft.version.split('.').map(Number), b=previous.version.split('.').map(Number);
const i=a.findIndex((n,j)=>n!==b[j]);
if (i<0 || a[i]<b[i]) throw new Error('Production-facing changes require a higher independent App version');
