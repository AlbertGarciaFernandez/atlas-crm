import test from 'node:test';import assert from 'node:assert/strict';
import {parseEurCents,parsePercentBasisPoints,basisPointsOf,MAX_EUR_CENTS} from '../src/money.ts';
import {exampleQuote,seedWorkspace} from '../src/demo-model.ts';
import {addProposal,euroCents} from '../src/documents.ts';
import {compareSourcing} from '../src/sourcing.ts';
import {seedTravel,addBooking} from '../src/travel.ts';

test('EUR amounts are integer cents with one decimal separator and a shared limit',()=>{
 assert.equal(parseEurCents('3500'),350000);assert.equal(parseEurCents(' 3500.5 '),350050);assert.equal(parseEurCents('3500,50'),350050);
 assert.equal(parseEurCents('0'),0);assert.equal(parseEurCents('9999999.99'),MAX_EUR_CENTS);assert.equal(MAX_EUR_CENTS,999999999);
 assert.throws(()=>parseEurCents('10000000'),/9,999,999.99/);assert.throws(()=>parseEurCents('-1'));assert.throws(()=>parseEurCents(''));assert.throws(()=>parseEurCents('1e3'));assert.throws(()=>parseEurCents('12.345'),/Ambiguous/);
});
test('thousands separators are rejected as ambiguous instead of guessed',()=>{
 for(const v of ['3.500','3,500','1.234,56','1,234.56'])assert.throws(()=>parseEurCents(v),/Ambiguous/,v);
});
test('positive amounts are required where a price or total is set',()=>{
 assert.throws(()=>parseEurCents('0',{positive:true}),/greater than zero/);assert.equal(parseEurCents('0.01',{positive:true}),1);
 assert.throws(()=>exampleQuote('0','0','17','80'),/greater than zero/);
 assert.throws(()=>addProposal([],['t1'],{id:'p',tripId:'t1',title:'Zero',amount:'0'}),/greater than zero/);
 assert.throws(()=>addBooking(seedTravel(),'b0','t1','Hotel','0','0'),/greater than zero/);
 assert.equal(euroCents('0'),0);
});
test('percentages carry basis-point precision and never round silently',()=>{
 assert.equal(parsePercentBasisPoints('17'),1700);assert.equal(parsePercentBasisPoints('17,5'),1750);assert.equal(parsePercentBasisPoints('0'),0);assert.equal(parsePercentBasisPoints('100'),10000);
 assert.throws(()=>parsePercentBasisPoints('17.125'),/two decimals/);assert.throws(()=>parsePercentBasisPoints('100.01'),/between 0 and 100/);assert.throws(()=>parsePercentBasisPoints('abc'));
 assert.equal(basisPointsOf(17),1700);assert.equal(basisPointsOf(14.35),1435);assert.equal(basisPointsOf(17.125),null);assert.equal(basisPointsOf(-1),null);assert.equal(basisPointsOf(101),null);assert.equal(basisPointsOf(0.1+0.2),30);
});
test('commission rounds the last cent half-up from the exact product',()=>{
 assert.equal(exampleQuote('0.05','0.05','10','100').grossCents,1n);
 assert.equal(exampleQuote('0.04','0.04','10','100').grossCents,0n);
 assert.equal(exampleQuote('100','33.33','17.5','33.33').netCents,194n);
 assert.equal(exampleQuote('100','100','17','80,5').netCents,1369n);
});
test('the demo script produces 408 €, 313.60 € and an unknown commission',()=>{
 assert.equal(exampleQuote('3700','3000','17','80').netCents,40800n);
 assert.equal(exampleQuote('3500','2800','14','80').netCents,31360n);
 const g=exampleQuote('3450','2700','','80');assert.equal(g.netCents,null);assert.equal(g.grossCents,null);
 const w=seedWorkspace(),q=(supplierId,price,base,manualGross)=>({supplierId,rateId:'',price,base,share:'80',manualGross,comparable:true});
 const rows=compareSourcing(w,[q('public-0','3700','3000','17'),q('public-3','3500','2800','14'),q('public-4','3450','2700','')],'4000');
 assert.deepEqual(rows.map(r=>r.netCents),['40800','31360',null]);
 assert.deepEqual(rows.map(r=>[r.highestEstimate,r.lowestPrice]),[[true,false],[false,false],[false,true]]);
});
test('an imported rate finer than a basis point is kept as evidence but not applied',()=>{
 const w=seedWorkspace(),s=w.suppliers.find(x=>x.id==='public-0');
 s.details={brands:[],sourceIds:[],pendingFields:[],euEligibility:null,priority:null,commissionRows:1,unknownCommissionRows:0,rates:[{id:'cm-fine',brand:null,product:'Tours',gross:17.125,min:null,max:null,status:'confirmed',sources:['src'],context:'Spain',base:'Net',paymentTerms:'After travel',checkedAt:'2026-12-01',splitApplies:null}]};
 const [row]=compareSourcing(w,[{supplierId:'public-0',rateId:'cm-fine',price:'1000',base:'1000',share:'80',manualGross:'',comparable:true},{supplierId:'public-3',rateId:'',price:'1000',base:'1000',share:'80',manualGross:'',comparable:true}],'2000');
 assert.equal(row.netCents,null);assert.ok(row.warnings.some(x=>/17.125%.*basis point/.test(x)));
 assert.equal(s.details.rates[0].gross,17.125);
});
