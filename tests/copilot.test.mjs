import test from 'node:test';
import assert from 'node:assert/strict';
import {runCopilot} from '../src/copilot.ts';
import {seedWorkspace} from '../src/demo-model.ts';
import {seedTravel} from '../src/travel.ts';
test('supplier search is grounded and a missing commission stays unknown',async()=>{
 const r=await runCopilot(seedWorkspace(),seedTravel(),{tool:'supplier-search',query:'Virgin Voyages'});
 assert.equal(r.status,'completed');assert.equal(r.modelCalls,0);assert.equal(r.answer.rows.length,1);assert.equal(r.answer.rows[0][3],'Not recorded');
});
test('unknown trip fails without exposing other trip records',async()=>{
 const r=await runCopilot(seedWorkspace(),seedTravel(),{tool:'trip-summary',tripId:'unknown'});assert.equal(r.status,'failed');assert.equal(r.answer,null);
});
test('read-only reminder result does not mutate workspace',async()=>{
 const w=seedWorkspace(),t=seedTravel(),before=JSON.stringify(t);
 const r=await runCopilot(w,t,{tool:'payment-reminders',date:'2027-03-15',days:30});
 assert.equal(r.answer.rows.length,1);assert.equal(r.modelCalls,0);assert.equal(JSON.stringify(t),before);
});
test('blank search fails and unknown tool has no answer',async()=>{
 for(const request of [{tool:'supplier-search',query:''},{tool:'send-email'}]){
 const r=await runCopilot(seedWorkspace(),seedTravel(),request);assert.equal(r.status,'failed');assert.equal(r.answer,null);}
});
