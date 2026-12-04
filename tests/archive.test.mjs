import test from 'node:test';import assert from 'node:assert/strict';import {seedShowcaseTravel} from '../src/travel.ts';import {seedLeads,archiveLead,restoreLead,isArchived,businessMetrics,moveLead} from '../src/sales.ts';
test('archive preserves inquiry identity and removes it from active pipeline',()=>{const t=seedShowcaseTravel(),rows=seedLeads(t),l=rows[0];const a=archiveLead(rows,l.id,{reason:'Waiting for family decision',tags:['family'],reviewDate:'2027-01-02',at:'2026-12-03T10:00:00Z'});assert.equal(isArchived(a[0]),true);assert.equal(businessMetrics(t,a,[],[]).openCount,3);assert.throws(()=>moveLead(a,{travel:t,proposals:[]},l.id,'qualified'));const b=restoreLead(a,l.id,'2026-12-04T10:00:00Z');assert.equal(isArchived(b[0]),false);assert.equal(b[0].id,l.id);assert.equal(b[0].stage,l.stage);assert.equal(b[0].archive.reason,'Waiting for family decision');});
test('CRM-02 archive and reactivation keep one ID and an ordered history; consent is untouched',()=>{
 const t=seedShowcaseTravel(),rows=seedLeads(t),l=rows[0];
 let r=archiveLead(rows,l.id,{reason:'Paused',tags:[],reviewDate:null,at:'2026-12-01T10:00:00Z'});
 r=restoreLead(r,l.id,'2026-12-02T10:00:00Z','Family called back');
 r=archiveLead(r,l.id,{reason:'Paused again',tags:[],reviewDate:null,at:'2026-12-03T10:00:00Z'});
 const x=r.find(y=>y.id===l.id);
 assert.equal(r.length,rows.length,'no new inquiry');assert.deepEqual(x.archiveHistory.map(h=>[h.action,h.reason]),[['archived','Paused'],['restored','Family called back'],['archived','Paused again']]);
 assert.equal(x.stage,l.stage);assert.equal(x.tripId,l.tripId);assert.equal(x.proposalId,l.proposalId);
 assert.deepEqual(t.customers,seedShowcaseTravel().customers,'customer profile (consent) unchanged');
});
