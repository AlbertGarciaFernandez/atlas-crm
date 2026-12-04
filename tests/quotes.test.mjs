import test from 'node:test';import assert from 'node:assert/strict';
import {seedShowcaseTravel} from '../src/travel.ts';
import {createQuote,linkQuote,quoteLeadCandidates,QuoteLeadChoiceRequired} from '../src/application/quotes.ts';
import {approveProposal} from '../src/documents.ts';

const travel=seedShowcaseTravel();
const lead=(id,extra={})=>({id,customerId:'c1',destination:'Orlando',budgetCents:400000,stage:'qualified',tripId:'t1',proposalId:null,...extra});
const ws=(leads,proposals=[])=>({proposals,leads});
const quick=(id,extra={})=>({kind:'quick',id,tripId:'t1',title:'Parks and cruise',amount:'3500',...extra});

test('a single open inquiry is linked in the same command',()=>{
 const next=createQuote(ws([lead('l1')]),travel,quick('p1'));
 assert.equal(next.proposals.length,1);assert.equal(next.proposals[0].amountCents,350000);
 assert.deepEqual([next.leads[0].proposalId,next.leads[0].stage],['p1','proposal']);
});
test('no open inquiry leaves the quote unlinked without failing',()=>{
 const next=createQuote(ws([lead('l1',{tripId:'t2',customerId:'c2'})]),travel,quick('p1'));
 assert.equal(next.leads[0].proposalId,null);assert.equal(next.proposals.length,1);
});
test('several open inquiries require an explicit choice; nothing is written',()=>{
 const before=ws([lead('l1'),lead('l2',{destination:'Orlando and cruise'})]);
 assert.throws(()=>createQuote(before,travel,quick('p1')),e=>e instanceof QuoteLeadChoiceRequired&&e.candidates.map(c=>c.id).join()==='l1,l2'&&/choose/i.test(e.message));
 const chosen=createQuote(before,travel,quick('p1'),'l2');
 assert.deepEqual(chosen.leads.map(l=>l.proposalId),[null,'p1']);
 const none=createQuote(before,travel,quick('p1'),null);
 assert.deepEqual(none.leads.map(l=>l.proposalId),[null,null]);assert.equal(none.proposals.length,1);
});
test('a chosen inquiry must be one of the candidates',()=>{
 assert.throws(()=>createQuote(ws([lead('l1'),lead('l2')]),travel,quick('p1'),'l-other'),/not an open inquiry/);
 assert.throws(()=>createQuote(ws([lead('l1'),lead('l2',{archive:{reason:'x',tags:[],at:'2026-01-01',reviewDate:null,previousStage:'qualified'}})]),travel,quick('p1'),'l2'),/not an open inquiry/);
});
test('detailed quotes, revisions and alternatives use the same lead policy',()=>{
 const lines=[{id:'a',description:'Cruise fare',quantity:1,unit:'3000'},{id:'b',description:'Transfers',quantity:2,unit:'250'}];
 const d=createQuote(ws([lead('l1')]),travel,{kind:'detailed',id:'p1',tripId:'t1',title:'Itemized',lines});
 assert.equal(d.proposals[0].amountCents,350000);assert.equal(d.leads[0].proposalId,'p1');
 const r=createQuote(d,travel,{kind:'detailed',id:'p2',tripId:'t1',title:'Itemized v2',lines,previousId:'p1'});
 assert.equal(r.leads[0].proposalId,'p2');assert.equal(r.proposals.find(p=>p.id==='p1').supersededBy,'p2');assert.equal(r.proposals.find(p=>p.id==='p1').amountCents,350000);
 const option=(id,label)=>({id,label,lines,inclusions:'',exclusions:''});
 assert.throws(()=>createQuote(ws([lead('l1'),lead('l2')]),travel,{kind:'offer',groupId:'g',tripId:'t1',title:'Choice',validUntil:'2027-03-01',options:[option('o1','Standard'),option('o2','Premium')]}),QuoteLeadChoiceRequired);
 const o=createQuote(ws([lead('l1')]),travel,{kind:'offer',groupId:'g',tripId:'t1',title:'Choice',validUntil:'2027-03-01',options:[option('o1','Standard'),option('o2','Premium')]});
 assert.equal(o.leads[0].proposalId,'o1');assert.equal(o.proposals.length,2);
});
test('a quote created by another engine is linked with linkQuote under the same rules',()=>{
 const base=createQuote(ws([lead('l1'),lead('l2')]),travel,quick('p1'),null);
 assert.throws(()=>linkQuote(base,travel,'t1','p1'),QuoteLeadChoiceRequired);
 assert.equal(linkQuote(base,travel,'t1','p1','l1').leads[0].proposalId,'p1');
});
test('creating a quote never approves it or marks acceptance',()=>{
 const next=createQuote(ws([lead('l1')]),travel,quick('p1'));
 assert.equal(next.proposals[0].status,'draft');assert.equal(next.leads[0].stage,'proposal');
 assert.equal(approveProposal(next.proposals,'p1')[0].status,'approved');
});
test('candidates exclude archived, won and already quoted inquiries unless revising their quote',()=>{
 const rows=[lead('l1'),lead('l2',{stage:'won'}),lead('l3',{stage:'proposal',proposalId:'p0'}),lead('l4',{archive:{reason:'x',tags:[],at:'2026-01-01',reviewDate:null,previousStage:'qualified'}})];
 assert.deepEqual(quoteLeadCandidates(rows,'t1').map(l=>l.id),['l1']);
 assert.deepEqual(quoteLeadCandidates(rows,'t1','p0').map(l=>l.id),['l1','l3']);
});
test('a missing leads collection falls back to the sample inquiries without inventing links',()=>{
 const next=createQuote({proposals:[]},travel,quick('p1'));
 assert.ok(Array.isArray(next.leads));assert.ok(next.leads.every(l=>l.proposalId===null));
});
