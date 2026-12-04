import test from 'node:test';import assert from 'node:assert/strict';
import {seedShowcaseTravel} from '../src/travel.ts';
import {seedWorkspace} from '../src/demo-model.ts';
import {approveProposal} from '../src/documents.ts';
import {approveOffer} from '../src/offers.ts';
import {moveLead} from '../src/sales.ts';
import {createQuote} from '../src/application/quotes.ts';
import {acceptAndBook} from '../src/application/booking.ts';
import {checkStageMove,changeStage,stageOptions} from '../src/application/pipeline.ts';

const travel=seedShowcaseTravel();
const lead=(id,extra={})=>({id,customerId:'c1',destination:'Orlando '+id,budgetCents:400000,stage:'qualified',tripId:'t1',proposalId:null,...extra});
const lines=amount=>[{id:'l1',description:'Package',quantity:1,unit:amount}];
const input=(extra={})=>({acceptanceId:'acc-1',bookingId:'bk-1',proposalId:'beta',supplierId:'public-3',reference:'DEMO-BETA-001',deposit:'500',depositDue:'2027-01-15',balanceDue:'2027-03-01',installmentCount:2,source:'email',effectiveDate:null,recordedAt:'2027-01-10T09:00:00.000Z',...extra});
function quoted(){
 const ws={...seedWorkspace(),travel,leads:[lead('l1')],proposals:[]};
 const q=createQuote(ws,travel,{kind:'detailed',id:'beta',tripId:'t1',title:'Beta',lines:lines('3500')});
 return {...q,proposals:approveProposal(q.proposals,'beta')};
}

test('characterization: the legacy primitive accepts Won from any booking; the board command refuses it without an acceptance',()=>{
 const ws=quoted();
 assert.equal(ws.leads[0].stage,'proposal');
 // A booking that points at the quote but has no acceptance record, as older workspaces may hold.
 const legacyTravel={...travel,bookings:[...travel.bookings,{id:'old',tripId:'t1',title:'Older booking',total:350000,paid:0,proposalId:'beta'}]};
 assert.equal(moveLead(ws.leads,{travel:legacyTravel,proposals:ws.proposals},'l1','won')[0].stage,'won','primitive still allows it (kept for compatibility)');
 const check=checkStageMove(ws,legacyTravel,'l1','won');
 assert.equal(check.ok,false);assert.equal(check.remedy,'accept-and-book');assert.match(check.reason,/never taken as an acceptance/);
 assert.throws(()=>changeStage(ws,legacyTravel,'l1','won'),/Accept & book/);
});

test('after an exact acceptance and booking the board can record Won, on the accepted option',()=>{
 // Two open inquiries answer options of one offer, so acceptAndBook books but leaves the choice to the operator.
 const base={...seedWorkspace(),travel,leads:[lead('l1'),lead('l2')],proposals:[]};
 let q=createQuote(base,travel,{kind:'offer',groupId:'g',tripId:'t1',title:'Choice',validUntil:'2027-03-01',options:[{id:'alfa',label:'Alfa',lines:lines('3700'),inclusions:'',exclusions:''},{id:'beta',label:'Beta',lines:lines('3500'),inclusions:'',exclusions:''}]},'l1');
 q={...q,proposals:approveOffer(q.proposals,'g')};
 q={...q,leads:q.leads.map(l=>l.id==='l2'?{...l,stage:'proposal',proposalId:'beta'}:l)};
 const {workspace:w,outcome}=acceptAndBook(q,q.travel,input());
 assert.equal(outcome.wonLeadId,null);assert.match(outcome.note,/Several open inquiries/);
 assert.deepEqual(checkStageMove(w,w.travel,'l1','won'),{ok:true,proposalId:'beta'});
 const after=changeStage(w,w.travel,'l1','won');
 assert.deepEqual(after.leads.find(l=>l.id==='l1'),{...lead('l1'),stage:'won',proposalId:'beta'});
 assert.throws(()=>changeStage(after,after.travel,'l1','won'),/already in this stage/);
});

test('proposal needs a linked current quote; invalid, archived and missing inquiries never change anything',()=>{
 const ws={...seedWorkspace(),travel,leads:[lead('l1'),lead('l0',{stage:'new'}),lead('la',{archive:{reason:'x',tags:[],at:'2026-11-01',reviewDate:null,previousStage:'qualified'}})],proposals:[]};
 assert.deepEqual(checkStageMove(ws,travel,'l1','proposal').remedy,'attach-proposal');
 assert.match(checkStageMove(ws,travel,'l0','won').reason,/cannot move from new to won/);
 assert.match(checkStageMove(ws,travel,'la','qualified').reason,/Archived/);
 assert.match(checkStageMove(ws,travel,'gone','qualified').reason,/no longer exists/);
 const before=JSON.stringify(ws);
 assert.throws(()=>changeStage(ws,travel,'l1','proposal'));assert.equal(JSON.stringify(ws),before);
 assert.deepEqual(changeStage(ws,travel,'l0','qualified').leads.find(l=>l.id==='l0').stage,'qualified');
 assert.deepEqual(stageOptions(ws,travel,'l1').map(o=>[o.stage,o.check.ok]),[['proposal',false],['lost',true]]);
});

test('a superseded quote no longer counts and a stale snapshot is checked again',()=>{
 const ws=quoted();
 const superseded={...ws,proposals:ws.proposals.map(p=>({...p,supersededBy:'beta-2'}))};
 assert.equal(checkStageMove(superseded,travel,'l1','won').remedy,'attach-proposal');
 const lost=changeStage(ws,travel,'l1','lost');
 assert.throws(()=>changeStage(lost,travel,'l1','won'),/cannot move from lost to won/);
});
