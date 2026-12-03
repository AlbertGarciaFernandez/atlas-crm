import {execFileSync} from 'node:child_process';
import {mkdirSync,cpSync,rmSync} from 'node:fs';
rmSync('dist',{recursive:true,force:true});mkdirSync('dist',{recursive:true});
execFileSync(process.platform==='win32'?'tsc.cmd':'tsc',['-p','tsconfig.build.json'],{stdio:'inherit'});
for(const file of ['index.html','style.css','app.mjs','store.mjs','travel.mjs','documents.mjs','commercial.mjs','supplier-details.mjs','_headers'])cpSync('demo/'+file,'dist/'+file);
console.log('Static demo built in dist/; serve over HTTP (not file://).');
