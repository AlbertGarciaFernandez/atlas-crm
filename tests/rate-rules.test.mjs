import test from 'node:test';import assert from 'node:assert/strict';import {seedWorkspace} from '../src/demo-model.ts';import {addLocalAgreement} from '../src/supplier-agreements.ts';import {setRateScope,suggestRate,renewalQueue} from '../src/rate-rules.ts';
const scope={market:'ES',brand:'Example',product:'Cruise',bookFrom:'2026-01-01',bookUntil:'2026-12-31',travelFrom:'2027-01-01',travelUntil:'2027-12-31',priority:'standard',share:'80',base:'manual'};
const agreement={brand:'Example',product:'Cruise',gross:'17',base:'Fare',paymentTerms:'After travel',checkedAt:'2026-12-03',reference:'Example contract',context:'ES',status:'confirmed'};
const add=(w,id,priority)=>setRateScope(addLocalAgreement(w,'public-0',{...agreement,id}),'public-0',id,{...scope,priority});
const ctx={market:'ES',brand:'Example',product:'Cruise',bookingDate:'2026-12-03',travelDate:'2027-05-01'};
test('exact valid scope selects exception before standard and ambiguity fails closed',()=>{let w=add(seedWorkspace(),'local-a','standard');w=add(w,'local-b','exception');assert.equal(suggestRate(w.suppliers.find(s=>s.id==='public-0'),ctx).rate.id,'local-b');assert.equal(suggestRate(w.suppliers.find(s=>s.id==='public-0'),{...ctx,market:'NL'}).status,'no-match');w=add(w,'local-c','exception');assert.equal(suggestRate(w.suppliers.find(s=>s.id==='public-0'),ctx).status,'ambiguous');assert.equal(renewalQueue(w,'2026-12-03').length,3);});
test('existing scoped rates cannot be silently edited',()=>{const w=add(seedWorkspace(),'local-a','standard');assert.throws(()=>setRateScope(w,'public-0','local-a',scope));});

import {compareSourcing} from '../src/sourcing.ts';
test('comparison enforces applicable rate, exact share and total base when scoped',()=>{let w=addLocalAgreement(seedWorkspace(),'public-0',{...agreement,id:'local-total'});w=setRateScope(w,'public-0','local-total',{...scope,base:'total'});const a={supplierId:'public-0',rateId:'local-total',price:'1000',base:'1000',share:'80',manualGross:'',comparable:true},b={supplierId:'public-3',rateId:'',price:'1000',base:'1000',share:'80',manualGross:'10',comparable:true};assert.equal(compareSourcing(w,[a,b],'1100',ctx)[0].netCents,'13600');assert.throws(()=>compareSourcing(w,[a,b],'1100',{...ctx,market:'NL'}));assert.throws(()=>compareSourcing(w,[{...a,share:'100'},b],'1100',ctx));assert.throws(()=>compareSourcing(w,[{...a,base:'900'},b],'1100',ctx));});
import {candidateContext,excludedCandidates,findCandidates} from '../src/supplier-agreements.ts';
test('CAT-02 candidate context shows evidence, keeps unknown, hides only explicit negatives and flags expired rules',()=>{
 const research=(over={})=>({description:'',products:['Family cruise'],specialties:[],destinations:['Isla Ficticia'],markets:[],directoryMarkets:[],website:'',agentPortal:'',registrationUrl:'',requirements:[],eligibilityNotes:'',benefits:[],training:[],advantages:[],disadvantages:[],checkedAt:'2026-10-01',confidence:'medium',sources:[{id:'s1',title:'Example source',url:'https://example.invalid/',type:'web',checkedAt:'2026-10-01'}],...over});
 const details=r=>({brands:['Example'],sourceIds:[],pendingFields:[],euEligibility:null,priority:null,commissionRows:0,unknownCommissionRows:0,research:r});
 let w=seedWorkspace();
 const [a,b,c,d]=w.suppliers.slice(0,4).map(s=>s.id);
 w={...w,suppliers:w.suppliers.map(s=>s.id===a?{...s,eligibility:null,details:details(research({directoryMarkets:['ES']}))}:s.id===b?{...s,eligibility:false,details:details(research())}:s.id===c?{...s,eligibility:true,details:details(research())}:s.id===d?{...s,eligibility:null,details:details(research())}:s)};
 w=setRateScope(addLocalAgreement(w,c,{...agreement,id:'local-old'}),c,'local-old',{...scope,bookFrom:'2025-01-01',bookUntil:'2025-12-31'});
 const list=findCandidates(w.suppliers,'','ficticia');
 assert.deepEqual(list.map(s=>s.id).sort(),[a,c,d].sort(),'explicit negative hidden, unknown kept');
 assert.deepEqual(excludedCandidates(w.suppliers,'','ficticia').map(s=>s.id),[b]);
 const ca=candidateContext(list.find(s=>s.id===a),'ficticia','2026-12-03');
 assert.equal(ca.spain,'target-only');assert.match(ca.spainNote,/not a confirmation/);assert.deepEqual(ca.matches,[{field:'Destination',value:'Isla Ficticia'}]);assert.equal(ca.source,'Example source');assert.equal(ca.checkedAt,'2026-10-01');assert.equal(ca.rate,'none');
 const cd=candidateContext(list.find(s=>s.id===d),'ficticia','2026-12-03');
 assert.equal(cd.spain,'unknown');assert.match(cd.spainNote,/not treated as confirmed/);
 const cc=candidateContext(list.find(s=>s.id===c),'ficticia','2026-12-03');
 assert.equal(cc.spain,'eligible');assert.equal(cc.rate,'expired');assert.match(cc.rateNote,/2025-12-31/);
 assert.equal(candidateContext(list.find(s=>s.id===c),'ficticia','2025-06-01').rate,'current');
});
