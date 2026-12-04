import test from 'node:test';import assert from 'node:assert/strict';
import {seedWorkspace} from '../src/demo-model.ts';
import {addLocalAgreement} from '../src/supplier-agreements.ts';
import {setRateScope} from '../src/rate-rules.ts';
import {compareSourcing,selectSourcingOption} from '../src/sourcing.ts';

const ctx={market:'ES',brand:'Example',product:'Cruise',bookingDate:'2026-12-03',travelDate:'2027-05-01'};
const scope={market:'ES',brand:'Example',product:'Cruise',bookFrom:'2026-01-01',bookUntil:'2026-12-31',travelFrom:'2027-01-01',travelUntil:'2027-12-31',priority:'standard',share:'80',base:'manual'};
const agreement={id:'local-alfa',brand:'Example',product:'Cruise',gross:'17',base:'Fare excluding taxes',paymentTerms:'After travel',checkedAt:'2026-12-03',reference:'Synthetic contract',context:'ES',status:'confirmed'};
const terms=(deposit)=>({cancellation:'refundable',deposit,paymentTerms:'Balance 45 days before departure'});
// Demo script: Alfa (scoped agreement), Beta (manual estimate), Gamma (unknown).
function scenario(){
 let w=addLocalAgreement(seedWorkspace(),'public-0',agreement);w=setRateScope(w,'public-0','local-alfa',scope);
 const options=[
  {supplierId:'public-0',rateId:'local-alfa',price:'3700',base:'3000',share:'80',manualGross:'',comparable:true,terms:terms('500')},
  {supplierId:'public-3',rateId:'',price:'3500',base:'2800',share:'80',manualGross:'14',comparable:true,terms:terms('500')},
  {supplierId:'public-4',rateId:'',price:'3450',base:'2700',share:'80',manualGross:'',comparable:true,terms:{cancellation:'unknown',deposit:'',paymentTerms:''}},
 ];
 return {w,options,budget:'4000',reviewed:compareSourcing(w,options,'4000',ctx)};
}
const choose=(s,extra={})=>selectSourcingOption(s.w,{options:s.options,budget:s.budget,context:ctx,reviewed:s.reviewed,supplierId:'public-3',reason:'Better cabin fit and refundable terms',approved:true,...extra});

test('rows label the commercial basis: applicable agreement, manual estimate or unknown',()=>{
 const {reviewed}=scenario();
 assert.deepEqual(reviewed.map(r=>r.basis),['agreement','manual','unknown']);
 assert.deepEqual(reviewed.map(r=>r.netCents),['40800','31360',null]);
 assert.equal(reviewed[0].rate.checkedAt,'2026-12-03');assert.deepEqual(reviewed[0].rate.scope,scope);
 assert.equal(reviewed[1].rate,null);assert.equal(reviewed[1].manualGrossBp,1400);
 assert.deepEqual(reviewed.map(r=>[r.baseCents,r.shareBp]),[['300000',8000],['280000',8000],['270000',8000]]);
});
test('an unscoped research rate is research evidence, not an applicable agreement',()=>{
 const w=addLocalAgreement(seedWorkspace(),'public-0',agreement);
 const [row]=compareSourcing(w,[{supplierId:'public-0',rateId:'local-alfa',price:'1000',base:'1000',share:'80',manualGross:'',comparable:true},{supplierId:'public-3',rateId:'',price:'1000',base:'1000',share:'80',manualGross:'',comparable:true}],'2000');
 assert.equal(row.basis,'research');
});
test('the selection freezes the chosen quote, its evidence, context, reason and alternatives',()=>{
 const s=scenario(),{row,selection}=choose(s);
 assert.equal(row.supplierId,'public-3');
 assert.deepEqual({supplier:selection.supplierId,basis:selection.basis,price:selection.priceCents,base:selection.baseCents,share:selection.shareBp,gross:selection.manualGrossBp,net:selection.netCents,budget:selection.budgetCents,reason:selection.reason},
  {supplier:'public-3',basis:'manual',price:'350000',base:'280000',share:8000,gross:1400,net:'31360',budget:'400000',reason:'Better cabin fit and refundable terms'});
 assert.deepEqual(selection.context,ctx);assert.equal(selection.terms.depositCents,'50000');assert.equal(selection.rate,null);
 assert.deepEqual(selection.alternatives.map(a=>[a.supplierId,a.basis,a.priceCents,a.netCents]),[['public-0','agreement','370000','40800'],['public-4','unknown','345000',null]]);
 assert.equal(selection.alternatives[0].rate.id,'local-alfa');
});
test('selection requires explicit approval, a reason and a comparable in-budget option',()=>{
 const s=scenario();
 assert.throws(()=>choose(s,{approved:false}),/review/i);
 assert.throws(()=>choose(s,{reason:'  '}),/reason/i);
 assert.throws(()=>choose(s,{reason:'x'.repeat(501)}),/reason/i);
 assert.throws(()=>choose(s,{supplierId:'public-999'}),/comparable option/i);
 const over={...s,budget:'3600',reviewed:compareSourcing(s.w,s.options,'3600',ctx)};
 assert.throws(()=>choose(over,{supplierId:'public-0'}),/comparable option/i);
});
test('a changed quote input or rate evidence between review and save requires a new review',()=>{
 const s=scenario();
 assert.throws(()=>choose({...s,options:s.options.map((o,i)=>i===1?{...o,price:'3400'}:o)}),/Review again/);
 const reimported=structuredClone(s.w);reimported.suppliers.find(x=>x.id==='public-0').details.rates[0].checkedAt='2026-12-10';
 assert.throws(()=>choose({...s,w:reimported}),/Review again/);
 const unscoped=addLocalAgreement(seedWorkspace(),'public-0',agreement);
 assert.throws(()=>choose({...s,w:unscoped}),/Review again|applicable/);
 assert.throws(()=>selectSourcingOption(s.w,{options:s.options,budget:s.budget,context:{...ctx,travelDate:'2027-06-01'},reviewed:s.reviewed,supplierId:'public-3',reason:'Fit',approved:true}),/Review again/);
});
test('selection does not mutate the workspace',()=>{const s=scenario(),before=JSON.stringify(s.w);choose(s);assert.equal(JSON.stringify(s.w),before);});
