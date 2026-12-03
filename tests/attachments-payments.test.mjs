import test from 'node:test';import assert from 'node:assert/strict';import {attachDocument,inspectAttachment,removeDocument} from '../src/trip-documents.ts';import {seedShowcaseTravel,recordPayment} from '../src/travel.ts';import {paymentHistory,paymentCalendar} from '../src/reservations.ts';
const t=seedShowcaseTravel();
test('attachments remain scoped, validate file signature and retain bytes',async()=>{const file=new Blob(['%PDF-1.7\nexample'],{type:'application/pdf'});assert.equal(await inspectAttachment(file,'demo.pdf'),'application/pdf');await assert.rejects(inspectAttachment(new Blob(['not pdf']),'demo.pdf'));const rows=attachDocument([],t,{id:'doc',tripId:'t1',title:'Example voucher',kind:'voucher',fileName:'demo.pdf',file,createdAt:'2026-12-03T10:00:00Z'});assert.equal(await rows[0].file.text(),'%PDF-1.7\nexample');assert.throws(()=>removeDocument(rows,'t2','doc'));assert.deepEqual(removeDocument(rows,'t1','doc'),[]);});
test('new payment entries do not invent dates for opening balances',()=>{const n=recordPayment(t,'b1','100','2026-12-03T12:00:00Z','R-1'),h=paymentHistory(n.bookings[0]);assert.equal(h.openingPaid,60000);assert.deepEqual(h.entries,[{amount:10000,recordedAt:'2026-12-03T12:00:00Z',reference:'R-1'}]);assert.equal(n.bookings[0].paid,70000);});
test('calendar reports actual due dates and omits unscheduled bookings',()=>{const n={...t,bookings:t.bookings.map(b=>b.id==='b1'?{...b,schedule:{depositCents:60000,depositDue:'2027-01-01',balanceDue:'2027-03-01'}}:b)};const rows=paymentCalendar(n,'2027-03-02');assert.equal(rows.length,2);assert.equal(rows[1].outstanding,180000);assert.equal(rows[1].status,'overdue');});

test('FIN-01: a receipt is required and a repeated receipt is idempotent across every entry',async()=>{
 const {seedShowcaseTravel:seed,recordPayment:pay,addBooking:add}=await import('../src/travel.ts');
 let t=add(seed(),'beta','t1','Beta parks and cruise','3500','0');
 assert.throws(()=>pay(t,'beta','500','2027-04-02T10:00:00Z',''),/receipt/i);
 assert.throws(()=>pay(t,'beta','500','2027-04-02T10:00:00Z',undefined),/receipt/i);
 assert.throws(()=>pay(t,'beta','500','2027-04-02T10:00:00Z','x'.repeat(101)),/receipt/i);
 t=pay(t,'beta','500','2027-04-02T10:00:00Z','DEMO-REC-001');
 const again=pay(t,'beta','500','2027-04-02T11:00:00Z',' DEMO-REC-001 ');
 assert.equal(again,t);
 const b=t.bookings.find(x=>x.id==='beta');assert.deepEqual([b.paid,b.total-b.paid,b.payments.length],[50000,300000,1]);
 assert.throws(()=>pay(t,'beta','600','2027-04-02T10:00:00Z','DEMO-REC-001'),/different payment/);
 assert.throws(()=>pay(t,'b1','500','2027-04-02T10:00:00Z','DEMO-REC-001'),/different payment/);
 assert.throws(()=>pay(t,'beta','3000.01','2027-04-02T10:00:00Z','DEMO-REC-002'),/outstanding/);
});
