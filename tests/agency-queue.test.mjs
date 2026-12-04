import test from 'node:test';import assert from 'node:assert/strict';import {seedShowcaseTravel} from '../src/travel.ts';import {createLead,archiveLead} from '../src/sales.ts';import {inquiryQueue,agencyCalendar} from '../src/agency-queue.ts';
const t=seedShowcaseTravel();
test('multi-product inquiry retains source and is filterable',()=>{let rows=createLead([],{travel:t,proposals:[]},{id:'i',customerId:'c1',destination:'Orlando and cruise',budget:'4000',source:'Website',receivedAt:'2026-12-03T10:00:00Z',brief:{type:'tailor-made',start:'2027-07-01',end:'2027-07-14',adults:2,children:1,departure:'Barcelona',preferences:'Balcony',products:['disney','universal','cruise']}});const filter={query:'Orlando',stage:'all',product:'universal',source:'Website'};assert.equal(inquiryQueue(rows,t,filter).length,1);rows=archiveLead(rows,'i',{reason:'Later',tags:[],reviewDate:null,at:'2026-12-03T11:00:00Z'});assert.equal(inquiryQueue(rows,t,filter).length,0);});
test('calendar derives departures and tasks from current records',()=>{const r=agencyCalendar(t,[],[{id:'x',customerId:'c1',tripId:'t1',title:'Review',due:'2027-01-01',priority:'normal',done:false,completedAt:null}],'2026-12-03');assert.equal(r.filter(x=>x.kind==='departure').length,4);assert.equal(r[0].title,'Review');});

test('TASS-03 inbox search covers contact details, next action and product requests',async()=>{
 const {inquiryQueue}=await import('../src/agency-queue.ts');
 const travel={customers:[{id:'c1',name:'Ana',profile:{firstName:'Ana',lastName:'',email:'ana@example.invalid',phone:'+34600000111',country:'',language:'es',newsletterConsent:false,status:'active',notes:'',preferences:'',origin:''}}],trips:[],bookings:[],items:[]};
 const leads=[{id:'l1',customerId:'c1',destination:'Orlando',budgetCents:1,stage:'new',tripId:null,proposalId:null,brief:{type:'theme-parks',start:'2027-01-01',end:'2027-01-05',adults:2,children:0,departure:'',preferences:'',nextAction:'Call about fast passes',products:['disney'],productDetails:{disney:{parks:'Epcot'}}}}];
 const f=q=>inquiryQueue(leads,travel,{query:q,stage:'all',product:'all',source:'all'}).length;
 for(const q of ['ana@example','+34600000111','fast passes','epcot','ORLANDO'])assert.equal(f(q),1,q);
 assert.equal(f('nothing'),0);
});
