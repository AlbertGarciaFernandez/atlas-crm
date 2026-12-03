import test from 'node:test';import assert from 'node:assert/strict';import {buildBalancePlan,installments} from '../src/reservations.ts';import {seedShowcaseTravel,recordPayment} from '../src/travel.ts';
test('balance splits into exact cents and ordered dates',()=>{const r=buildBalancePlan(10001,'2027-01-01','2027-03-01',4);assert.deepEqual(r.map(x=>x.amount),[2501,2500,2500,2500]);assert.equal(r.at(-1).due,'2027-03-01');assert.equal(new Set(r.map(x=>x.due)).size,4);assert.throws(()=>buildBalancePlan(100,'2027-01-01','2027-01-02',4));});
test('same receipt is idempotent, conflicts are rejected',()=>{const t=seedShowcaseTravel(),n=recordPayment(t,'b1','10','2026-12-03T10:00:00Z','DEMO-1');assert.equal(recordPayment(n,'b1','10','2026-12-03T11:00:00Z','DEMO-1'),n);assert.throws(()=>recordPayment(n,'b1','20','2026-12-03T10:00:00Z','DEMO-1'));assert.throws(()=>recordPayment(n,'b2','10','2026-12-03T10:00:00Z','DEMO-1'));});
test('payments allocate across deposit and multiple balance installments',()=>{const schedule={depositCents:10000,depositDue:'2027-01-01',balanceDue:'2027-03-01',balanceInstallments:buildBalancePlan(10001,'2027-01-01','2027-03-01',4)};const b={id:'b',tripId:'t1',title:'Demo',total:20001,paid:13000,schedule};const r=installments(b,'2027-03-02');assert.deepEqual(r.map(x=>x.paid),[10000,2501,499,0,0]);assert.equal(r.reduce((n,x)=>n+x.outstanding,0),7001);});
import {adjustSchedule,paymentHistory} from '../src/reservations.ts';import {recordRefund} from '../src/travel.ts';
const planned=()=>{const schedule={depositCents:10000,depositDue:'2027-01-01',balanceDue:'2027-03-01',balanceInstallments:buildBalancePlan(10001,'2027-01-01','2027-03-01',2)};return {customers:[],trips:[{id:'t1',customerId:'c',destination:'Demo',start:'2027-04-03',end:'2027-04-12'}],items:[],bookings:[{id:'b',tripId:'t1',title:'Demo',total:20001,paid:0,schedule}]};};
const at='2027-01-15T10:00:00Z';
test('FIN-02 plan adjustment needs a reason, exact cents and ordered dates, and keeps the old plan',()=>{
 const t=planned();
 assert.throws(()=>adjustSchedule(t,'b',{installments:[{due:'2027-02-01',amount:10001}],reason:' ',at}),/why/);
 assert.throws(()=>adjustSchedule(t,'b',{installments:[{due:'2027-02-01',amount:5000},{due:'2027-03-01',amount:5000}],reason:'Moved',at}),/exactly.*100\.01/);
 assert.throws(()=>adjustSchedule(t,'b',{installments:[{due:'2027-03-01',amount:5001},{due:'2027-02-01',amount:5000}],reason:'Moved',at}),/in order/);
 assert.throws(()=>adjustSchedule(t,'b',{installments:[{due:'2026-12-01',amount:10001}],reason:'Moved',at}),/before the deposit/);
 const n=adjustSchedule(t,'b',{installments:[{due:'2027-02-15',amount:3334},{due:'2027-03-15',amount:3334},{due:'2027-04-01',amount:3333}],reason:'Customer asked for three payments',at});
 const b=n.bookings[0];assert.equal(b.schedule.balanceDue,'2027-04-01');assert.equal(b.scheduleHistory[0].previous.balanceInstallments.length,2);assert.equal(b.scheduleHistory[0].reason,'Customer asked for three payments');
 assert.equal(installments(b,'2027-01-02').reduce((n,r)=>n+r.amount,0),20001);
});
test('FIN-02 installments with payments applied cannot be moved or reduced',()=>{
 let t=recordPayment(planned(),'b','120','2027-01-02T10:00:00Z','R-1');// deposit 100 + 20 of balance 1
 assert.throws(()=>adjustSchedule(t,'b',{installments:[{due:'2027-02-10',amount:5001},{due:'2027-03-01',amount:5000}],reason:'Move',at}),/already has payments/);
 assert.throws(()=>adjustSchedule(t,'b',{installments:[{due:t.bookings[0].schedule.balanceInstallments[0].due,amount:1000},{due:'2027-03-01',amount:9001}],reason:'Lower',at}).bookings[0]);
 const first=t.bookings[0].schedule.balanceInstallments[0];
 const n=adjustSchedule(t,'b',{installments:[first,{due:'2027-02-20',amount:2500},{due:'2027-03-01',amount:2500}],reason:'Split second',at});
 assert.equal(n.bookings[0].paid,12000,'adjusting the plan never changes payments');
});
test('FIN-02 refunds reference the original receipt, repeat as no-op and never delete payments',()=>{
 let t=recordPayment(planned(),'b','150','2027-01-02T10:00:00Z','R-1');
 const input={amount:'30',reference:'RF-1',originalReference:'R-1',reason:'Excursion removed',recordedAt:at};
 const n=recordRefund(t,'b',input);
 assert.equal(n.bookings[0].paid,12000);assert.equal(n.bookings[0].payments.length,1);assert.equal(n.bookings[0].refunds[0].originalReference,'R-1');
 assert.equal(recordRefund(n,'b',input),n,'identical retry is a no-op');
 assert.throws(()=>recordRefund(n,'b',{...input,amount:'31'}),/different refund/);
 assert.throws(()=>recordRefund(n,'b',{...input,reference:'RF-2',amount:'121'}),/remains of the original/);
 assert.throws(()=>recordRefund(n,'b',{...input,reference:'RF-2',originalReference:'R-X'}),/recorded receipt/);
 assert.throws(()=>recordRefund(n,'b',{...input,reference:'R-1'}),/used for a payment/);
 assert.throws(()=>recordPayment(n,'b','10',at,'RF-1'),/used for a refund/);
 assert.throws(()=>recordRefund(n,'b',{...input,reference:'RF-3',reason:''}),/why/);
 const h=paymentHistory(n.bookings[0]);assert.equal(h.openingPaid,0);assert.equal(h.refunds.length,1);
 // Refund puts the earlier balance installment back to outstanding.
 assert.equal(installments(n.bookings[0],'2027-01-03').find(r=>r.label==='Balance 1').paid,2000);
});
test('FIN-02 an unpaid installment stays overdue after departure: departure does not settle it',()=>{
 const t=recordPayment(planned(),'b','100','2027-01-02T10:00:00Z','R-1');
 const rows=installments(t.bookings[0],'2027-04-05');
 assert.deepEqual(rows.map(r=>r.status),['paid','overdue','overdue']);assert.equal(rows.reduce((n,r)=>n+r.outstanding,0),10001);
});
