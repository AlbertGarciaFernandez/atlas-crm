import test from 'node:test';import assert from 'node:assert/strict';import {createLead,createTripFromInquiry,linkNewDraft} from '../src/sales.ts';import {seedShowcaseTravel} from '../src/travel.ts';import {addProposal} from '../src/documents.ts';
import * as sales from '../src/sales.ts';
const t=seedShowcaseTravel(),brief={type:'cruise',start:'2027-07-01',end:'2027-07-08',adults:2,children:1,departure:'Barcelona',preferences:'Balcony'};
test('inquiry creates one scoped trip without reentering details and links first draft',()=>{const l=createLead([],{travel:t,proposals:[]},{id:'l',customerId:'c1',destination:'Mediterranean',budget:'3500',brief});const x=createTripFromInquiry(l,t,'l','new-trip');assert.equal(x.travel.trips.at(-1).customerId,'c1');assert.equal(x.travel.trips.at(-1).start,brief.start);assert.equal(x.leads[0].tripId,'new-trip');assert.equal(x.leads[0].budgetCents,350000);assert.throws(()=>createTripFromInquiry(x.leads,x.travel,'l','duplicate'));const p=addProposal([],x.travel.trips.map(t=>t.id),{id:'p',tripId:'new-trip',title:'Cruise',amount:'3200'});const linked=linkNewDraft(x.leads,{travel:x.travel,proposals:p},'new-trip','p');assert.equal(linked[0].stage,'proposal');assert.equal(linked[0].proposalId,'p');});
test('invalid request dates and traveler counts are rejected',()=>{for(const b of [{...brief,end:'2027-06-30'},{...brief,adults:0}])assert.throws(()=>createLead([],{travel:t,proposals:[]},{id:'x',customerId:'c1',destination:'Demo',budget:'10',brief:b}));});

const ctx={travel:t,proposals:[]};
const edit={customerId:'c1',destination:' New destination ',budget:'4800.50',brief:{...brief,start:'2027-08-03',end:'2027-08-10',products:['hotel','flight','hotel'],dateFlexibility:' ±3 days ',nextAction:' Call customer '}};
const newInquiry=()=>createLead([],ctx,{id:'l',customerId:'c1',destination:'Mediterranean',budget:'3500',brief,source:'Email',receivedAt:'2026-03-01T10:00:00Z'});
test('adding a brief to a legacy linked inquiry does not change its booking eligibility',()=>{
 const legacy={id:'legacy',customerId:'c1',destination:'Orlando',budgetCents:350000,stage:'proposal',tripId:'t1',proposalId:'p1'};
 const linked={travel:t,proposals:[{id:'p1',tripId:'t1',status:'approved',title:'Example',amountCents:240000}]};
 assert.equal(sales.moveLead([legacy],linked,'legacy','won')[0].stage,'won');
 const updated=sales.updateInquiry([legacy],linked,'legacy',edit);
 assert.equal(sales.moveLead(updated,linked,'legacy','won')[0].stage,'won');
});

test('brief edits preserve intake metadata and supply the latest details to first conversion',()=>{
 const rows=newInquiry();
 assert.equal(typeof sales.updateInquiry,'function');
 const [edited]=sales.updateInquiry(rows,ctx,'l',edit);
 assert.equal(edited.budgetCents,480050);
 assert.deepEqual(edited.brief,{...edit.brief,products:['hotel','flight'],dateFlexibility:'±3 days',nextAction:'Call customer'});
 assert.equal(edited.source,rows[0].source);
 assert.equal(edited.receivedAt,rows[0].receivedAt);
 const converted=createTripFromInquiry([edited],t,'l','trip-1');
 assert.deepEqual(converted.travel.trips.at(-1),{id:'trip-1',customerId:'c1',destination:'New destination',start:'2027-08-03',end:'2027-08-10'});
});

test('invalid edits do not change the inquiry or customer',()=>{
 const rows=newInquiry(),before=structuredClone(rows);
 assert.equal(typeof sales.updateInquiry,'function');
 for(const [patch,error] of [
  [{customerId:'missing'},/customer/i],[{customerId:'c2'},/customer/i],[{destination:' '},/destination/i],
  [{budget:'0'},/budget/i],[{budget:'10.123'},/EUR amount/i],
  [{brief:{...brief,start:'2027-02-29'}},/dates/i],[{brief:{...brief,end:'2027-01-01'}},/dates/i],
  [{brief:{...brief,children:1.5}},/traveler/i],[{brief:{...brief,products:['unknown']}},/product/i],
  [{brief:{...brief,dateFlexibility:'x'.repeat(181)}},/flexibility/i],[{brief:{...brief,nextAction:'x'.repeat(501)}},/next action/i],
 ]) assert.throws(()=>sales.updateInquiry(rows,ctx,'l',{...edit,...patch}),error);
 assert.throws(()=>sales.updateInquiry(rows,{...ctx,travel:{...t,customers:[]}},'l',edit),/customer/i);
 assert.deepEqual(rows,before);
});

test('new inquiries validate and normalize optional flexibility and next action at intake',()=>{
 const [created]=createLead([],ctx,{id:'new',...edit});
 assert.deepEqual(created.brief,{...edit.brief,products:['hotel','flight'],dateFlexibility:'±3 days',nextAction:'Call customer'});
 assert.throws(()=>createLead([],ctx,{id:'new',...edit,brief:{...brief,nextAction:'x'.repeat(501)}}),/next action/i);
});

test('editing converted or legacy linked inquiries leaves the trip, proposal and sourcing defaults alone',()=>{
 const converted=createTripFromInquiry(newInquiry(),t,'l','trip-1');
 const proposals=addProposal([],converted.travel.trips.map(x=>x.id),{id:'p',tripId:'trip-1',title:'Cruise',amount:'3200'});
 const linkedCtx={travel:converted.travel,proposals};
 const [linked]=linkNewDraft(converted.leads,linkedCtx,'trip-1','p');
 const {tripSourcing,...legacy}=linked;
 const travelBefore=structuredClone(converted.travel),proposalsBefore=structuredClone(proposals);
 assert.equal(typeof sales.updateInquiry,'function');
 for(const inquiry of [linked,legacy]){
  const [updated]=sales.updateInquiry([inquiry],linkedCtx,'l',edit);
  assert.equal(updated.tripId,'trip-1');
  assert.equal(updated.proposalId,'p');
  assert.equal(updated.stage,'proposal');
  assert.equal(updated.budgetCents,480050);
  assert.deepEqual(updated.tripSourcing,{budgetCents:350000,brief:{type:'cruise',start:brief.start,end:brief.end,adults:2,children:1,preferences:'Balcony'}});
  const [again]=sales.updateInquiry([updated],linkedCtx,'l',{...edit,budget:'5200'});
  assert.deepEqual(again.tripSourcing,updated.tripSourcing);
  assert.throws(()=>createTripFromInquiry([updated],converted.travel,'l','duplicate'),/unlinked/i);
 }
 assert.deepEqual(converted.travel,travelBefore);
 assert.deepEqual(proposals,proposalsBefore);
});
