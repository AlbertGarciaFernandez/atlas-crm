import test from 'node:test';import assert from 'node:assert/strict';
import {encodeArchive,inspectArchive,decodeArchive,ARCHIVE_LIMITS} from '../src/workspace-archive.ts';
import {seedShowcaseTravel} from '../src/travel.ts';
const base=()=>({version:1,suppliers:[{id:'s1',name:'Demo supplier',category:'parks'}],travel:seedShowcaseTravel(),tripDocuments:[{id:'d1',tripId:'t1',title:'Voucher',kind:'voucher',fileName:'v.txt',file:new Blob(['Example voucher ñ'],{type:'text/plain'}),createdAt:'2026-12-03T10:00:00Z'}]});
const at='2026-12-03T12:00:00Z';
test('SAFE-01 round trip keeps records and attachment bytes, and the summary describes the archive',async()=>{
 const original=base(),before=JSON.stringify({...original,tripDocuments:original.tripDocuments.map(d=>({...d,file:d.file.size}))});
 const text=await encodeArchive(original,at);
 const {summary}=inspectArchive(text);
 assert.equal(summary.archiveVersion,1);assert.equal(summary.encrypted,false);assert.equal(summary.attachments.count,1);assert.equal(summary.attachments.bytes,original.tripDocuments[0].file.size);assert.equal(summary['collections']['travel.customers'],original.travel.customers.length);
 const {workspace}=decodeArchive(text);
 assert.equal(await workspace.tripDocuments[0].file.text(),'Example voucher ñ');assert.equal(workspace.tripDocuments[0].file.type,'text/plain');
 assert.deepEqual(workspace.travel,original.travel);
 assert.equal(JSON.stringify({...original,tripDocuments:original.tripDocuments.map(d=>({...d,file:d.file.size}))}),before,'original object untouched');
});
test('SAFE-01 corrupt, foreign, future, oversized or invalid archives are refused before decoding',async()=>{
 const text=await encodeArchive(base(),at),data=JSON.parse(text);
 assert.throws(()=>inspectArchive('{not json'),/not a readable/);
 assert.throws(()=>inspectArchive(JSON.stringify({...data,format:'other'})),/not an Atlas/);
 assert.throws(()=>inspectArchive(JSON.stringify({...data,archiveVersion:2})),/newer version/);
 const bad=structuredClone(data);bad.workspace.tripDocuments[0].file.base64='%%%';assert.throws(()=>inspectArchive(JSON.stringify(bad)),/corrupted/);
 const exe=structuredClone(data);exe.workspace.tripDocuments[0].file.mime='application/x-msdownload';assert.throws(()=>inspectArchive(JSON.stringify(exe)),/not allowed/);
 const many=structuredClone(data);many.workspace.tripDocuments=Array.from({length:ARCHIVE_LIMITS.attachments+1},(_,i)=>({...data.workspace.tripDocuments[0],id:'d'+i}));assert.throws(()=>inspectArchive(JSON.stringify(many)),/exceed/);
 const broken=structuredClone(data);broken.workspace.suppliers='nope';assert.throws(()=>decodeArchive(JSON.stringify(broken)),/validation/);
});
