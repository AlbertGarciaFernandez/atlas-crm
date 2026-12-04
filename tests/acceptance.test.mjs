import test from 'node:test';import assert from 'node:assert/strict';
import {seedShowcaseTravel} from '../src/travel.ts';
import {seedWorkspace} from '../src/demo-model.ts';
import {approveProposal} from '../src/documents.ts';
import {approveOffer} from '../src/offers.ts';
import {createQuote} from '../src/application/quotes.ts';
import {acceptAndBook,bookingsWithoutAcceptance} from '../src/application/booking.ts';

const travel=seedShowcaseTravel();
const lead=(id,extra={})=>({id,customerId:'c1',destination:'Orlando',budgetCents:400000,stage:'qualified',tripId:'t1',proposalId:null,...extra});
const archived={archive:{reason:'Duplicate',tags:[],at:'2026-11-01',reviewDate:null,previousStage:'proposal'}};
const lines=amount=>[{id:'l1',description:'Package',quantity:1,unit:amount}];
const option=(id,label,amount)=>({id,label,lines:lines(amount),inclusions:'',exclusions:''});
function quoted(leads=[lead('l1')]){
 const ws={...seedWorkspace(),travel,leads,proposals:[]};
 const q=createQuote(ws,travel,{kind:'detailed',id:'beta',tripId:'t1',title:'Beta parks and cruise',lines:lines('3500')});
 return {...q,proposals:approveProposal(q.proposals,'beta')};
}
function offered(leads=[lead('l1')]){
 const ws={...seedWorkspace(),travel,leads,proposals:[]};
 const q=createQuote(ws,travel,{kind:'offer',groupId:'g',tripId:'t1',title:'Choice',validUntil:'2027-03-01',options:[option('alfa','Alfa','3700'),option('beta','Beta','3500')]});
 return {...q,proposals:approveOffer(q.proposals,'g')};
}
const input=(extra={})=>({acceptanceId:'acc-1',bookingId:'bk-1',proposalId:'beta',supplierId:'public-3',reference:'DEMO-BETA-001',deposit:'500',depositDue:'2027-01-15',balanceDue:'2027-03-01',installmentCount:2,source:'email',effectiveDate:null,recordedAt:'2027-01-10T09:00:00.000Z',...extra});
const book=(ws,extra)=>acceptAndBook(ws,ws.travel,input(extra));

test('one acceptance books the chosen revision with deposit and two installments and wins its lead',()=>{
 const {workspace:w,outcome}=book(quoted());
 assert.equal(outcome.kind,'booked');assert.equal(outcome.wonLeadId,'l1');
 const b=w.travel.bookings.find(x=>x.id==='bk-1');
 assert.deepEqual([b.total,b.schedule.depositCents,b.schedule.balanceInstallments.map(x=>x.amount)],[350000,50000,[150000,150000]]);
 assert.equal(b.acceptanceId,'acc-1');
 assert.deepEqual(w.acceptances,[{id:'acc-1',proposalId:'beta',tripId:'t1',revision:1,amountCents:350000,source:'email',effectiveDate:null,recordedAt:'2027-01-10T09:00:00.000Z',bookingId:'bk-1',simulated:true}]);
 assert.deepEqual(w.leads.map(l=>[l.id,l.stage,l.proposalId]),[['l1','won','beta']]);
});
test('an unknown effective date is not inferred; a known one is kept and may not be in the future',()=>{
 assert.equal(book(quoted()).workspace.acceptances[0].effectiveDate,null);
 assert.equal(book(quoted(),{effectiveDate:'2027-01-08'}).workspace.acceptances[0].effectiveDate,'2027-01-08');
 assert.throws(()=>book(quoted(),{effectiveDate:'2027-01-11'}),/future/);
 assert.throws(()=>book(quoted(),{effectiveDate:'2027-02-30'}),/date/);
 assert.throws(()=>book(quoted(),{source:'carrier pigeon'}),/source/);
});
test('repeating the identical conversion changes nothing; a different one is rejected',()=>{
 const first=book(quoted()).workspace;
 const again=acceptAndBook(first,first.travel,input({acceptanceId:'acc-2',bookingId:'bk-2',reference:' demo-beta-001 '}));
 assert.equal(again.outcome.kind,'unchanged');assert.equal(again.workspace,first);
 assert.throws(()=>acceptAndBook(first,first.travel,input({acceptanceId:'acc-2',bookingId:'bk-2',deposit:'600'})),/already accepted.*DEMO-BETA-001/);
});
test('another option of the same offer cannot be accepted after one is booked',()=>{
 const first=book(offered()).workspace;
 assert.deepEqual(first.leads.map(l=>[l.stage,l.proposalId]),[['won','beta']]);
 assert.throws(()=>acceptAndBook(first,first.travel,input({acceptanceId:'acc-2',bookingId:'bk-2',proposalId:'alfa',supplierId:'public-0',reference:'DEMO-ALFA-001'})),/alternative/);
});
test('an expired offer is judged by the effective date when it is known',()=>{
 assert.throws(()=>book(offered(),{recordedAt:'2027-03-05T09:00:00.000Z'}),/expired/);
 const ok=book(offered(),{recordedAt:'2027-03-05T09:00:00.000Z',effectiveDate:'2027-02-27'});
 assert.equal(ok.outcome.kind,'booked');
});
test('archived or unrelated leads are never reassigned or won',()=>{
 const leads=[lead('l1',{stage:'proposal',proposalId:'alfa'}),lead('l-arch',{stage:'proposal',proposalId:null,...archived}),lead('l-other',{customerId:'c2',tripId:'t2'})];
 const ws=offered([lead('l1')]);ws.leads=[ws.leads[0],leads[1],leads[2]];
 const {workspace:w}=book(ws);
 assert.deepEqual(w.leads.map(l=>[l.id,l.stage,l.proposalId]),[['l1','won','beta'],['l-arch','proposal',null],['l-other','qualified',null]]);
});
test('two open leads on the chosen quote are not guessed: booking is recorded, no lead is won',()=>{
 const ws=quoted();ws.leads=[{...ws.leads[0]},lead('l2',{stage:'proposal',proposalId:'beta'})];
 const {workspace:w,outcome}=book(ws);
 assert.equal(outcome.wonLeadId,null);assert.match(outcome.note,/review/i);
 assert.deepEqual(w.leads.map(l=>l.stage),['proposal','proposal']);assert.equal(w.travel.bookings.filter(b=>b.proposalId==='beta').length,1);
});
test('a failed conversion leaves the workspace untouched',()=>{
 const ws=quoted(),before=JSON.stringify(ws);
 assert.throws(()=>book(ws,{supplierId:'missing'}));assert.throws(()=>book(ws,{balanceDue:'2028-01-01'}));
 assert.equal(JSON.stringify(ws),before);
});
test('older bookings without an acceptance record are listed for review, not inferred',()=>{
 const w=book(quoted()).workspace;
 const legacy={...w.travel,bookings:[...w.travel.bookings,{...w.travel.bookings[0],id:'old',proposalId:'p-old',acceptanceId:undefined}]};
 assert.deepEqual(bookingsWithoutAcceptance(legacy,w.acceptances).map(b=>b.id),['old']);
 assert.deepEqual(bookingsWithoutAcceptance(travel,[]).map(b=>b.id),[]);
});
