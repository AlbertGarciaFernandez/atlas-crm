import test from 'node:test';import assert from 'node:assert/strict';
import {parseCopilotQuestion,runCopilot} from '../src/copilot.ts';
import {seedShowcaseTravel} from '../src/travel.ts';import {seedWorkspace} from '../src/demo-model.ts';
const t=seedShowcaseTravel();
test('English and Spanish templates map to the same allowlisted tools',()=>{assert.deepEqual(parseCopilotQuestion('Buscar proveedores: cruceros',t),{tool:'supplier-search',query:'cruceros'});assert.deepEqual(parseCopilotQuestion('¿Auditar proveedores?',t),{tool:'supplier-audit'});assert.deepEqual(parseCopilotQuestion('Resumir viaje: Orlando',t),{tool:'trip-summary',tripId:'t1'});assert.deepEqual(parseCopilotQuestion('Pagos pendientes: 2027-03-15, 30 días',t),{tool:'payment-reminders',date:'2027-03-15',days:30});});
test('unsupported commands and ambiguous trip matches are blocked',()=>{for(const q of ['send email','delete suppliers','summarize trip: Japan','payment reminders: 2027-03-15, 999 days'])assert.throws(()=>parseCopilotQuestion(q,t));});
test('parsed question uses existing read-only engine',async()=>{const r=await runCopilot(seedWorkspace(),t,parseCopilotQuestion('Search suppliers: Virgin Voyages',t));assert.equal(r.status,'completed');assert.equal(r.answer.rows.length,1);assert.equal(r.modelCalls,0);});
