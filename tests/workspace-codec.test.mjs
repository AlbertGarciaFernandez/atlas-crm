import assert from 'node:assert/strict';
import test from 'node:test';
import {decodeWorkspace,initialWorkspace} from '../react-ui/workspace.ts';
import * as workspace from '../react-ui/workspace.ts';
import {UnreadableWorkspaceError} from '../demo/store.mjs';

test('only an absent workspace is empty',()=>{
 assert.deepEqual(decodeWorkspace(null),{kind:'empty'});
 assert.deepEqual(decodeWorkspace(undefined),{kind:'empty'});
 for(const raw of [false,[],{},{version:1,suppliers:null},{...initialWorkspace(),tasks:{}},{...initialWorkspace(),travel:{}}]){
  assert.equal(decodeWorkspace(raw).kind,'invalid');
 }
 assert.equal(decodeWorkspace({...initialWorkspace(),version:2}).kind,'invalid');
 assert.equal(decodeWorkspace({...initialWorkspace(),travel:{...initialWorkspace().travel,trips:[{},{}]}}).kind,'invalid');
 const seed=initialWorkspace();
 assert.equal(decodeWorkspace({...seed,travel:{...seed.travel,trips:[{...seed.travel.trips[0],start:'2027-02-30'}]}}).kind,'invalid');
});

test('save results distinguish busy, unavailable, stale and invalid without reporting a commit',async()=>{
 const seed=initialWorkspace();
 const failure=()=>{throw new Error('Rejected by domain');};
 const lock={current:false};
 const save=(transaction,transform=s=>s)=>workspace.saveWorkspace(lock,transaction,transform);
 assert.deepEqual(await save(null),{kind:'unavailable'});
 let finish;
 const pending=save(async transform=>{const next=transform(seed);await new Promise(resolve=>{finish=resolve;});return next;});
 assert.deepEqual(await save(async()=>{assert.fail('Busy must not start a second transaction');}),{kind:'busy'});
 finish();
 assert.deepEqual(await pending,{kind:'saved',value:seed});
 assert.deepEqual(await save(async transform=>transform(null)),{kind:'stale'});
 assert.equal((await save(async transform=>transform({version:2}))).kind,'invalid');
 assert.deepEqual(await save(async transform=>transform(seed),failure),{kind:'invalid',message:'Rejected by domain'});
 assert.deepEqual(await save(async transform=>{transform(seed);throw new Error('Transaction aborted');}),{kind:'unavailable'});
 const unreadable=new UnreadableWorkspaceError();
 assert.deepEqual(await save(async()=>{throw unreadable;}),{kind:'invalid',message:unreadable.message});
 assert.equal(lock.current,false);
});

test('a v1 workspace keeps optional and unrecognized data without rewriting it',()=>{
 const seed=initialWorkspace();
 const older={version:1,suppliers:seed.suppliers,importedAt:null,coverage:null};
 assert.deepEqual(decodeWorkspace(older),{kind:'ready',value:older});
 const value={...seed,tripDocuments:[{id:'d1',tripId:seed.travel.trips[0].id,title:'Example',kind:'other',fileName:'example.txt',file:new Blob(['demo'],{type:'text/plain'}),createdAt:'2026-07-14T00:00:00Z'}],extra:{preserve:true}};
 assert.equal(decodeWorkspace(value).value,value);
 assert.equal(decodeWorkspace({...seed,services:[null]}).kind,'invalid');
 assert.equal(decodeWorkspace({...seed,services:[{}]}).kind,'invalid');
 assert.equal(decodeWorkspace({...seed,suppliers:[{...seed.suppliers[0],category:''}]}).kind,'ready');
});
