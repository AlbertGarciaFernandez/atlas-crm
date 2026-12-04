// REL-01: measure the static artifact and check it carries no private or source data.
// Usage: npm run build && node scripts/check-artifact.mjs   (exit code 1 on any failure)
import {readdir,readFile,stat} from 'node:fs/promises';
import {join,relative} from 'node:path';

const dist=new URL('../dist/',import.meta.url).pathname;
// Uncompressed baselines; the budget allows 15 % growth before failing. JavaScript is budgeted twice (approved
// 4 December 2026, after screens became on-demand chunks): what the app needs to start, and all of it.
// app.css re-measured at F3 of the UX refinement (design tokens, dark theme, dialogs, pipeline board/table/drag): 33427 bytes.
const jsBaseline={firstLoad:423019,all:1579623};
const baseline={'react/pdf.worker.mjs':1271915,'react/app.css':33427};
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
// First load is app.js plus every chunk it imports statically; on-demand chunks only count in the total.
const size=async name=>(await stat(join(dist,'react',name)).catch(()=>null))?.size;
const startup=new Set();
async function follow(name){
 if(startup.has(name))return;
 startup.add(name);
 const text=await readFile(join(dist,'react',name),'utf8').catch(()=>null);
 if(text===null){problems.push(`Missing asset react/${name}`);return;}
 for(const m of text.matchAll(/(?:\bfrom|\bimport)\s*"\.\/(chunk-[A-Z0-9]+\.js)"/g))await follow(m[1]);
}
await follow('app.js');
const chunks=files.map(f=>relative(dist,f)).filter(f=>/^react\/chunk-[A-Z0-9]+\.js$/.test(f)).map(f=>f.slice(6));
const sum=async names=>(await Promise.all(names.map(size))).reduce((n,s)=>n+(s??0),0);
for(const [label,bytes,base] of [['first load JS',await sum([...startup]),jsBaseline.firstLoad],['all app JS',await sum(['app.js',...chunks]),jsBaseline.all]]){
 const change=((bytes/base-1)*100).toFixed(1);
 console.log(label.padEnd(24),String(bytes).padStart(10),String(base).padStart(10),(change.startsWith('-')?'':'+')+change+' %');
 if(bytes>base*budget)problems.push(`${label} is ${bytes} bytes, over the ${Math.round((budget-1)*100)} % budget on ${base}.`);
}
const total=(await Promise.all(files.map(f=>stat(f)))).reduce((n,s)=>n+s.size,0);
console.log(`Artifact: ${files.length} files, ${total} bytes.`);
if(problems.length){console.error(problems.map(p=>'✗ '+p).join('\n'));process.exit(1);}
console.log('✓ Artifact checks passed.');
