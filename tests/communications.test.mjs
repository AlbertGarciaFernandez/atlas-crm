import test from 'node:test';import assert from 'node:assert/strict';
import {seedShowcaseTravel} from '../src/travel.ts';import {profileOf} from '../src/customers.ts';
import {composeCommunication,markOpened,recordPrepared,revalidateCampaign,sharedContacts} from '../src/communications.ts';
const base=seedShowcaseTravel();
const withProfile=(t,id,over)=>({...t,customers:t.customers.map(c=>c.id===id?{...c,profile:{...profileOf(c),...over}}:c)});
let t=withProfile(base,'c1',{email:'family@example.invalid',newsletterConsent:true});
t=withProfile(t,'c2',{email:'other@example.invalid',newsletterConsent:true});
const at='2026-12-03T10:00:00Z';
test('COMMS-01 composer links a trip of the same customer, prepares, opens and records manually; never delivered',()=>{
 assert.throws(()=>composeCommunication([],t,{id:'x',customerId:'c1',tripId:'t2',channel:'email',summary:'Hi',at,mode:'record'}),/same customer/);
 let rows=composeCommunication([],t,{id:'m1',customerId:'c1',tripId:'t1',channel:'email',subject:'Your Orlando plan',summary:'Draft itinerary attached',requestedBy:'Customer asked by phone',at,mode:'prepare'});
 assert.equal(rows[0].state,'prepared');assert.equal(rows[0].recipient,'family@example.invalid');assert.equal(rows[0].requestedBy,'Customer asked by phone');
 rows=markOpened(rows,'m1','2026-12-03T10:05:00Z');assert.equal(rows[0].state,'opened');
 rows=recordPrepared(rows,t,'m1','2026-12-03T10:10:00Z');assert.equal(rows[0].state,'recorded');
 assert.throws(()=>recordPrepared(rows,t,'m1','2026-12-03T10:11:00Z'));
 assert.ok(rows.every(r=>!['delivered','sent'].includes(r.state)));
 assert.throws(()=>composeCommunication([],t,{id:'n',customerId:'c3',channel:'phone',summary:'Hi',at,mode:'record'}),/No phone/);
 assert.equal(composeCommunication([],t,{id:'n2',customerId:'c3',channel:'note',summary:'Internal',at,mode:'record'})[0].state,'recorded');
});
test('COMMS-01 changed contact, archived profile and shared mailbox are revalidated before recording',()=>{
 const rows=composeCommunication([],t,{id:'m',customerId:'c1',channel:'email',summary:'Hi',at,mode:'prepare'});
 assert.throws(()=>recordPrepared(rows,withProfile(t,'c1',{email:'new@example.invalid'}),'m',at),/changed/);
 assert.throws(()=>recordPrepared(rows,withProfile(t,'c1',{status:'archived'}),'m',at),/archived/);
 const shared=withProfile(t,'c2',{email:'FAMILY@example.invalid'});
 assert.deepEqual(sharedContacts(shared,'c1','email'),[shared.customers.find(c=>c.id==='c2').name]);
 assert.throws(()=>recordPrepared(rows,shared,'m',at),/shared/);
 assert.equal(recordPrepared(rows,shared,'m',at,true)[0].state,'recorded');
});
test('COMMS-01 a saved campaign drops recipients whose consent was revoked and flags shared mailboxes',()=>{
 const draft={id:'d',title:'Demo',subject:'Example',body:'Example',language:'all',recipientIds:['c1','c2'],createdAt:at};
 assert.deepEqual(revalidateCampaign(draft,t),{eligible:['c1','c2'],dropped:[],sharedMailboxes:[]});
 const revoked=revalidateCampaign(draft,withProfile(t,'c2',{newsletterConsent:false}));
 assert.deepEqual(revoked.eligible,['c1']);assert.equal(revoked.dropped.length,1);
 assert.equal(revalidateCampaign(draft,withProfile(t,'c2',{email:'family@example.invalid'})).sharedMailboxes.length,1);
});
