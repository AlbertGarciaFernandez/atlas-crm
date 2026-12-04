// REL-01: measure the static artifact and check it carries no private or source data.
// Usage: npm run build && node scripts/check-artifact.mjs   (exit code 1 on any failure)
import {readdir,readFile,stat} from 'node:fs/promises';
import {join,relative} from 'node:path';

const dist=new URL('../dist/',import.meta.url).pathname;
// Audited uncompressed baseline from the plan; the budget allows 15 % growth before failing.
// app.css re-measured at F3 of the UX refinement (design tokens, dark theme, dialogs, pipeline board/table/drag): 33427 bytes.
const baseline={'react/app.js':1377899,'react/pdf.worker.mjs':1271915,'react/app.css':33427};
const budget=1.15;
const forbiddenFiles=[/\.env/,/\.map$/,/ai-provider/i,/ai-route/i,/\.zip$/,/\.sqlite$/,/catalog.*\.json$/i];
const forbiddenText=[/atlas-by-albert/i,/BEGIN (RSA|OPENSSH|PRIVATE) KEY/,/sk-ant-[A-Za-z0-9]/,/api[_-]?key\s*[:=]\s*['"][A-Za-z0-9]{16,}/i];
const email=/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.(?:com|es|org|net|io|dev|co|eu)\b/g;

async function walk(dir){const out=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())out.push(...await walk(p));else out.push(p);}return out;}
const files=await walk(dist),problems=[];
for(const f of files){
 const rel=relative(dist,f);
 if(forbiddenFiles.some(r=>r.test(rel)))problems.push(`Forbidden file in artifact: ${rel}`);
 if(/\.(m?js|html|css|json)$/.test(rel)&&!rel.endsWith('pdf.worker.mjs')){
  const text=await readFile(f,'utf8');
  for(const r of forbiddenText)if(r.test(text))problems.push(`Forbidden content ${r} in ${rel}`);
  for(const m of text.match(email)??[])problems.push(`Real-looking email ${m} in ${rel} (use example.invalid)`);
 }
}
const headers=await readFile(join(dist,'_headers'),'utf8').catch(()=>'');
if(!/Content-Security-Policy:.*default-src 'self'/.test(headers)||/unsafe-inline|unsafe-eval/.test(headers))problems.push('dist/_headers must keep the strict CSP (no unsafe-inline/unsafe-eval).');
console.log('Asset                     bytes      baseline   change');
for(const [rel,base] of Object.entries(baseline)){
 const size=(await stat(join(dist,rel)).catch(()=>null))?.size;
 if(size===undefined){problems.push(`Missing asset ${rel}`);continue;}
 const change=((size/base-1)*100).toFixed(1);
 console.log(rel.padEnd(24),String(size).padStart(10),String(base).padStart(10),(change.startsWith('-')?'':'+')+change+' %');
 if(size>base*budget)problems.push(`${rel} is ${size} bytes, over the ${Math.round((budget-1)*100)} % budget on ${base}.`);
}
// Code splitting: the app.js budget covers all application JavaScript (app.js plus its lazy chunks), so
// moving code into a chunk never hides growth. The first-load size is reported on its own.
const chunks=files.filter(f=>/^react\/chunk-[A-Z0-9]+\.js$/.test(relative(dist,f)));
const chunkBytes=(await Promise.all(chunks.map(f=>stat(f)))).reduce((n,s)=>n+s.size,0);
const appBytes=(await stat(join(dist,'react/app.js')).catch(()=>null))?.size??0,allJs=appBytes+chunkBytes;
const jsChange=((allJs/baseline['react/app.js']-1)*100).toFixed(1);
console.log('all app JS'.padEnd(24),String(allJs).padStart(10),String(baseline['react/app.js']).padStart(10),(jsChange.startsWith('-')?'':'+')+jsChange+' %',`(first load ${appBytes}, ${chunks.length} lazy chunks ${chunkBytes})`);
if(allJs>baseline['react/app.js']*budget)problems.push(`Application JavaScript is ${allJs} bytes, over the ${Math.round((budget-1)*100)} % budget on ${baseline['react/app.js']}.`);
const total=(await Promise.all(files.map(f=>stat(f)))).reduce((n,s)=>n+s.size,0);
console.log(`Artifact: ${files.length} files, ${total} bytes.`);
if(problems.length){console.error(problems.map(p=>'✗ '+p).join('\n'));process.exit(1);}
console.log('✓ Artifact checks passed.');
