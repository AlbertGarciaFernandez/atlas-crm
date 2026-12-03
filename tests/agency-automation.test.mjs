import test from 'node:test';import assert from 'node:assert/strict';import {seedShowcaseTravel} from '../src/travel.ts';import {automationCandidates,applyCandidates,campaignAudience,createCampaignDraft} from '../src/agency-automation.ts';
const t=seedShowcaseTravel(),lead={id:'new',customerId:'c1',destination:'Cruise',budgetCents:300000,stage:'new',tripId:null,proposalId:null,receivedAt:'2026-12-03T10:00:00Z'};
test('reviewed automation creates task once and rejects stale review',()=>{const r=automationCandidates(t,[lead],[],[],'2026-12-03',7);assert.equal(r.length,1);const tasks=applyCandidates(t,[lead],[],[],'2026-12-03',7,r);assert.equal(tasks.length,1);assert.equal(automationCandidates(t,[lead],[],tasks,'2026-12-03',7).length,0);assert.throws(()=>applyCandidates(t,[lead],[],tasks,'2026-12-03',7,r));assert.throws(()=>applyCandidates(t,[{...lead,stage:'qualified'}],[],[],'2026-12-03',7,r));});
test('campaign drafts require current opt-in and active contact',()=>{assert.equal(campaignAudience(t,'all').length,0);const n={...t,customers:t.customers.map(c=>c.id==='c1'?{...c,profile:{...c.profile,newsletterConsent:true}}:c)};assert.equal(campaignAudience(n,'all').length,1);const draft={id:'d',title:'Demo',subject:'Example',body:'Example campaign',language:'all',recipientIds:['c1'],createdAt:'2026-12-03T10:00:00Z'};assert.equal(createCampaignDraft([],n,draft).length,1);assert.throws(()=>createCampaignDraft([],t,draft));});
import {recordSimulation,reviewAutomation,rejectAutomation,applyAutomation} from '../src/agency-automation.ts';
test('AUTO-02 history moves simulated → reviewed → applied once, rejects with a reason and marks candidates that expire',()=>{
 const lead2={...lead,id:'new2',destination:'Lisbon'},leads=[lead,lead2];
 const sim=automationCandidates(t,leads,[],[],'2026-12-03',7);assert.equal(sim.length,2);
 let h=recordSimulation([],sim,'2026-12-03T09:00:00Z');assert.deepEqual(h.map(x=>x.state),['simulated','simulated']);
 h=reviewAutomation(h,[sim[0].id],'2026-12-03T09:05:00Z');assert.equal(h[0].state,'reviewed');
 const r=applyAutomation(t,leads,[],[],h,'2026-12-03',7,[sim[0]],'2026-12-03T09:10:00Z');
 assert.equal(r.tasks.length,1);assert.equal(r.history[0].state,'applied');assert.equal(r.history[0].reviewedAt,'2026-12-03T09:05:00Z');
 assert.throws(()=>applyAutomation(t,leads,[],r.tasks,r.history,'2026-12-03',7,[sim[0]],'2026-12-03T09:11:00Z'),/already applied/);
 assert.throws(()=>rejectAutomation(r.history,[sim[1].id],'2026-12-03T09:12:00Z',' '),/reason/);
 // The second inquiry is qualified elsewhere before anyone applies it: the stale candidate is refused and later marked.
 const moved=[lead,{...lead2,stage:'qualified'}];
 assert.throws(()=>applyAutomation(t,moved,[],r.tasks,r.history,'2026-12-03',7,[sim[1]],'2026-12-03T09:13:00Z'),/simulate again/);
 const again=recordSimulation(r.history,automationCandidates(t,moved,[],r.tasks,'2026-12-03',7),'2026-12-03T09:14:00Z');
 assert.equal(again.find(x=>x.key===sim[1].id).noLongerApplies,'2026-12-03T09:14:00Z');assert.equal(again.find(x=>x.key===sim[0].id).state,'applied');
 const rej=rejectAutomation(again,[sim[1].id],'2026-12-03T09:15:00Z','Already handled by phone');
 assert.equal(rej[1].state,'rejected');assert.equal(rej[1].note,'Already handled by phone');
 assert.equal(recordSimulation(rej,sim,'2026-12-03T09:20:00Z').map(x=>x.state).join(),'applied,rejected','final states never reopen');
 assert.ok(rej.every(x=>!('sent' in x)&&!('delivered' in x)),'no send state exists');
});
