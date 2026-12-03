import test from 'node:test';import assert from 'node:assert/strict';
import {seedShowcaseTravel} from '../src/travel.ts';import {addSampleData,sampleFiles,hasSampleData} from '../src/sample-data.ts';
import {isWorkspaceSnapshot} from '../src/workspace-integrity.ts';import {seedWorkspace} from '../src/demo-model.ts';
test('sample data adds fictional customers, itineraries, quotes and inquiries without touching existing records',()=>{
 const travel=seedShowcaseTravel(),ws={...seedWorkspace(),travel,proposals:[]};
 const r=addSampleData(ws,travel,new Date('2026-12-03T10:00:00Z'));
 assert.equal(r.travel.customers.length,travel.customers.length+sampleFiles.length);
 assert.deepEqual(r.travel.customers.slice(0,travel.customers.length),travel.customers,'existing customers unchanged');
 assert.equal(r.travel.bookings.length,travel.bookings.length,'no bookings or payments invented');
 assert.equal(r.suppliers,ws.suppliers,'suppliers untouched');
 assert.equal(r.proposals.length,sampleFiles.length);assert.equal(r.proposals.filter(p=>p.status==='approved').length,3);
 assert.ok(r.proposals.every(p=>p.lines.length>0&&p.amountCents>0));
 assert.ok(r.travel.customers.filter(c=>c.id.startsWith('sample-')).every(c=>c.profile.email.endsWith('@example.invalid')&&c.profile.newsletterConsent===false));
 assert.ok(r.travel.items.filter(i=>i.id.startsWith('sample-')).length>=20);
 assert.equal(r.leads.filter(l=>l.id.startsWith('sample-')&&l.proposalId).length,4);
 assert.ok(hasSampleData(r.travel));assert.throws(()=>addSampleData(r,r.travel),/already loaded/);
 assert.ok(isWorkspaceSnapshot(r));
});
