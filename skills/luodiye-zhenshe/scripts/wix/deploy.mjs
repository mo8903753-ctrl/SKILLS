// Offline handoff only. No network, editor session, uploads, writes or publish calls.
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const [root,site,page,...rest]=process.argv.slice(2);
if(!root||!site||!page||rest.length) throw Error('Usage: node deploy.mjs PROJECT EXPECTED_SITE_ID EXPECTED_PAGE_ID (dry run only)');
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const plan=read('release/plan.json');
if(plan.target.site!==site||plan.target.page!==page||JSON.stringify(plan.target)!==JSON.stringify(read('project.json').target)) throw Error('Target mismatch');
const hash=file=>createHash('sha256').update(fs.readFileSync(path.join(root,'release',file))).digest('hex');
if(hash(plan.file)!==plan.sha256) throw Error('Bundle changed');
execFileSync('python3',[fileURLToPath(new URL('./build_wix.py',import.meta.url)),root,'--check']);
if(JSON.stringify(read('release/plan.json'))!==JSON.stringify(plan)) throw Error('Sources changed. Rebuild and review');
console.log('LOCAL PLAN ONLY. No Wix operation.',JSON.stringify(plan,null,2));
