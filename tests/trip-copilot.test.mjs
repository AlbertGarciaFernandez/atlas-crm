import test from 'node:test';import assert from 'node:assert/strict';import {seedShowcaseTravel} from '../src/travel.ts';import {seedWorkspace} from '../src/demo-model.ts';import {tripCopilot} from '../src/trip-copilot.ts';
const ctx={travel:seedShowcaseTravel(),workspace:seedWorkspace(),leads:[],proposals:[{id:'p1',tripId:'t1',title:'Example Orlando',status:'draft',amountCents:10000},{id:'p2',tripId:'t2',title:'Private other trip',status:'draft',amountCents:10000}],tasks:[],services:[],guide:[],documents:[]};
test('contextual assistant cannot show another trip proposal and remains read-only',()=>{const before=JSON.stringify(ctx);const r=tripCopilot(ctx,'t1','quote-check',{today:'2026-12-03'});assert.equal(r.rows.length,1);assert.equal(r.rows[0][0],'Example Orlando');assert.equal(JSON.stringify(ctx),before);assert.throws(()=>tripCopilot(ctx,'not-real','review',{today:'2026-12-03'}));});
test('candidate results require search context and show no unverified automatic rates',()=>{assert.throws(()=>tripCopilot(ctx,'t1','suppliers',{today:'2026-12-03'}));const r=tripCopilot(ctx,'t1','suppliers',{today:'2026-12-03',query:'Virgin Voyages'});assert.equal(r.rows.length,1);assert.equal(r.rows[0][3],'No applicable verified rule');});
test('proposal review and sourcing use the same anchored trip budget after an inquiry edit',()=>{
 const r=tripCopilot({...ctx,leads:[{id:'l1',tripId:'t1',budgetCents:20000,tripSourcing:{budgetCents:5000}}]},'t1','quote-check',{today:'2026-12-03'});
 assert.match(r.rows[0][3],/^Over /);
});
import {runTripTool} from '../src/trip-copilot.ts';import {parseCopilotQuestion} from '../src/copilot.ts';
const deepFreeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);Object.values(o).forEach(deepFreeze);}return o;};
test('CO-01 typed tool explains why with evidence, stays in scope, keeps unknown and never writes',()=>{
 const c=deepFreeze(structuredClone({...ctx,leads:[{id:'l1',customerId:'c1',destination:'Orlando',budgetCents:0,stage:'proposal',tripId:'t1',proposalId:'p1'}]}));
 const before=JSON.stringify(c);
 const r=runTripTool(c,{tool:'explain',tripId:'t1',input:{today:'2026-12-03'}});
 assert.equal(r.writes,0);assert.equal(r.modelCalls,0);assert.deepEqual(r.scope,{tripId:'t1',customerId:'c1'});
 const quote=r.sources.find(s=>s.kind==='proposal');
 assert.equal(quote.id,'p1');assert.equal(quote.panel,'quotes');assert.match(quote.why,/Budget unknown/);assert.match(quote.why,/Draft/);
 assert.ok(!r.sources.some(s=>s.id==='p2'),'other trip never appears');
 assert.ok(r.sources.some(s=>s.kind==='packet'&&/cannot include a proposal/.test(s.why)));
 assert.equal(JSON.stringify(c),before);
 assert.throws(()=>runTripTool(c,{tool:'explain',tripId:'t1',customerId:'c2',input:{today:'2026-12-03'}}),/another customer/);
 assert.throws(()=>parseCopilotQuestion('summarize trip: japan',c.travel),/exact, unique trip/);
 assert.throws(()=>parseCopilotQuestion('book the cheapest hotel for the Morgans',c.travel),/Unsupported or ambiguous/);
});
