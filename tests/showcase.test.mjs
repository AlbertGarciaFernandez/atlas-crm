import test from 'node:test';
import assert from 'node:assert/strict';
import {seedShowcaseTravel,travelerView,paymentReminders} from '../src/travel.ts';
test('showcase has four linked synthetic customer journeys and scoped balances',()=>{
 const s=seedShowcaseTravel();
 assert.equal(s.customers.length,4);assert.equal(s.trips.length,4);assert.equal(s.bookings.length,4);assert.equal(s.items.length,8);
 assert.equal(s.trips.reduce((n,t)=>n+travelerView(s,t.id).outstanding,0),780000);
 assert.equal(travelerView(s,'t4').outstanding,0);
 assert.equal(paymentReminders(s,'2027-03-15',30).length,1);
 assert.equal(paymentReminders(s,'2027-03-15',30)[0].tripId,'t1');
});
