import test from 'node:test';import assert from 'node:assert/strict';import {seedShowcaseTravel} from '../src/travel.ts';import {createService,updateService} from '../src/services.ts';import {deriveAlerts,recordAlert} from '../src/alerts.ts';
const t=seedShowcaseTravel(),input={id:'s',tripId:'t1',kind:'hotel',title:'Hotel voucher',date:'2027-04-03',deadline:'2027-03-01',bookingId:'b1',reference:'',notes:''};
test('service cannot link another trip or confirm without reference',()=>{assert.throws(()=>createService([],t,{...input,bookingId:'b2'}));let s=createService([],t,input);assert.throws(()=>updateService(s,t,'s',{bookingId:'b1',reference:'',status:'confirmed'}));s=updateService(s,t,'s',{bookingId:'b1',reference:'',status:'reserved'});assert.throws(()=>updateService(s,t,'s',{bookingId:'b1',reference:'',status:'confirmed'}));s=updateService(s,t,'s',{bookingId:'b1',reference:'DEMO-123',status:'confirmed'});assert.equal(s[0].status,'confirmed');});
test('derived alerts resolve from source and reading preserves the underlying condition',()=>{let s=createService([],t,input);const a=deriveAlerts(t,s,[],'2027-03-02');assert.equal(a.length,1);assert.equal(a[0].severity,'high');const receipt=recordAlert([],a[0].id,{read:true});assert.equal(receipt[0].read,true);assert.equal(deriveAlerts(t,s,[],'2027-03-02').length,1);s=updateService(s,t,'s',{bookingId:'b1',reference:'',status:'reserved'});s=updateService(s,t,'s',{bookingId:'b1',reference:'DEMO',status:'confirmed'});assert.equal(deriveAlerts(t,s,[],'2027-03-02').length,0);});
const travelers=[{id:'p1',tripId:'t1',firstName:'Ana',lastName:'Demo',type:'adult'},{id:'p2',tripId:'t2',firstName:'Otro',lastName:'Viaje',type:'adult'}];
test('OPS-01 hotel and cruise details and travelers stay inside the same trip',()=>{
 const trip=t.trips.find(x=>x.id==='t1');
 const hotel={...input,details:{kind:'hotel',checkIn:trip.start,checkOut:trip.end,room:'Family room',board:'Breakfast'},travelerIds:['p1','p1']};
 const [s]=createService([],t,hotel,{travelers});
 assert.deepEqual(s.travelerIds,['p1']);assert.equal(s.details.room,'Family room');
 assert.throws(()=>createService([],t,{...hotel,travelerIds:['p2']},{travelers}),/belong to this trip/);
 assert.throws(()=>createService([],t,{...hotel,details:{...hotel.details,checkOut:trip.start}},{travelers}),/check-out/);
 assert.throws(()=>createService([],t,{...hotel,details:{kind:'cruise',ship:'X',cabin:'',embark:trip.start,disembark:trip.end}},{travelers}),/do not match/);
 assert.throws(()=>createService([],t,{...input,kind:'cruise',details:{kind:'cruise',ship:'',cabin:'',embark:trip.start,disembark:trip.end}}));
});
test('OPS-01 cancellation needs a reason, keeps history and touches no payment',()=>{
 let s=createService([],t,input);s=updateService(s,t,'s',{bookingId:'b1',reference:'',status:'reserved',at:'2027-01-01T10:00:00Z'});
 assert.throws(()=>updateService(s,t,'s',{bookingId:'b1',reference:'',status:'cancelled'}),/why/);
 const before=JSON.stringify(t.bookings);
 s=updateService(s,t,'s',{bookingId:'b1',reference:'',status:'cancelled',reason:'Customer changed hotel',at:'2027-01-02T10:00:00Z'});
 assert.equal(s[0].status,'cancelled');assert.equal(s[0].cancellationReason,'Customer changed hotel');
 assert.deepEqual(s[0].history.map(h=>[h.from,h.to]),[['planned','reserved'],['reserved','cancelled']]);
 assert.equal(JSON.stringify(t.bookings),before);
 assert.equal(updateService(s,t,'s',{bookingId:'b1',reference:'',status:'cancelled'}),s,'saving the same state is a no-op');
});
test('OPS-01 changing reference or booking supersedes reviewed evidence and raises a review alert',()=>{
 const evidence={reviewedAt:'2027-01-01T00:00:00Z',reference:'DEMO-1',lines:[{line:1,excerpt:'Reference: DEMO-1'}]};
 let s=[{...createService([],t,input)[0],status:'confirmed',reference:'DEMO-1',confirmationEvidence:evidence}];
 assert.equal(deriveAlerts(t,s,[],'2027-03-02').length,0);
 s=updateService(s,t,'s',{bookingId:'b1',reference:'DEMO-2',status:'confirmed',at:'2027-02-01T00:00:00Z'});
 assert.equal(s[0].confirmationEvidence,undefined);assert.deepEqual(s[0].history.at(-1).supersededEvidence,evidence);assert.equal(s[0].history.at(-1).previousReference,'DEMO-1');
 const a=deriveAlerts(t,s,[],'2027-03-02');assert.equal(a.length,1);assert.equal(a[0].id,'service-review:s');
 const status=updateService(s,t,'s',{bookingId:'b1',reference:'DEMO-2',status:'issued'});
 assert.equal(status[0].history.at(-1).supersededEvidence,undefined,'a status change alone keeps evidence untouched');
});
